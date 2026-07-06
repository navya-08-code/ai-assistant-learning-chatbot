/**
 * image-ai.js
 * Handles Gemini Vision prompts, explaining diagrams, solving worksheets, and general image Q&A.
 */

import { generateVision } from './gemini.js';
import { logActivity } from './storage.js';
import { renderMarkdown, showToast } from './ui.js';

let activeImageBase64 = null;
let activeImageMimeType = null;

/**
 * Initializes Image AI View
 */
export function initImageAi() {
  setupImageListeners();
  resetImageState();
}

/**
 * Resets uploaded image variables and UI state
 */
function resetImageState() {
  activeImageBase64 = null;
  activeImageMimeType = null;
  
  const previewBox = document.getElementById('img-preview-box');
  const uploadZone = document.getElementById('img-upload-zone');
  const previewEl = document.getElementById('img-preview-el');
  const actionBox = document.getElementById('img-actions-box');
  const inputField = document.getElementById('img-input-field');
  const sendBtn = document.getElementById('btn-img-send');
  
  if (previewBox) previewBox.style.display = 'none';
  if (uploadZone) uploadZone.style.display = 'flex';
  if (previewEl) previewEl.src = '';
  
  if (actionBox) {
    actionBox.style.pointerEvents = 'none';
    actionBox.style.opacity = '0.5';
  }
  if (inputField) {
    inputField.disabled = true;
    inputField.placeholder = "Upload an image first...";
    inputField.value = '';
  }
  if (sendBtn) sendBtn.disabled = true;
}

/**
 * Loads selected image into base64 storage
 */
function handleImageSelect(file) {
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    showToast('Please upload an image file (PNG, JPG, WEBP).', 'error');
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    // Extract base64 payload (strip standard data:*/*;base64, prefix)
    const rawResult = e.target.result;
    activeImageMimeType = file.type;
    activeImageBase64 = rawResult.split(',')[1];
    
    // Show preview UI
    document.getElementById('img-preview-el').src = rawResult;
    document.getElementById('img-preview-box').style.display = 'block';
    document.getElementById('img-upload-zone').style.display = 'none';
    
    // Unlock actions
    const actionBox = document.getElementById('img-actions-box');
    actionBox.style.pointerEvents = 'auto';
    actionBox.style.opacity = '1';
    
    const inputField = document.getElementById('img-input-field');
    inputField.disabled = false;
    inputField.placeholder = "Ask a question about this image...";
    inputField.focus();
    
    document.getElementById('btn-img-send').disabled = false;
    
    showToast('Image uploaded successfully!', 'success');
  };
  reader.readAsDataURL(file);
}

/**
 * Sends a vision prompt request to Gemini
 * @param {string} promptText 
 */
async function processVisionQuery(promptText) {
  if (!activeImageBase64) {
    showToast('Please upload an image first.', 'warning');
    return;
  }

  const container = document.getElementById('img-messages-container');
  if (!container) return;

  // 1. Append User message bubble to display history
  const userBubble = document.createElement('div');
  userBubble.className = 'message-bubble user';
  userBubble.innerHTML = `
    <div class="msg-avatar"><i class="fas fa-user"></i></div>
    <div class="msg-content-wrapper">
      <div class="msg-body">${escapeHtml(promptText)}</div>
    </div>
  `;
  container.appendChild(userBubble);
  container.scrollTop = container.scrollHeight;

  // 2. Add loading animation bubble
  toggleLoadingBubble(true);

  try {
    // 3. Call Vision API
    const response = await generateVision(promptText, activeImageBase64, activeImageMimeType);
    
    // 4. Render output
    toggleLoadingBubble(false);
    
    const modelBubble = document.createElement('div');
    modelBubble.className = 'message-bubble model';
    
    const renderedHtml = renderMarkdown(response);
    
    modelBubble.innerHTML = `
      <div class="msg-avatar"><i class="fas fa-image"></i></div>
      <div class="msg-content-wrapper">
        <div class="msg-body">${renderedHtml}</div>
        <div class="msg-meta">
          <span>${new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}</span>
          <div class="msg-actions">
            <button class="msg-action-btn copy-msg"><i class="far fa-copy"></i> Copy</button>
          </div>
        </div>
      </div>
    `;
    
    // Hook copy button
    modelBubble.querySelector('.copy-msg').addEventListener('click', () => {
      navigator.clipboard.writeText(response).then(() => {
        showToast('Explanation copied!', 'success');
      });
    });

    container.appendChild(modelBubble);
    container.scrollTop = container.scrollHeight;
    
    logActivity('image_explain', `Analyzed diagram/image with prompt: "${promptText.substring(0, 30)}..."`);
  } catch (error) {
    toggleLoadingBubble(false);
    showToast('Failed to analyze image: ' + error.message, 'error');
    
    const errorBubble = document.createElement('div');
    errorBubble.className = 'message-bubble model';
    errorBubble.innerHTML = `
      <div class="msg-avatar"><i class="fas fa-exclamation-triangle" style="color: #ef4444"></i></div>
      <div class="msg-content-wrapper">
        <div class="msg-body" style="color: #f87171">
          Error: Failed to process request. Please make sure your API Key is configured.
        </div>
      </div>
    `;
    container.appendChild(errorBubble);
    container.scrollTop = container.scrollHeight;
  }
}

/**
 * Adds or removes typing indicator bubble inside Image assistant
 */
function toggleLoadingBubble(show) {
  const container = document.getElementById('img-messages-container');
  if (!container) return;

  const existing = document.getElementById('img-typing-loader');
  if (existing) existing.remove();

  if (show) {
    const bubble = document.createElement('div');
    bubble.className = 'message-bubble model';
    bubble.id = 'img-typing-loader';
    bubble.innerHTML = `
      <div class="msg-avatar"><i class="fas fa-image"></i></div>
      <div class="msg-content-wrapper">
        <div class="typing-indicator">
          <div class="typing-dot"></div>
          <div class="typing-dot"></div>
          <div class="typing-dot"></div>
        </div>
      </div>
    `;
    container.appendChild(bubble);
    container.scrollTop = container.scrollHeight;
  }
}

/**
 * Escapes HTML string
 */
function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Sets up Drag and drop listeners + button clicks
 */
function setupImageListeners() {
  const uploadZone = document.getElementById('img-upload-zone');
  const fileInput = document.getElementById('img-file-input');
  const removeBtn = document.getElementById('btn-img-remove');
  
  const explainBtn = document.getElementById('btn-img-explain');
  const chartBtn = document.getElementById('btn-img-chart');
  const solveBtn = document.getElementById('btn-img-solve');
  
  const customInput = document.getElementById('img-input-field');
  const sendBtn = document.getElementById('btn-img-send');

  // Trigger browse click
  uploadZone.addEventListener('click', () => fileInput.click());
  
  fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      handleImageSelect(e.target.files[0]);
    }
  });

  // Drag and drop mechanics
  uploadZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadZone.classList.add('dragover');
  });
  
  uploadZone.addEventListener('dragleave', () => {
    uploadZone.classList.remove('dragover');
  });
  
  uploadZone.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadZone.classList.remove('dragover');
    if (e.dataTransfer.files.length > 0) {
      handleImageSelect(e.dataTransfer.files[0]);
    }
  });

  // Remove uploaded image
  removeBtn.addEventListener('click', resetImageState);

  // Preset action prompts
  explainBtn.addEventListener('click', () => {
    processVisionQuery("Please explain this diagram. Break down the components, flow, and key relationships shown in the visual. Teach like a professor.");
  });

  chartBtn.addEventListener('click', () => {
    processVisionQuery("Please interpret this chart or graph. Detail what parameters are plotted on the axes, summarize the data distributions/trends, and explain the key take-aways.");
  });

  solveBtn.addEventListener('click', () => {
    processVisionQuery("Analyze this image for any math equation, logic worksheet, code block, or question. Walk me through the step-by-step resolution and provide the final answer clearly.");
  });

  // Custom question textbox events
  sendBtn.addEventListener('click', () => {
    const text = customInput.value.trim();
    if (text) {
      customInput.value = '';
      processVisionQuery(text);
    }
  });

  customInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const text = customInput.value.trim();
      if (text) {
        customInput.value = '';
        processVisionQuery(text);
      }
    }
  });
}
