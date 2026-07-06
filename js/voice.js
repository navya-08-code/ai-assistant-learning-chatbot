/**
 * voice.js
 * Speech-to-Text and Text-to-Speech helpers using the browser's Web Speech API.
 */

import { showToast } from './ui.js';

// Synthesis State
let synth = window.speechSynthesis;
let recognition = null;

// Initialize Speech Recognition if supported
if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
  const SpeechGen = window.SpeechRecognition || window.webkitSpeechRecognition;
  recognition = new SpeechGen();
  recognition.continuous = false;
  recognition.lang = 'en-US';
  recognition.interimResults = false;
}

/**
 * Uses browser synthesis to speak text aloud
 * @param {string} text 
 */
export function speakText(text) {
  if (!synth) {
    showToast('Voice synthesis is not supported in this browser.', 'warning');
    return;
  }

  // Cancel any active speakings
  synth.cancel();

  // Strip markdown characters for a cleaner spoken text
  const cleanText = text.replace(/[*_`#\-]/g, '');

  const utterance = new SpeechSynthesisUtterance(cleanText.substring(0, 500)); // Limit to first 500 characters
  utterance.rate = 1.0;
  utterance.pitch = 1.0;
  
  synth.speak(utterance);
}

/**
 * Stops any current speech synthesis
 */
export function stopSpeaking() {
  if (synth) {
    synth.cancel();
  }
}

/**
 * Triggers microphone listening and transcribes speech to text
 * @param {Function} onTranscript - Callback with result string
 * @param {Function} onStart - Callback when microphone opens
 * @param {Function} onEnd - Callback when microphone closes
 */
export function startVoiceListening(onTranscript, onStart = null, onEnd = null) {
  if (!recognition) {
    showToast('Speech recognition is not supported in this browser.', 'warning');
    return;
  }

  recognition.onstart = () => {
    if (typeof onStart === 'function') onStart();
    showToast('Listening... Speak now.', 'info');
  };

  recognition.onerror = (e) => {
    console.error('Speech Recognition Error:', e);
    showToast('Voice recognition failed or was blocked.', 'error');
    if (typeof onEnd === 'function') onEnd();
  };

  recognition.onend = () => {
    if (typeof onEnd === 'function') onEnd();
  };

  recognition.onresult = (event) => {
    const resultText = event.results[0][0].transcript;
    if (typeof onTranscript === 'function') {
      onTranscript(resultText);
    }
  };

  recognition.start();
}
