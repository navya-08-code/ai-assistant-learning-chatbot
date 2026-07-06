/**
 * script.js
 * Main entry point, navigation router, and coordinator of EduMind AI modules.
 */

import { initStorage, getSettings, calculateLearningStreak } from './js/storage.js';
import { getApiKey, setApiKey } from './config.js';
import { showToast } from './js/ui.js';

// Lazy loading feature flag / module pointers
let modules = {};

// View mapping definitions
const VIEW_TITLES = {
  dashboard: 'Dashboard Analytics',
  chat: 'AI Chat Assistant',
  'pdf-chat': 'PDF Chat Assistant',
  'image-ai': 'Image AI Assistant',
  ocr: 'Optical Character Recognition',
  quiz: 'Interactive Quiz Generator',
  notes: 'AI Notes Generator',
  flashcards: 'Flashcards Practice',
  coding: 'AI Coding Assistant',
  planner: 'Study Planner & Pomodoro',
  roadmap: 'Learning Roadmap Generator',
  interview: 'Interview Practice Simulator',
  resume: 'Resume Analyzer',
  translator: 'AI Translator',
  history: 'Activity Logs',
  settings: 'System Settings'
};

document.addEventListener('DOMContentLoaded', () => {
  // 1. Initialize Local Storage
  initStorage();
  
  // 2. Load and Apply Settings
  applyGeneralSettings();

  // 3. Setup Navigation Event Listeners
  setupNavigation();

  // 4. Load Initial View (Dashboard)
  switchView('dashboard');
  
  // 5. Update Header Stats
  updateHeaderStats();
});

/**
 * Loads settings from storage and updates the CSS/DOM configuration
 */
function applyGeneralSettings() {
  const settings = getSettings();
  const html = document.documentElement;
  
  // Theme
  html.setAttribute('data-theme', settings.theme || 'dark');
  
  // Accent color
  html.setAttribute('data-accent', settings.accent || 'violet');
  
  // Font size
  html.setAttribute('data-font-size', settings.fontSize || 'medium');
  
  // Sidebar collapsed state
  const sidebar = document.getElementById('app-sidebar');
  if (settings.sidebarCollapsed) {
    sidebar.classList.add('collapsed');
  } else {
    sidebar.classList.remove('collapsed');
  }
}

/**
 * Validates state of the API key and handles warning modal/status indicators
 */
export function checkApiStatus() {
  // No-op since API key is hardcoded directly inside the code config.js
}

/**
 * Updates streak display in the common header
 */
export function updateHeaderStats() {
  const streakSpan = document.getElementById('header-streak-count');
  if (streakSpan) {
    streakSpan.textContent = calculateLearningStreak();
  }
}

/**
 * Handles sidebar link selections and page swapping
 */
function setupNavigation() {
  const sidebar = document.getElementById('app-sidebar');
  const collapseBtn = document.getElementById('collapse-btn');
  const menuToggle = document.getElementById('menu-toggle');
  
  // Toggle Sidebar Collapse
  collapseBtn.addEventListener('click', () => {
    sidebar.classList.toggle('collapsed');
    const isCollapsed = sidebar.classList.contains('collapsed');
    // Save to storage
    const current = getSettings();
    current.sidebarCollapsed = isCollapsed;
    localStorage.setItem('edumind_settings', JSON.stringify(current));
  });

  // Mobile menu toggle
  menuToggle.addEventListener('click', () => {
    sidebar.classList.toggle('mobile-active');
  });

  // Sidebar item routing click handlers
  const navItems = document.querySelectorAll('.nav-item');
  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      const view = item.getAttribute('data-view');
      if (view) {
        switchView(view);
        // Hide mobile sidebar if active
        sidebar.classList.remove('mobile-active');
      }
    });
  });
}

/**
 * Switches views and initializes the target module dynamically
 * @param {string} viewId 
 */
export async function switchView(viewId) {
  // 1. Deactivate current active nav items and sections
  document.querySelectorAll('.nav-item').forEach(item => {
    if (item.getAttribute('data-view') === viewId) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });

  document.querySelectorAll('.view-section').forEach(sec => {
    sec.classList.remove('active');
  });

  // 2. Activate target view section
  const targetSection = document.getElementById(`view-${viewId}`);
  if (targetSection) {
    targetSection.classList.add('active');
  }

  // 3. Update active title
  const titleEl = document.getElementById('current-view-title');
  if (titleEl) {
    titleEl.textContent = VIEW_TITLES[viewId] || 'EduMind AI';
  }

  // 4. Initialize or load the page-specific script
  await initViewModule(viewId);
}

/**
 * Dynamic import wrapper for modules
 * @param {string} viewId 
 */
async function initViewModule(viewId) {
  try {
    if (!modules[viewId]) {
      // Lazy load standard script
      const modulePath = `./js/${viewId}.js`;
      const module = await import(modulePath);
      modules[viewId] = module;
      
      // Call standard initiator function inside module if it exists
      const initFuncName = `init${capitalizeFirst(viewId)}`;
      if (typeof module[initFuncName] === 'function') {
        module[initFuncName]();
      } else if (typeof module.init === 'function') {
        module.init();
      }
    } else {
      // Re-trigger view update if already loaded
      const reinitFuncName = `render${capitalizeFirst(viewId)}`;
      if (typeof modules[viewId][reinitFuncName] === 'function') {
        modules[viewId][reinitFuncName]();
      } else if (typeof modules[viewId].render === 'function') {
        modules[viewId].render();
      }
    }
  } catch (error) {
    console.warn(`Module load or init failed for view: ${viewId}. Error:`, error);
  }
}

/**
 * Capitalizes string helper (e.g. pdf-chat -> PdfChat)
 */
function capitalizeFirst(string) {
  return string
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
}
