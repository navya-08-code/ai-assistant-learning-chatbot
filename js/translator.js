/**
 * translator.js
 * Multi-language AI translation module. Handles translating input text 
 * into Hindi, Gujarati, English, French, German, or Spanish.
 */

import { generateText } from './gemini.js';
import { logActivity } from './storage.js';
import { toggleLoader, showToast, copyToClipboard } from './ui.js';

let activeTranslationResult = '';

/**
 * Initializes Translator View
 */
export function initTranslator() {
  setupTranslatorListeners();
  resetTranslatorState();
}

/**
 * Resets state
 */
function resetTranslatorState() {
  activeTranslationResult = '';
  document.getElementById('trans-input-text').value = '';
  document.getElementById('trans-output-box').textContent = 'Translation output will appear here.';
}

/**
 * Translates input text using Gemini
 */
async function executeTranslation() {
  const srcLangEl = document.getElementById('trans-lang-src');
  const destLangEl = document.getElementById('trans-lang-dest');
  const inputTextEl = document.getElementById('trans-input-text');

  const srcLang = srcLangEl.value;
  const destLang = destLangEl.value;
  const text = inputTextEl.value.trim();

  if (!text) {
    showToast('Please enter text to translate.', 'warning');
    return;
  }

  const destLangName = destLangEl.options[destLangEl.selectedIndex].text;
  const srcLangName = srcLang === 'auto' ? 'Auto-Detect' : srcLangEl.options[srcLangEl.selectedIndex].text;

  toggleLoader(true, `Translating to ${destLangName}...`);

  const prompt = `You are a professional translator. Translate the text provided below into "${destLangName}". 
  The source language is: "${srcLangName}". 
  Provide ONLY the direct translation. Do not write intros, explanations, notes, or markdown tags.
  
  Text to translate:
  ${text}`;

  try {
    const translation = await generateText(prompt);
    toggleLoader(false);

    activeTranslationResult = translation.trim();
    
    const outputBox = document.getElementById('trans-output-box');
    outputBox.textContent = activeTranslationResult;

    showToast('Translation complete!', 'success');
    logActivity('translation_done', `Translated text from ${srcLangName} to ${destLangName}`);
  } catch (error) {
    toggleLoader(false);
    showToast('Translation failed: ' + error.message, 'error');
  }
}

/**
 * Setup Button listeners
 */
function setupTranslatorListeners() {
  const transBtn = document.getElementById('btn-trans-execute');
  const copyBtn = document.getElementById('btn-trans-copy');

  if (transBtn) {
    transBtn.replaceWith(transBtn.cloneNode(true));
    document.getElementById('btn-trans-execute').addEventListener('click', executeTranslation);
  }

  if (copyBtn) {
    copyBtn.replaceWith(copyBtn.cloneNode(true));
    document.getElementById('btn-trans-copy').addEventListener('click', () => {
      if (activeTranslationResult) {
        copyToClipboard(activeTranslationResult, 'Translation copied!');
      } else {
        showToast('Nothing to copy yet.', 'warning');
      }
    });
  }
}
