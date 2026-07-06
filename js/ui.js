/**
 * ui.js
 * Common UI utilities: Toasts, Modals, Loaders, Markdown Rendering, and Copy Helpers.
 */

// Toast container setup
let toastContainer = null;
function getToastContainer() {
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.id = 'toast-container';
    toastContainer.style.cssText = `
      position: fixed;
      bottom: 24px;
      right: 24px;
      z-index: 9999;
      display: flex;
      flex-direction: column;
      gap: 10px;
      pointer-events: none;
    `;
    document.body.appendChild(toastContainer);
  }
  return toastContainer;
}

/**
 * Shows a custom visual toast notification
 * @param {string} message 
 * @param {'success'|'error'|'info'|'warning'} type 
 * @param {number} duration 
 */
export function showToast(message, type = 'info', duration = 3000) {
  const container = getToastContainer();
  const toast = document.createElement('div');
  toast.className = `toast toast-${type} animate-slide-in`;

  // Custom styles for premium glassmorphism toasts
  let bg = 'rgba(30, 41, 59, 0.8)';
  let borderColor = 'rgba(255, 255, 255, 0.1)';
  let icon = 'info-circle';
  let color = '#38bdf8'; // light blue

  if (type === 'success') {
    bg = 'rgba(16, 185, 129, 0.2)';
    borderColor = 'rgba(16, 185, 129, 0.3)';
    icon = 'check-circle';
    color = '#34d399';
  } else if (type === 'error') {
    bg = 'rgba(239, 68, 68, 0.2)';
    borderColor = 'rgba(239, 68, 68, 0.3)';
    icon = 'exclamation-circle';
    color = '#f87171';
  } else if (type === 'warning') {
    bg = 'rgba(245, 158, 11, 0.2)';
    borderColor = 'rgba(245, 158, 11, 0.3)';
    icon = 'exclamation-triangle';
    color = '#fbbf24';
  }

  toast.style.cssText = `
    min-width: 250px;
    max-width: 380px;
    background: ${bg};
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    border: 1px solid ${borderColor};
    color: #f1f5f9;
    padding: 14px 18px;
    border-radius: 12px;
    box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.3);
    pointer-events: auto;
    display: flex;
    align-items: center;
    gap: 12px;
    font-family: inherit;
    font-size: 0.9rem;
    transition: all 0.3s ease;
  `;

  toast.innerHTML = `
    <i class="fas fa-${icon}" style="color: ${color}; font-size: 1.1rem;"></i>
    <div style="flex: 1; line-height: 1.4;">${message}</div>
    <button style="background: none; border: none; color: rgba(255,255,255,0.4); cursor: pointer; padding: 0 4px;" onclick="this.parentElement.remove()">
      <i class="fas fa-times"></i>
    </button>
  `;

  container.appendChild(toast);

  // Auto remove
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px) scale(0.9)';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

/**
 * Creates/Toggles a full-screen loading spinner
 * @param {boolean} show 
 * @param {string} text 
 */
export function toggleLoader(show, text = 'Processing...') {
  let loader = document.getElementById('global-loader');
  if (!show) {
    if (loader) {
      loader.style.opacity = '0';
      setTimeout(() => loader.remove(), 300);
    }
    return;
  }

  if (!loader) {
    loader = document.createElement('div');
    loader.id = 'global-loader';
    loader.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      background: rgba(15, 23, 42, 0.7);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      z-index: 10000;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 16px;
      color: white;
      font-family: inherit;
      transition: opacity 0.3s ease;
      opacity: 0;
    `;
    loader.innerHTML = `
      <div class="spinner" style="
        width: 50px;
        height: 50px;
        border: 4px solid rgba(255, 255, 255, 0.1);
        border-top-color: #a855f7;
        border-radius: 50%;
        animation: spin 1s linear infinite;
      "></div>
      <div id="loader-text" style="font-weight: 500; font-size: 1rem; text-shadow: 0 2px 4px rgba(0,0,0,0.5);">${text}</div>
      <style>
        @keyframes spin { to { transform: rotate(360deg); } }
      </style>
    `;
    document.body.appendChild(loader);
    // Trigger transition
    setTimeout(() => loader.style.opacity = '1', 50);
  } else {
    document.getElementById('loader-text').innerText = text;
  }
}

/**
 * Renders Markdown and applies syntax highlighting + code copy buttons
 * @param {string} text 
 * @returns {string} HTML Content
 */
export function renderMarkdown(text) {
  if (!text) return '';

  // Render markdown with Marked
  let rawHtml = '';
  if (window.marked && typeof window.marked.parse === 'function') {
    rawHtml = window.marked.parse(text);
  } else {
    // Fallback if marked didn't load
    rawHtml = text.replace(/\n/g, '<br>');
  }

  // Create temporary element to post-process
  const tempDiv = document.createElement('div');
  tempDiv.innerHTML = rawHtml;

  // Enhance all code blocks
  const codeBlocks = tempDiv.querySelectorAll('pre code');
  codeBlocks.forEach((codeEl) => {
    // Syntax Highlight with Highlight.js
    if (window.hljs && typeof window.hljs.highlightElement === 'function') {
      window.hljs.highlightElement(codeEl);
    }

    // Wrap pre block for copy button overlay
    const preEl = codeEl.parentElement;
    if (preEl && !preEl.classList.contains('hljs-wrapped')) {
      preEl.classList.add('hljs-wrapped');
      preEl.style.position = 'relative';

      const copyBtn = document.createElement('button');
      copyBtn.className = 'copy-code-btn';
      copyBtn.innerHTML = '<i class="far fa-copy"></i>';
      copyBtn.style.cssText = `
        position: absolute;
        top: 8px;
        right: 8px;
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.15);
        color: rgba(255,255,255,0.7);
        padding: 5px 8px;
        border-radius: 6px;
        cursor: pointer;
        font-size: 0.8rem;
        transition: all 0.2s ease;
        z-index: 10;
      `;
      copyBtn.title = 'Copy code';

      copyBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(codeEl.textContent).then(() => {
          copyBtn.innerHTML = '<i class="fas fa-check" style="color: #34d399"></i>';
          setTimeout(() => {
            copyBtn.innerHTML = '<i class="far fa-copy"></i>';
          }, 2000);
        }).catch(err => {
          showToast('Failed to copy code', 'error');
        });
      });

      preEl.appendChild(copyBtn);
    }
  });

  return tempDiv.innerHTML;
}

/**
 * Text copy to clipboard utility
 * @param {string} text 
 * @param {string} successMessage 
 */
export function copyToClipboard(text, successMessage = 'Copied to clipboard!') {
  navigator.clipboard.writeText(text).then(() => {
    showToast(successMessage, 'success');
  }).catch(() => {
    showToast('Failed to copy text', 'error');
  });
}
