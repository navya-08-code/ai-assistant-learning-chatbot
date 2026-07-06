/**
 * chat.js
 * Handles AI Chat Assistant page interactions, history rendering, message rendering, 
 * code highlight tags, and chat export.
 */

import { generateChat } from './gemini.js';
import { 
  getChats, 
  createChat, 
  getChatById, 
  addMessageToChat, 
  deleteChat, 
  clearAllChats, 
  logActivity 
} from './storage.js';
import { renderMarkdown, showToast } from './ui.js';
import { exportToPdf } from './export.js';

let activeChatId = null;

/**
 * Initializes Chat view listeners and loads chats list
 */
export function initChat() {
  setupChatListeners();
  renderChatHistoryList();
  
  // Select first chat or create one
  const chats = getChats();
  if (chats.length > 0) {
    selectChat(chats[0].id);
  } else {
    createNewChatSession();
  }
}

/**
 * Renders the chats sidebar listing
 */
function renderChatHistoryList() {
  const listContainer = document.getElementById('chat-history-list');
  if (!listContainer) return;
  listContainer.innerHTML = '';

  const chats = getChats();
  
  if (chats.length === 0) {
    listContainer.innerHTML = '<div style="color: var(--text-muted); font-size: 0.85rem; text-align: center; margin-top: 20px;">No chats yet</div>';
    return;
  }

  chats.forEach(chat => {
    const item = document.createElement('div');
    item.className = `history-item ${chat.id === activeChatId ? 'active' : ''}`;
    item.setAttribute('data-id', chat.id);
    
    // Format timestamp
    const date = new Date(chat.createdAt);
    const dateStr = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

    item.innerHTML = `
      <i class="far fa-comment-alt" style="font-size: 0.9rem; color: var(--accent);"></i>
      <span class="history-item-title">${chat.title}</span>
      <span class="history-item-delete" title="Delete Chat"><i class="fas fa-trash-alt"></i></span>
    `;

    // Click handler to select chat
    item.addEventListener('click', (e) => {
      // Don't select if they clicked delete
      if (e.target.closest('.history-item-delete')) {
        e.stopPropagation();
        const confirmDelete = confirm('Are you sure you want to delete this conversation?');
        if (confirmDelete) {
          deleteChat(chat.id);
          renderChatHistoryList();
          // If we deleted the active chat, select another
          if (activeChatId === chat.id) {
            const currentChats = getChats();
            if (currentChats.length > 0) {
              selectChat(currentChats[0].id);
            } else {
              createNewChatSession();
            }
          }
        }
        return;
      }
      selectChat(chat.id);
    });

    listContainer.appendChild(item);
  });
}

/**
 * Creates a brand new chat session
 */
function createNewChatSession() {
  const newChat = createChat('New Conversation');
  activeChatId = newChat.id;
  renderChatHistoryList();
  selectChat(newChat.id);
}

/**
 * Selects and renders an existing chat
 * @param {string} chatId 
 */
function selectChat(chatId) {
  activeChatId = chatId;
  
  // Highlight in sidebar list
  document.querySelectorAll('.history-item').forEach(item => {
    if (item.getAttribute('data-id') === chatId) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });

  const chat = getChatById(chatId);
  const container = document.getElementById('chat-messages-container');
  if (!container) return;
  
  container.innerHTML = '';

  // Header or action buttons inside chat wrapper for PDF export
  const exportHeader = document.createElement('div');
  exportHeader.style.cssText = `
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-bottom: 12px;
    padding-bottom: 8px;
    border-bottom: 1px solid var(--border-glass);
  `;
  exportHeader.innerHTML = `
    <button class="btn btn-secondary" id="btn-export-chat-pdf" style="font-size: 0.75rem; padding: 4px 10px;"><i class="fas fa-file-pdf"></i> Export PDF</button>
    <button class="btn btn-secondary" id="btn-export-chat-txt" style="font-size: 0.75rem; padding: 4px 10px;"><i class="fas fa-file-alt"></i> Export Text</button>
  `;
  container.appendChild(exportHeader);

  // Hook export buttons
  exportHeader.querySelector('#btn-export-chat-pdf').addEventListener('click', exportChatAsPdf);
  exportHeader.querySelector('#btn-export-chat-txt').addEventListener('click', exportChatAsText);

  if (!chat || chat.messages.length === 0) {
    // Show welcoming default message
    const welcomeBubble = document.createElement('div');
    welcomeBubble.className = 'message-bubble model';
    welcomeBubble.innerHTML = `
      <div class="msg-avatar"><i class="fas fa-robot"></i></div>
      <div class="msg-content-wrapper">
        <div class="msg-body">
          Hello! I am EduMind AI, your expert AI tutor. What concept can I help you understand today?
        </div>
      </div>
    `;
    container.appendChild(welcomeBubble);
    return;
  }

  // Render messages
  chat.messages.forEach(msg => {
    renderMessage(msg);
  });
  
  scrollToBottom();
}

/**
 * Appends a message object to the UI
 * @param {object} msg - { id, role, content, timestamp }
 */
function renderMessage(msg) {
  const container = document.getElementById('chat-messages-container');
  if (!container) return;

  const bubble = document.createElement('div');
  bubble.className = `message-bubble ${msg.role}`;
  bubble.setAttribute('data-msg-id', msg.id);

  const avatarIcon = msg.role === 'user' ? 'fa-user' : 'fa-robot';
  const htmlContent = msg.role === 'model' ? renderMarkdown(msg.content) : escapeHtml(msg.content).replace(/\n/g, '<br>');

  const time = new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  bubble.innerHTML = `
    <div class="msg-avatar"><i class="fas ${avatarIcon}"></i></div>
    <div class="msg-content-wrapper">
      <div class="msg-body">${htmlContent}</div>
      <div class="msg-meta">
        <span>${time}</span>
        <div class="msg-actions">
          <button class="msg-action-btn copy-msg" title="Copy text"><i class="far fa-copy"></i></button>
          <button class="msg-action-btn delete-msg" title="Delete message"><i class="fas fa-trash-alt"></i></button>
          ${msg.role === 'model' ? '<button class="msg-action-btn regenerate-msg" title="Regenerate"><i class="fas fa-redo"></i></button>' : ''}
        </div>
      </div>
    </div>
  `;

  // Message Actions Event Listeners
  bubble.querySelector('.copy-msg').addEventListener('click', () => {
    navigator.clipboard.writeText(msg.content).then(() => {
      showToast('Message copied to clipboard!', 'success');
    });
  });

  bubble.querySelector('.delete-msg').addEventListener('click', () => {
    const chat = getChatById(activeChatId);
    if (chat) {
      chat.messages = chat.messages.filter(m => m.id !== msg.id);
      // Save
      const chats = getChats();
      const idx = chats.findIndex(c => c.id === activeChatId);
      if (idx !== -1) {
        chats[idx] = chat;
        localStorage.setItem('edumind_chats', JSON.stringify(chats));
      }
      selectChat(activeChatId);
    }
  });

  if (msg.role === 'model') {
    bubble.querySelector('.regenerate-msg').addEventListener('click', () => {
      regenerateMessage(msg.id);
    });
  }

  container.appendChild(bubble);
}

/**
 * Escape raw HTML tags for safe user text rendering
 */
function escapeHtml(text) {
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return text.replace(/[&<>"']/g, function(m) { return map[m]; });
}

/**
 * Triggers loading typing animation
 */
function toggleTypingIndicator(show) {
  const container = document.getElementById('chat-messages-container');
  if (!container) return;

  const existing = document.getElementById('chat-typing-indicator-bubble');
  if (existing) existing.remove();

  if (show) {
    const bubble = document.createElement('div');
    bubble.className = 'message-bubble model';
    bubble.id = 'chat-typing-indicator-bubble';
    bubble.innerHTML = `
      <div class="msg-avatar"><i class="fas fa-robot"></i></div>
      <div class="msg-content-wrapper">
        <div class="typing-indicator">
          <div class="typing-dot"></div>
          <div class="typing-dot"></div>
          <div class="typing-dot"></div>
        </div>
      </div>
    `;
    container.appendChild(bubble);
    scrollToBottom();
  }
}

/**
 * Handles sending a message to Gemini and loading output
 */
async function sendMessage() {
  const textarea = document.getElementById('chat-input-textarea');
  if (!textarea) return;

  const text = textarea.value.trim();
  if (!text) return;

  // 1. Clear input field
  textarea.value = '';
  
  // 2. Add message to local storage
  addMessageToChat(activeChatId, 'user', text);
  
  // 3. Render chats & sidebar list
  renderChatHistoryList();
  selectChat(activeChatId);

  // 4. Show typing loader
  toggleTypingIndicator(true);

  try {
    // 5. Gather conversation history for context
    const chat = getChatById(activeChatId);
    const contextMessages = chat.messages.map(m => ({
      role: m.role,
      content: m.content
    }));

    // 6. Invoke Gemini API
    const responseText = await generateChat(contextMessages);
    
    // 7. Save model response
    addMessageToChat(activeChatId, 'model', responseText);
    
    // 8. Re-render
    toggleTypingIndicator(false);
    selectChat(activeChatId);
    
    logActivity('chat_query', `Prompted AI Chat: "${text.substring(0, 30)}..."`);
  } catch (error) {
    toggleTypingIndicator(false);
    console.error('Chat error:', error);
    
    let errorMsg = 'Oops! Failed to connect to Gemini API. Please check your network and API key settings.';
    if (error.message === 'API_KEY_MISSING') {
      errorMsg = 'API Key is missing. Please configure it in Settings or click the status icon in the header.';
    }
    
    addMessageToChat(activeChatId, 'model', `**Error:** ${errorMsg}`);
    selectChat(activeChatId);
  }
}

/**
 * Regenerates the model message starting from the prompt immediately before it
 */
async function regenerateMessage(modelMsgId) {
  const chat = getChatById(activeChatId);
  if (!chat) return;

  const msgIndex = chat.messages.findIndex(m => m.id === modelMsgId);
  if (msgIndex === -1) return;

  // We need to cut off the conversation history from this point
  // and prompt Gemini with history leading up to the message before this one
  const conversationHistory = chat.messages.slice(0, msgIndex);
  
  // Filter out the model response and any subsequent messages
  chat.messages = conversationHistory;

  const chats = getChats();
  const idx = chats.findIndex(c => c.id === activeChatId);
  if (idx !== -1) {
    chats[idx] = chat;
    localStorage.setItem('edumind_chats', JSON.stringify(chats));
  }

  // Update UI and trigger standard send sequence using history
  selectChat(activeChatId);
  toggleTypingIndicator(true);

  try {
    const contextMessages = chat.messages.map(m => ({
      role: m.role,
      content: m.content
    }));

    const responseText = await generateChat(contextMessages);
    addMessageToChat(activeChatId, 'model', responseText);
    
    toggleTypingIndicator(false);
    selectChat(activeChatId);
  } catch (error) {
    toggleTypingIndicator(false);
    addMessageToChat(activeChatId, 'model', `**Error:** Failed to regenerate message. ${error.message}`);
    selectChat(activeChatId);
  }
}

/**
 * Scrolls the chat messages container to the bottom
 */
function scrollToBottom() {
  const container = document.getElementById('chat-messages-container');
  if (container) {
    container.scrollTop = container.scrollHeight;
  }
}

/**
 * Setup Event Listeners for buttons and suggestion tags
 */
function setupChatListeners() {
  const sendBtn = document.getElementById('btn-chat-send');
  const textarea = document.getElementById('chat-input-textarea');
  const newChatBtn = document.getElementById('btn-new-chat');
  const clearChatsBtn = document.getElementById('btn-clear-chats');
  
  if (sendBtn) {
    sendBtn.replaceWith(sendBtn.cloneNode(true));
    document.getElementById('btn-chat-send').addEventListener('click', sendMessage);
  }

  if (textarea) {
    textarea.replaceWith(textarea.cloneNode(true));
    const newTextarea = document.getElementById('chat-input-textarea');
    newTextarea.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });
  }

  if (newChatBtn) {
    newChatBtn.replaceWith(newChatBtn.cloneNode(true));
    document.getElementById('btn-new-chat').addEventListener('click', createNewChatSession);
  }

  if (clearChatsBtn) {
    clearChatsBtn.replaceWith(clearChatsBtn.cloneNode(true));
    document.getElementById('btn-clear-chats').addEventListener('click', () => {
      if (confirm('Clear all conversation histories? This cannot be undone.')) {
        clearAllChats();
        createNewChatSession();
      }
    });
  }

  // Hook prompt tags
  const tags = document.querySelectorAll('#chat-suggestions .prompt-tag');
  tags.forEach(tag => {
    tag.replaceWith(tag.cloneNode(true));
  });
  
  document.querySelectorAll('#chat-suggestions .prompt-tag').forEach(tag => {
    tag.addEventListener('click', () => {
      const prompt = tag.getAttribute('data-prompt');
      const textarea = document.getElementById('chat-input-textarea');
      if (textarea && prompt) {
        textarea.value = prompt;
        textarea.focus();
      }
    });
  });
}

/**
 * Exports current conversation as formatted text
 */
function exportChatAsText() {
  const chat = getChatById(activeChatId);
  if (!chat || chat.messages.length === 0) {
    showToast('Nothing to export!', 'warning');
    return;
  }

  let textContent = `EduMind AI Chat Session: ${chat.title}\nExported: ${new Date().toLocaleString()}\n=========================================\n\n`;
  chat.messages.forEach(m => {
    const roleName = m.role === 'user' ? 'Student' : 'EduMind Tutor';
    textContent += `[${roleName}] (${new Date(m.timestamp).toLocaleTimeString()}):\n${m.content}\n\n-----------------------------------------\n\n`;
  });

  const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${chat.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_export.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  showToast('Chat exported as text file!', 'success');
}

/**
 * Exports current conversation to PDF
 */
function exportChatAsPdf() {
  const chat = getChatById(activeChatId);
  if (!chat || chat.messages.length === 0) {
    showToast('Nothing to export!', 'warning');
    return;
  }

  let mdContent = '';
  chat.messages.forEach(m => {
    const roleName = m.role === 'user' ? 'Student' : 'EduMind AI Tutor';
    mdContent += `### ${roleName}\n${m.content}\n\n`;
  });

  exportToPdf(chat.title, mdContent);
}
