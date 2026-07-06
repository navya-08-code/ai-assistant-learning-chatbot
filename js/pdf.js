/**
 * pdf.js
 * Client-side PDF parsing via pdf.js, text chunk compiling, and QA query generation.
 */

import { generateText, generateChat } from './gemini.js';
import { logActivity } from './storage.js';
import { renderMarkdown, showToast } from './ui.js';

// Setup pdf.js global worker
if (window.pdfjsLib) {
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

let activePdfText = '';
let activePdfName = '';
let activePdfPages = 0;
let pdfChatHistory = []; // Local history of the PDF chat

/**
 * Initializes the PDF Assistant listeners
 */
export function initPdfChat() {
  setupPdfListeners();
  resetPdfState();
}

/**
 * Clears PDF storage variables and disables UI elements
 */
function resetPdfState() {
  activePdfText = '';
  activePdfName = '';
  activePdfPages = 0;
  pdfChatHistory = [];

  const uploadZone = document.getElementById('pdf-upload-zone');
  const detailsBox = document.getElementById('pdf-details');
  const actionsBox = document.getElementById('pdf-actions-box');
  const inputField = document.getElementById('pdf-input-field');
  const sendBtn = document.getElementById('btn-pdf-send');

  if (uploadZone) uploadZone.style.display = 'flex';
  if (detailsBox) detailsBox.style.display = 'none';

  if (actionsBox) {
    actionsBox.style.pointerEvents = 'none';
    actionsBox.style.opacity = '0.5';
  }
  if (inputField) {
    inputField.disabled = true;
    inputField.placeholder = "Upload a PDF first...";
    inputField.value = '';
  }
  if (sendBtn) sendBtn.disabled = true;

  // Clear messages container to default message
  const msgContainer = document.getElementById('pdf-messages-container');
  if (msgContainer) {
    msgContainer.innerHTML = `
      <div class="message-bubble model">
        <div class="msg-avatar"><i class="fas fa-file-pdf"></i></div>
        <div class="msg-content-wrapper">
          <div class="msg-body">
            Please upload a PDF document on the left. Once parsed, you can ask questions directly about the file. EduMind will strictly constrain its responses to your file.
          </div>
        </div>
      </div>
    `;
  }
}

/**
 * Reads array buffer from PDF file and extracts text page-by-page
 */
function handlePdfSelect(file) {
  if (!file || !file.name.endsWith('.pdf')) {
    showToast('Invalid file format. Please upload a PDF.', 'error');
    return;
  }

  activePdfName = file.name;
  
  // Show parsing state
  document.getElementById('pdf-upload-zone').style.display = 'none';
  const detailsBox = document.getElementById('pdf-details');
  detailsBox.style.display = 'block';
  document.getElementById('pdf-filename').textContent = file.name;
  document.getElementById('pdf-pagecount').textContent = 'Parsing...';
  
  const progressBar = document.getElementById('pdf-progress-bar');
  progressBar.style.width = '10%';

  const reader = new FileReader();
  reader.onload = async function () {
    try {
      const typedArray = new Uint8Array(this.result);
      
      // Load PDF
      const pdf = await window.pdfjsLib.getDocument({ data: typedArray }).promise;
      activePdfPages = pdf.numPages;
      document.getElementById('pdf-pagecount').textContent = `${pdf.numPages} pages`;
      
      let fullText = '';
      
      // Extract page texts
      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const textContent = await page.getTextContent();
        const pageText = textContent.items.map(item => item.str).join(' ');
        fullText += `\n[Page ${pageNum}]\n${pageText}\n`;
        
        // Progress update
        const pct = Math.round((pageNum / pdf.numPages) * 90) + 10;
        progressBar.style.width = `${pct}%`;
      }

      activePdfText = fullText.trim();
      
      if (activePdfText.length < 50) {
        showToast('Extracted text is very short. This might be a scanned image PDF. Try running it through OCR!', 'warning');
      } else {
        showToast('PDF Parsed Successfully!', 'success');
      }

      progressBar.style.width = '100%';
      setTimeout(() => { progressBar.style.width = '0%'; }, 1500);

      // Unlock UI
      document.getElementById('pdf-actions-box').style.style = '';
      const actionsBox = document.getElementById('pdf-actions-box');
      actionsBox.style.pointerEvents = 'auto';
      actionsBox.style.opacity = '1';

      const inputField = document.getElementById('pdf-input-field');
      inputField.disabled = false;
      inputField.placeholder = "Ask any question about this PDF...";
      inputField.focus();

      document.getElementById('btn-pdf-send').disabled = false;
      
      // Clear welcome and add "Parsed" greeting
      const container = document.getElementById('pdf-messages-container');
      container.innerHTML = `
        <div class="message-bubble model">
          <div class="msg-avatar"><i class="fas fa-file-pdf"></i></div>
          <div class="msg-content-wrapper">
            <div class="msg-body">
              Successfully parsed **${activePdfName}** (${activePdfPages} pages). What study aid do you want to generate, or what question do you have about the contents?
            </div>
          </div>
        </div>
      `;

      logActivity('pdf_uploaded', `Uploaded and processed document: "${activePdfName}"`);
    } catch (error) {
      console.error('PDF parsing error:', error);
      showToast('Failed to parse PDF document.', 'error');
      resetPdfState();
    }
  };

  reader.readAsArrayBuffer(file);
}

/**
 * Formats question to inject PDF text context and query Gemini
 */
async function sendPdfQuestion() {
  const inputEl = document.getElementById('pdf-input-field');
  const query = inputEl.value.trim();
  if (!query || !activePdfText) return;

  // Clear input
  inputEl.value = '';

  const container = document.getElementById('pdf-messages-container');
  
  // 1. Add User Bubble
  const userBubble = document.createElement('div');
  userBubble.className = 'message-bubble user';
  userBubble.innerHTML = `
    <div class="msg-avatar"><i class="fas fa-user"></i></div>
    <div class="msg-content-wrapper">
      <div class="msg-body">${escapeHtml(query)}</div>
    </div>
  `;
  container.appendChild(userBubble);
  container.scrollTop = container.scrollHeight;

  // 2. Add loading animation
  toggleLoadingIndicator(true);

  // 3. Build Prompt with PDF restriction
  const systemInstruction = `You are EduMind AI, a tutor analyzing a student's document.
Answer the user's questions ONLY using the extracted text below.
If the answer is NOT mentioned or cannot be inferred from the text, state that you cannot find the answer in the document. Do not fabricate facts.

--- Extracted PDF Content ---
${activePdfText.substring(0, 30000)} // Truncated to fits standard token boundaries just in case
--- End of PDF Content ---`;

  try {
    pdfChatHistory.push({ role: 'user', content: query });
    
    // Request content
    const responseText = await generateChat(pdfChatHistory, systemInstruction);
    
    pdfChatHistory.push({ role: 'model', content: responseText });

    // Render Response
    toggleLoadingIndicator(false);
    
    const modelBubble = document.createElement('div');
    modelBubble.className = 'message-bubble model';
    modelBubble.innerHTML = `
      <div class="msg-avatar"><i class="fas fa-robot"></i></div>
      <div class="msg-content-wrapper">
        <div class="msg-body">${renderMarkdown(responseText)}</div>
        <div class="msg-meta">
          <span>${new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}</span>
        </div>
      </div>
    `;
    container.appendChild(modelBubble);
    container.scrollTop = container.scrollHeight;
    
    logActivity('pdf_chat_query', `Queried PDF "${activePdfName}": "${query.substring(0, 25)}..."`);
  } catch (error) {
    toggleLoadingIndicator(false);
    showToast('Failed to get response: ' + error.message, 'error');
  }
}

/**
 * Triggers instant operations (Summary, Glossary, Quiz)
 * @param {string} mode - 'summary' | 'notes' | 'questions' | 'glossary' | 'quiz'
 */
async function runInstantPdfAction(mode) {
  if (!activePdfText) return;
  
  toggleLoadingIndicator(true);
  
  let prompt = '';
  let activityType = '';
  
  if (mode === 'summary') {
    prompt = "Create a structured, bullet-pointed summary of this document. Cover all key sections and main arguments.";
    activityType = 'pdf_summary';
  } else if (mode === 'notes') {
    prompt = "Generate detailed, comprehensive learning notes from this document. Use headers, bullet points, and explain formulas/concepts step-by-step.";
    activityType = 'pdf_notes';
  } else if (mode === 'questions') {
    prompt = "Extract and formulate the top 10 most important conceptual or practice questions from this document, along with detailed answers for each.";
    activityType = 'pdf_questions';
  } else if (mode === 'glossary') {
    prompt = "Create a glossary listing all key definitions, abbreviations, and terminology defined or used in this document.";
    activityType = 'pdf_glossary';
  } else if (mode === 'quiz') {
    prompt = "Generate a practice quiz with 5 multiple-choice questions (MCQs) based on this text. For each question, provide 4 options (A, B, C, D) and explain the correct choice at the end.";
    activityType = 'pdf_quiz';
  }

  const systemInstruction = `You are EduMind AI. Analyze this document and generate the requested study material. Answer ONLY using the content of the document.
  
--- Document Text ---
${activePdfText.substring(0, 30000)}
--- End ---`;

  try {
    const responseText = await generateText(prompt, systemInstruction);
    toggleLoadingIndicator(false);

    // Append to messages area
    const container = document.getElementById('pdf-messages-container');
    const bubble = document.createElement('div');
    bubble.className = 'message-bubble model';
    bubble.innerHTML = `
      <div class="msg-avatar"><i class="fas fa-magic"></i></div>
      <div class="msg-content-wrapper">
        <div class="msg-body">
          <h3>Generated ${mode.toUpperCase()}</h3>
          <hr style="margin: 10px 0; border: 0; border-top: 1px solid var(--border-glass)">
          ${renderMarkdown(responseText)}
        </div>
        <div class="msg-meta">
          <button class="msg-action-btn copy-action-val" style="margin-top: 6px;"><i class="far fa-copy"></i> Copy to Clipboard</button>
        </div>
      </div>
    `;
    
    bubble.querySelector('.copy-action-val').addEventListener('click', () => {
      navigator.clipboard.writeText(responseText).then(() => {
        showToast('Extracted study material copied!', 'success');
      });
    });

    container.appendChild(bubble);
    container.scrollTop = container.scrollHeight;
    
    logActivity(activityType, `Generated ${mode} for PDF "${activePdfName}"`);
  } catch (error) {
    toggleLoadingIndicator(false);
    showToast('Failed to generate study material: ' + error.message, 'error');
  }
}

/**
 * Toggles loader dots bubble inside PDF panel
 */
function toggleLoadingIndicator(show) {
  const container = document.getElementById('pdf-messages-container');
  if (!container) return;

  const existing = document.getElementById('pdf-typing-loader');
  if (existing) existing.remove();

  if (show) {
    const bubble = document.createElement('div');
    bubble.className = 'message-bubble model';
    bubble.id = 'pdf-typing-loader';
    bubble.innerHTML = `
      <div class="msg-avatar"><i class="fas fa-file-pdf"></i></div>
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
 * Escapes HTML characters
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
 * Sets up PDF view listeners
 */
function setupPdfListeners() {
  const uploadZone = document.getElementById('pdf-upload-zone');
  const fileInput = document.getElementById('pdf-file-input');
  
  const sendBtn = document.getElementById('btn-pdf-send');
  const inputField = document.getElementById('pdf-input-field');

  const summaryBtn = document.getElementById('btn-pdf-summary');
  const notesBtn = document.getElementById('btn-pdf-notes');
  const questionsBtn = document.getElementById('btn-pdf-questions');
  const glossaryBtn = document.getElementById('btn-pdf-glossary');
  const quizBtn = document.getElementById('btn-pdf-quiz');

  // Trigger select
  uploadZone.addEventListener('click', () => fileInput.click());
  
  fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      handlePdfSelect(e.target.files[0]);
    }
  });

  // Drag and drop events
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
      handlePdfSelect(e.dataTransfer.files[0]);
    }
  });

  // Action clicks
  summaryBtn.addEventListener('click', () => runInstantPdfAction('summary'));
  notesBtn.addEventListener('click', () => runInstantPdfAction('notes'));
  questionsBtn.addEventListener('click', () => runInstantPdfAction('questions'));
  glossaryBtn.addEventListener('click', () => runInstantPdfAction('glossary'));
  quizBtn.addEventListener('click', () => runInstantPdfAction('quiz'));

  // Custom text input
  sendBtn.addEventListener('click', sendPdfQuestion);
  inputField.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') sendPdfQuestion();
  });
}
