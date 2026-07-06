/**
 * ocr.js
 * Performs Optical Character Recognition on handwritten notes using Tesseract.js,
 * and processes extracted text with Gemini.
 */

import { generateText } from './gemini.js';
import { saveNote, saveFlashcardDeck, logActivity } from './storage.js';
import { toggleLoader, showToast, renderMarkdown } from './ui.js';

let extractedText = '';

/**
 * Initializes the OCR View
 */
export function initOcr() {
  setupOcrListeners();
  resetOcrState();
}

/**
 * Resets variables and locks controls
 */
function resetOcrState() {
  extractedText = '';
  document.getElementById('ocr-raw-textarea').value = '';
  document.getElementById('ocr-ai-output').innerHTML = 'Select an action above to analyze the extracted text.';
  
  toggleOcrButtons(false);
}

/**
 * Enables or disables OCR analytical action buttons
 * @param {boolean} enable 
 */
function toggleOcrButtons(enable) {
  const btns = [
    'btn-ocr-explain',
    'btn-ocr-summarize',
    'btn-ocr-notes',
    'btn-ocr-cards'
  ];
  
  btns.forEach(id => {
    const btn = document.getElementById(id);
    if (btn) btn.disabled = !enable;
  });
}

/**
 * Processes OCR on the selected image file
 * @param {File} file 
 */
function runOcrProcessing(file) {
  if (!file) return;
  
  toggleLoader(true, 'Initializing Tesseract OCR Engine...');
  
  // Create object URL for Tesseract to ingest
  const imageUrl = URL.createObjectURL(file);
  
  window.Tesseract.recognize(
    imageUrl,
    'eng',
    {
      logger: m => {
        if (m.status === 'recognizing') {
          const pct = Math.round(m.progress * 100);
          toggleLoader(true, `Extracting text: ${pct}%`);
        }
      }
    }
  ).then(({ data: { text } }) => {
    toggleLoader(false);
    URL.revokeObjectURL(imageUrl); // clean up

    extractedText = text.trim();
    
    if (!extractedText) {
      showToast('OCR completed, but no text could be detected in this image.', 'warning');
      resetOcrState();
      return;
    }

    document.getElementById('ocr-raw-textarea').value = extractedText;
    toggleOcrButtons(true);
    showToast('Text extracted successfully!', 'success');
    logActivity('ocr_processed', `Extracted text from uploaded notes image (${extractedText.length} characters)`);
  }).catch(err => {
    toggleLoader(false);
    URL.revokeObjectURL(imageUrl);
    console.error('OCR Error:', err);
    showToast('Failed to parse text from image.', 'error');
    resetOcrState();
  });
}

/**
 * Processes raw OCR text using Gemini
 * @param {string} mode - 'explain' | 'summarize' | 'notes' | 'cards'
 */
async function processOcrText(mode) {
  const rawText = document.getElementById('ocr-raw-textarea').value.trim();
  if (!rawText) {
    showToast('Extracted text is empty.', 'warning');
    return;
  }

  toggleLoader(true, 'Consulting EduMind Tutor...');
  
  let prompt = '';
  let activityType = '';
  
  if (mode === 'explain') {
    prompt = `The following text was extracted from handwritten notes using OCR. Explain the key concepts, formulas, and main points step-by-step like a professor:\n\n${rawText}`;
    activityType = 'ocr_explain';
  } else if (mode === 'summarize') {
    prompt = `Generate a concise summary of the following OCR-extracted text:\n\n${rawText}`;
    activityType = 'ocr_summarize';
  } else if (mode === 'notes') {
    prompt = `Organize the following raw OCR text into beautiful, structured, clean revision notes with headers and bullet points. Retain all factual details:\n\n${rawText}`;
    activityType = 'ocr_notes_convert';
  } else if (mode === 'cards') {
    prompt = `Create a list of 5-8 flashcard question/answers based on the following notes. Respond ONLY with a valid JSON array of objects, containing "front" and "back" keys. Do not include markdown wraps or explanation outside the JSON. Example structure:\n[{"front": "Question", "back": "Answer"}]\n\nNotes:\n${rawText}`;
    activityType = 'ocr_cards_convert';
  }

  try {
    const response = await generateText(prompt);
    toggleLoader(false);
    
    const outputBox = document.getElementById('ocr-ai-output');

    if (mode === 'cards') {
      // Try to parse JSON flashcards
      try {
        // Strip markdown fences if Gemini added them despite rules
        const cleanJsonText = response.replace(/```json/g, '').replace(/```/g, '').trim();
        const cardsArray = JSON.parse(cleanJsonText);
        
        if (Array.isArray(cardsArray) && cardsArray.length > 0) {
          saveFlashcardDeck('OCR Generated Deck', cardsArray);
          outputBox.innerHTML = `<div style="color: #34d399; font-weight: 600; padding: 20px 0;">
            <i class="fas fa-check-circle"></i> Successfully created flashcard deck "OCR Generated Deck" with ${cardsArray.length} cards!
            Go to the Flashcards tab to review.
          </div>
          <hr style="border-color: var(--border-glass)">
          <h4>Extracted Flashcards preview:</h4>
          <ul>
            ${cardsArray.map(c => `<li><strong>Q:</strong> ${c.front}<br><strong>A:</strong> ${c.back}</li>`).join('')}
          </ul>`;
          showToast('Flashcard deck saved!', 'success');
        } else {
          throw new Error('Parsed object is not a non-empty array');
        }
      } catch (e) {
        console.error('Failed to parse cards JSON:', e, response);
        outputBox.innerHTML = `<div>
          <span style="color: #fbbf24;"><i class="fas fa-exclamation-triangle"></i> Generated cards format was not readable directly, but here is the raw output:</span>
          <pre>${response}</pre>
        </div>`;
      }
    } else if (mode === 'notes') {
      // Save structured notes
      const savedNote = saveNote('OCR Notes ' + new Date().toLocaleDateString(), response, 'general');
      outputBox.innerHTML = `<div style="color: #34d399; font-weight: 600; padding-bottom: 12px;">
        <i class="fas fa-check-circle"></i> Saved successfully as note: "${savedNote.title}"! Visit the Notes tab to view or export.
      </div>
      <hr style="border-color: var(--border-glass); margin-bottom: 16px;">
      ${renderMarkdown(response)}`;
      showToast('Notes saved!', 'success');
    } else {
      // Standard Explain / Summarize
      outputBox.innerHTML = renderMarkdown(response);
    }
    
    logActivity(activityType, `Processed OCR text with Gemini in mode: "${mode}"`);
  } catch (error) {
    toggleLoader(false);
    showToast('Failed to process text: ' + error.message, 'error');
  }
}

/**
 * Hook up OCR drag and drop zones
 */
function setupOcrListeners() {
  const uploadZone = document.getElementById('ocr-upload-zone');
  const fileInput = document.getElementById('ocr-file-input');

  const explainBtn = document.getElementById('btn-ocr-explain');
  const summarizeBtn = document.getElementById('btn-ocr-summarize');
  const notesBtn = document.getElementById('btn-ocr-notes');
  const cardsBtn = document.getElementById('btn-ocr-cards');

  // Trigger browse click
  uploadZone.addEventListener('click', () => fileInput.click());
  
  fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      runOcrProcessing(e.target.files[0]);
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
      runOcrProcessing(e.dataTransfer.files[0]);
    }
  });

  // Actions
  explainBtn.addEventListener('click', () => processOcrText('explain'));
  summarizeBtn.addEventListener('click', () => processOcrText('summarize'));
  notesBtn.addEventListener('click', () => processOcrText('notes'));
  cardsBtn.addEventListener('click', () => processOcrText('cards'));
}
