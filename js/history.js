/**
 * history.js
 * Visual logs browser. Renders activity listings, type badges, 
 * and handles database wipes.
 */

import { getHistory, clearHistory, logActivity } from './storage.js';
import { showToast } from './ui.js';
import { renderDashboard } from './dashboard.js';

// Dictionary of activity indicators and badges
const ACTIVITY_METADATA = {
  chat_created: { icon: 'fa-comments', color: '#c084fc', text: 'New Chat' },
  chat_query: { icon: 'fa-paper-plane', color: '#a855f7', text: 'Chat Query' },
  chat_deleted: { icon: 'fa-trash', color: '#f87171', text: 'Chat Delete' },
  chat_cleared: { icon: 'fa-dumpster', color: '#ef4444', text: 'Chats Wiped' },
  pdf_uploaded: { icon: 'fa-file-pdf', color: '#60a5fa', text: 'PDF Parse' },
  pdf_chat_query: { icon: 'fa-search', color: '#3b82f6', text: 'PDF Q&A' },
  pdf_summary: { icon: 'fa-compress-alt', color: '#34d399', text: 'PDF Summarize' },
  pdf_notes: { icon: 'fa-file-medical', color: '#10b981', text: 'PDF Notes' },
  pdf_questions: { icon: 'fa-question-circle', color: '#fbbf24', text: 'PDF Questions' },
  pdf_glossary: { icon: 'fa-book', color: '#fb923c', text: 'PDF Glossary' },
  pdf_quiz: { icon: 'fa-gamepad', color: '#ec4899', text: 'PDF Quiz' },
  image_explain: { icon: 'fa-image', color: '#67e8f9', text: 'Vision Parse' },
  ocr_processed: { icon: 'fa-expand', color: '#fb7185', text: 'OCR Extract' },
  ocr_explain: { icon: 'fa-question-circle', color: '#f43f5e', text: 'OCR Explain' },
  ocr_summarize: { icon: 'fa-compress', color: '#e11d48', text: 'OCR Summarize' },
  ocr_notes_convert: { icon: 'fa-file-signature', color: '#be123c', text: 'OCR Note Save' },
  ocr_cards_convert: { icon: 'fa-clone', color: '#9d174d', text: 'OCR Cards' },
  notes_generated: { icon: 'fa-file-alt', color: '#34d399', text: 'Note Generated' },
  note_saved: { icon: 'fa-save', color: '#059669', text: 'Note Saved' },
  deck_generated: { icon: 'fa-clone', color: '#fbbf24', text: 'Flashcards Generated' },
  quiz_completed: { icon: 'fa-lightbulb', color: '#818cf8', text: 'Quiz Finished' },
  quiz_score: { icon: 'fa-award', color: '#4f46e5', text: 'Score Logged' },
  goal_completed: { icon: 'fa-check-circle', color: '#10b981', text: 'Goal Done' },
  pomodoro_done: { icon: 'fa-hourglass-end', color: '#f472b6', text: 'Focus Session' },
  roadmap_generated: { icon: 'fa-route', color: '#fb923c', text: 'Roadmap Generated' },
  code_analyzed: { icon: 'fa-code', color: '#2dd4bf', text: 'Code Analyzed' },
  interview_started: { icon: 'fa-user-tie', color: '#f472b6', text: 'Interview Start' },
  interview_finished: { icon: 'fa-graduation-cap', color: '#ec4899', text: 'Interview Finished' },
  resume_audited: { icon: 'fa-id-card', color: '#38bdf8', text: 'Resume Match' },
  translation_done: { icon: 'fa-language', color: '#34d399', text: 'Translate Done' }
};

/**
 * Initializes History logs
 */
export function initHistory() {
  setupHistoryListeners();
  renderHistoryTable();
}

/**
 * Builds history table rows
 */
export function renderHistoryTable() {
  const tbody = document.getElementById('history-table-body');
  if (!tbody) return;
  tbody.innerHTML = '';

  const logs = getHistory();
  
  if (logs.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="3" style="text-align: center; color: var(--text-muted); padding: 30px;">
          No learning activity logs recorded yet.
        </td>
      </tr>
    `;
    return;
  }

  logs.forEach(log => {
    const tr = document.createElement('tr');
    tr.style.cssText = `
      border-bottom: 1px solid var(--border-glass);
      transition: background 0.2s;
    `;
    
    // Get metadata details
    const meta = ACTIVITY_METADATA[log.type] || { icon: 'fa-cog', color: '#94a3b8', text: 'Activity' };
    const date = new Date(log.timestamp).toLocaleString();

    tr.innerHTML = `
      <td style="padding: 12px; display: flex; align-items: center; gap: 8px;">
        <div style="
          width: 28px;
          height: 28px;
          border-radius: 6px;
          background: rgba(255,255,255,0.03);
          color: ${meta.color};
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.85rem;
        ">
          <i class="fas ${meta.icon}"></i>
        </div>
        <span style="font-weight: 600; font-size: 0.8rem; color: ${meta.color};">${meta.text}</span>
      </td>
      <td style="padding: 12px; color: var(--text-primary); font-size: 0.85rem; max-width: 400px; text-overflow: ellipsis; overflow: hidden; white-space: nowrap;">
        ${escapeHtml(log.description)}
      </td>
      <td style="padding: 12px; color: var(--text-secondary); font-size: 0.8rem;">
        ${date}
      </td>
    `;
    tbody.appendChild(tr);
  });
}

/**
 * Wipes histories
 */
function handleClearLogs() {
  const conf = confirm('Clear all activity logs? Your study statistics on the Dashboard will be reset.');
  if (conf) {
    clearHistory();
    logActivity('history_cleared', 'Cleared active study history log files');
    renderHistoryTable();
    renderDashboard(); // refresh
    showToast('Activity logs cleared!', 'success');
  }
}

/**
 * Escape HTML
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
 * Sets listeners
 */
function setupHistoryListeners() {
  const clearBtn = document.getElementById('btn-history-clear');
  if (clearBtn) {
    clearBtn.replaceWith(clearBtn.cloneNode(true));
    document.getElementById('btn-history-clear').addEventListener('click', handleClearLogs);
  }
}
