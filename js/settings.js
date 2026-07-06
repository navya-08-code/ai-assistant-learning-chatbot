/**
 * settings.js
 * Handles Theme modes, Accent color, Font sizing, API Key updates, 
 * local database backups, and app resets.
 */

import { getApiKey, setApiKey } from '../config.js';
import { getSettings, saveSettings, clearAllAppData, logActivity } from './storage.js';
import { showToast, toggleLoader } from './ui.js';
import { checkApiStatus, updateHeaderStats } from '../script.js';
import { exportToJsonBackup } from './export.js';

let selectedAccent = 'violet';

/**
 * Initializes Settings Page
 */
export function initSettings() {
  setupSettingsListeners();
  loadCurrentSettings();
}

/**
 * Loads current settings from localStorage and populates fields
 */
function loadCurrentSettings() {
  const settings = getSettings();

  // 1. Populate Theme
  document.getElementById('settings-theme').value = settings.theme || 'dark';

  // 2. Highlight active Accent color dot
  selectedAccent = settings.accent || 'violet';
  document.querySelectorAll('.accent-dot').forEach(dot => {
    if (dot.getAttribute('data-color') === selectedAccent) {
      dot.classList.add('active');
    } else {
      dot.classList.remove('active');
    }
  });

  // 3. Populate Font size
  document.getElementById('settings-font-size').value = settings.fontSize || 'medium';
}

/**
 * Saves input settings to LocalStorage and applies to DOM
 */
function saveUserSettings() {
  const theme = document.getElementById('settings-theme').value;
  const fontSize = document.getElementById('settings-font-size').value;

  // Save general visual settings
  const updatedSettings = saveSettings({
    theme,
    accent: selectedAccent,
    fontSize
  });

  // Apply to Document Element instantly
  const html = document.documentElement;
  html.setAttribute('data-theme', updatedSettings.theme);
  html.setAttribute('data-accent', updatedSettings.accent);
  html.setAttribute('data-font-size', updatedSettings.fontSize);

  // Sync API status in header
  checkApiStatus();
  updateHeaderStats();

  logActivity('settings_saved', 'Updated system preferences and settings configuration');
  showToast('Settings saved successfully!', 'success');
}

/**
 * Exports full app storage as JSON file
 */
function backupStudyRecords() {
  const keysToExport = [
    'edumind_settings',
    'edumind_chats',
    'edumind_notes',
    'edumind_flashcards',
    'edumind_quiz_scores',
    'edumind_planner',
    'edumind_history',
    'edumind_api_key'
  ];

  const manifest = {};
  keysToExport.forEach(key => {
    const val = localStorage.getItem(key);
    if (val) {
      try {
        manifest[key] = JSON.parse(val);
      } catch (e) {
        manifest[key] = val; // fallback for raw strings like api key
      }
    }
  });

  exportToJsonBackup(manifest);
}

/**
 * Performs full system reset
 */
function performFactoryReset() {
  const conf = confirm('CRITICAL: Wiping all local learning data? All chats, notes, flashcards, scores, and configured API keys will be deleted permanently. This cannot be undone.');
  if (conf) {
    toggleLoader(true, 'Wiping Local Storage...');
    setTimeout(() => {
      clearAllAppData();
      toggleLoader(false);
      showToast('Wipe complete. Reloading application...', 'success');
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    }, 1500);
  }
}

/**
 * Binds Click event listeners
 */
function setupSettingsListeners() {
  const saveBtn = document.getElementById('btn-save-settings');
  const backupBtn = document.getElementById('btn-export-profile');
  const resetBtn = document.getElementById('btn-factory-reset');

  // Save Settings click
  if (saveBtn) {
    saveBtn.replaceWith(saveBtn.cloneNode(true));
    document.getElementById('btn-save-settings').addEventListener('click', saveUserSettings);
  }

  // Backup Click
  if (backupBtn) {
    backupBtn.replaceWith(backupBtn.cloneNode(true));
    document.getElementById('btn-export-profile').addEventListener('click', backupStudyRecords);
  }

  // Factory reset click
  if (resetBtn) {
    resetBtn.replaceWith(resetBtn.cloneNode(true));
    document.getElementById('btn-factory-reset').addEventListener('click', performFactoryReset);
  }

  // Accent Color dots selection
  const dots = document.querySelectorAll('.accent-dot');
  dots.forEach(dot => {
    dot.replaceWith(dot.cloneNode(true));
  });

  document.querySelectorAll('.accent-dot').forEach(dot => {
    dot.addEventListener('click', () => {
      document.querySelectorAll('.accent-dot').forEach(d => d.classList.remove('active'));
      dot.classList.add('active');
      selectedAccent = dot.getAttribute('data-color');
      
      // Live preview accent
      document.documentElement.setAttribute('data-accent', selectedAccent);
    });
  });
}
