/**
 * notes.js
 * Handles AI Notes Generation (Short, Detailed, Revision, ASCII Mindmap), 
 * saving notes, loading notes list, and PDF/copy actions.
 */

import { generateText } from './gemini.js';
import { getNotes, saveNote, deleteNote, logActivity } from './storage.js';
import { toggleLoader, showToast, renderMarkdown, copyToClipboard } from './ui.js';
import { exportToPdf } from './export.js';

let activeNote = null;

/**
 * Initializes Notes view
 */
export function initNotes() {
  setupNotesListeners();
  renderSavedNotesList();
  resetNotesOutputState();
}

/**
 * Clear display panel
 */
function resetNotesOutputState() {
  activeNote = null;
  document.getElementById('notes-output-title').innerHTML = '<i class="fas fa-file-alt" style="color: var(--accent);"></i> Note Content';
  document.getElementById('notes-output-box').innerHTML = 'Generate or select notes on the left to display content here.';
  
  document.getElementById('btn-notes-copy').style.display = 'none';
  document.getElementById('btn-notes-pdf').style.display = 'none';
}

/**
 * Renders list of cached notes from storage
 */
function renderSavedNotesList() {
  const container = document.getElementById('notes-saved-list');
  if (!container) return;
  container.innerHTML = '';

  const notes = getNotes();
  
  if (notes.length === 0) {
    container.innerHTML = '<div style="color: var(--text-muted); font-size: 0.85rem; text-align: center; margin-top: 15px;">No saved notes</div>';
    return;
  }

  notes.forEach(note => {
    const item = document.createElement('div');
    item.className = 'history-item';
    item.style.padding = '10px 12px';
    item.setAttribute('data-id', note.id);
    
    let typeIcon = 'fa-file-alt';
    if (note.type === 'mindmap') typeIcon = 'fa-project-diagram';
    else if (note.type === 'exam') typeIcon = 'fa-bolt';
    else if (note.type === 'onepage') typeIcon = 'fa-file';

    item.innerHTML = `
      <div style="display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0;">
        <i class="fas ${typeIcon}" style="font-size: 0.85rem; color: var(--accent);"></i>
        <span class="history-item-title" style="font-size: 0.8rem;">${note.title}</span>
      </div>
      <span class="history-item-delete" style="font-size: 0.75rem;"><i class="fas fa-trash-alt"></i></span>
    `;

    // Click to select
    item.addEventListener('click', (e) => {
      if (e.target.closest('.history-item-delete')) {
        e.stopPropagation();
        if (confirm('Delete this note?')) {
          deleteNote(note.id);
          renderSavedNotesList();
          if (activeNote && activeNote.id === note.id) {
            resetNotesOutputState();
          }
        }
        return;
      }
      selectNote(note);
    });

    container.appendChild(item);
  });
}

/**
 * Displays a note content in the output panel
 * @param {object} note 
 */
function selectNote(note) {
  activeNote = note;
  
  // Highlight active
  document.querySelectorAll('#notes-saved-list .history-item').forEach(item => {
    if (item.getAttribute('data-id') === note.id) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });

  const titleEl = document.getElementById('notes-output-title');
  const boxEl = document.getElementById('notes-output-box');
  
  titleEl.innerHTML = `<i class="fas fa-file-alt" style="color: var(--accent);"></i> ${note.title}`;
  boxEl.innerHTML = renderMarkdown(note.content);
  
  // Show actions
  document.getElementById('btn-notes-copy').style.display = 'inline-flex';
  document.getElementById('btn-notes-pdf').style.display = 'inline-flex';
}

/**
 * Requests Gemini to generate study notes based on topic and format selection
 */
async function generateStudyNotes() {
  const topicEl = document.getElementById('notes-topic');
  const typeEl = document.getElementById('notes-type');
  
  const topic = topicEl.value.trim();
  const type = typeEl.value;
  
  if (!topic) {
    showToast('Please specify a topic or subject.', 'warning');
    return;
  }

  toggleLoader(true, `Drafting your ${type.toUpperCase()} notes...`);

  let prompt = '';
  
  if (type === 'short') {
    prompt = `Generate concise, clear, short summary notes on the topic: "${topic}". Explain key equations/principles in 1-2 sentences. Keep it short and readable.`;
  } else if (type === 'detailed') {
    prompt = `Act as an expert professor. Generate comprehensive, deep learning notes on the topic: "${topic}". Include detailed step-by-step explanations, historical/logical background, real-world examples, and structure it using clear subheadings.`;
  } else if (type === 'exam') {
    prompt = `Create an exam-revision cheatsheet for the topic: "${topic}". Highlight key formulas, definitions, crucial facts, common exam pitfalls, and standard high-yield questions.`;
  } else if (type === 'onepage') {
    prompt = `Produce a structured one-page summary for the topic: "${topic}". Group the main ideas into bulleted sections. Aim for density and clarity.`;
  } else if (type === 'mindmap') {
    prompt = `Build a logical mind map representing the hierarchical tree structure of subtopics, ideas, and concepts within "${topic}". Render this mind map ONLY using clean ASCII text tree diagram format, then list short explanations below the branches.`;
  }

  try {
    const response = await generateText(prompt);
    toggleLoader(false);
    
    // Clear inputs
    topicEl.value = '';

    // Auto save note to LocalStorage
    const typeLabel = typeEl.options[typeEl.selectedIndex].text;
    const title = `${topic} (${typeLabel})`;
    const note = saveNote(title, response, type);
    
    // Refresh list and display note
    renderSavedNotesList();
    selectNote(note);
    
    showToast('Notes generated and saved!', 'success');
    logActivity('notes_generated', `Generated and saved notes for "${topic}"`);
  } catch (error) {
    toggleLoader(false);
    showToast('Failed to generate notes: ' + error.message, 'error');
  }
}

/**
 * Binds DOM event listeners
 */
function setupNotesListeners() {
  const generateBtn = document.getElementById('btn-notes-generate');
  const copyBtn = document.getElementById('btn-notes-copy');
  const pdfBtn = document.getElementById('btn-notes-pdf');

  if (generateBtn) {
    generateBtn.replaceWith(generateBtn.cloneNode(true));
    document.getElementById('btn-notes-generate').addEventListener('click', generateStudyNotes);
  }

  if (copyBtn) {
    copyBtn.replaceWith(copyBtn.cloneNode(true));
    document.getElementById('btn-notes-copy').addEventListener('click', () => {
      if (activeNote) {
        copyToClipboard(activeNote.content, 'Notes copied to clipboard!');
      }
    });
  }

  if (pdfBtn) {
    pdfBtn.replaceWith(pdfBtn.cloneNode(true));
    document.getElementById('btn-notes-pdf').addEventListener('click', () => {
      if (activeNote) {
        exportToPdf(activeNote.title, activeNote.content);
      }
    });
  }
}
