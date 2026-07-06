/**
 * interview.js
 * Interactive Mock Interview Practice Simulator. Handles roleplay context, Q&A message loops,
 * and scorecard evaluation with Gemini.
 */

import { generateChat } from './gemini.js';
import { saveQuizScore, logActivity } from './storage.js';
import { renderMarkdown, showToast } from './ui.js';
import { renderDashboard } from './dashboard.js';

let interviewRole = '';
let interviewHistory = []; // Conversation history block
let isInterviewActive = false;

/**
 * Initializes the Interview View
 */
export function initInterview() {
  setupInterviewListeners();
  resetInterviewState();
}

/**
 * Resets interview UI elements
 */
function resetInterviewState() {
  isInterviewActive = false;
  interviewRole = '';
  interviewHistory = [];

  const roleInput = document.getElementById('interview-role');
  const startBtn = document.getElementById('btn-interview-start');
  const evalBox = document.getElementById('interview-eval-box');
  const chatInput = document.getElementById('interview-input-field');
  const sendBtn = document.getElementById('btn-interview-send');
  
  if (roleInput) {
    roleInput.disabled = false;
    roleInput.value = '';
  }
  if (startBtn) startBtn.disabled = false;
  
  if (evalBox) evalBox.style.display = 'none';
  if (chatInput) {
    chatInput.disabled = true;
    chatInput.placeholder = "Setup role on the left to start...";
    chatInput.value = '';
  }
  if (sendBtn) sendBtn.disabled = true;

  // Clear messages container
  const container = document.getElementById('interview-messages-container');
  if (container) {
    container.innerHTML = `
      <div class="message-bubble model">
        <div class="msg-avatar"><i class="fas fa-user-tie"></i></div>
        <div class="msg-content-wrapper">
          <div class="msg-body">
            Enter the position you are interviewing for on the left. The AI Interviewer will conduct a roleplay, asking behavioral and technical questions, and evaluate your responses!
          </div>
        </div>
      </div>
    `;
  }
}

/**
 * Starts the mock interview conversation
 */
async function startInterview() {
  const roleEl = document.getElementById('interview-role');
  interviewRole = roleEl.value.trim();

  if (!interviewRole) {
    showToast('Please enter a target job role.', 'warning');
    return;
  }

  isInterviewActive = true;
  roleEl.disabled = true;
  document.getElementById('btn-interview-start').disabled = true;
  document.getElementById('interview-eval-box').style.display = 'block';

  const chatInput = document.getElementById('interview-input-field');
  chatInput.disabled = false;
  chatInput.placeholder = "Type your response...";
  chatInput.focus();
  document.getElementById('btn-interview-send').disabled = false;

  // Clear messages area
  const container = document.getElementById('interview-messages-container');
  container.innerHTML = '';

  toggleLoadingBubble(true);

  // System instructions for the interviewer
  const systemInstruction = `You are a professional mock interviewer for the role: ${interviewRole}.
  Conduct a realistic, challenging job interview.
  Ask conceptual, technical, and behavioral questions one by one.
  Wait for the student to answer before asking the next question.
  Keep your responses concise and maintain the role.
  Do not write out the whole interview or give grades during the conversation.
  Begin by welcoming the candidate and asking the first question.`;

  try {
    // Initial call to wake up Gemini
    interviewHistory.push({ role: 'user', content: `Hello, let's start the interview. Please welcome me for the role of ${interviewRole} and ask the first question.` });
    
    const response = await generateChat(interviewHistory, systemInstruction);
    
    // Remove the initial "wake up" user prompt from saved history so it starts clean
    interviewHistory = [{ role: 'model', content: response }];

    toggleLoadingBubble(false);

    // Render interviewer greeting
    renderInterviewerMessage(response);
    
    showToast('Interview started!', 'success');
    logActivity('interview_started', `Started mock interview practice for "${interviewRole}"`);
  } catch (error) {
    toggleLoadingBubble(false);
    showToast('Failed to start interview: ' + error.message, 'error');
    resetInterviewState();
  }
}

/**
 * Sends student response to Gemini and fetches the next question
 */
async function sendCandidateResponse() {
  if (!isInterviewActive) return;

  const inputEl = document.getElementById('interview-input-field');
  const text = inputEl.value.trim();
  if (!text) return;

  inputEl.value = '';

  const container = document.getElementById('interview-messages-container');

  // 1. Render student message bubble
  const userBubble = document.createElement('div');
  userBubble.className = 'message-bubble user';
  userBubble.innerHTML = `
    <div class="msg-avatar"><i class="fas fa-user"></i></div>
    <div class="msg-content-wrapper">
      <div class="msg-body">${escapeHtml(text)}</div>
    </div>
  `;
  container.appendChild(userBubble);
  container.scrollTop = container.scrollHeight;

  // 2. Add loading animation
  toggleLoadingBubble(true);

  // 3. Update history
  interviewHistory.push({ role: 'user', content: text });

  const systemInstruction = `You are a professional mock interviewer for the role: ${interviewRole}.
  Wait for the student to answer before asking the next question. Ask only one question at a time.`;

  try {
    // 4. Call Gemini
    const response = await generateChat(interviewHistory, systemInstruction);
    
    interviewHistory.push({ role: 'model', content: response });

    toggleLoadingBubble(false);

    // 5. Render next question
    renderInterviewerMessage(response);
  } catch (error) {
    toggleLoadingBubble(false);
    showToast('Connection error: ' + error.message, 'error');
  }
}

/**
 * Appends interviewer message to the bubble feed
 * @param {string} text 
 */
function renderInterviewerMessage(text) {
  const container = document.getElementById('interview-messages-container');
  if (!container) return;

  const bubble = document.createElement('div');
  bubble.className = 'message-bubble model';
  bubble.innerHTML = `
    <div class="msg-avatar"><i class="fas fa-user-tie"></i></div>
    <div class="msg-content-wrapper">
      <div class="msg-body">${renderMarkdown(text)}</div>
      <div class="msg-meta">
        <span>${new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}</span>
      </div>
    </div>
  `;
  container.appendChild(bubble);
  container.scrollTop = container.scrollHeight;
}

/**
 * Evaluates the interview transcript and shows the score card
 */
async function evaluateInterview() {
  if (!isInterviewActive) return;

  toggleLoadingBubble(true);

  const evaluationPrompt = `The mock interview is now complete. Please analyze our dialogue history and provide a detailed evaluation card.
  
  You must output:
  1. Overall rating score (strictly out of 10, e.g. "8/10").
  2. Candidate Strengths.
  3. Areas of Improvement.
  4. Suggested optimal answers for the questions asked during our session.
  
  Format the output cleanly in markdown.`;

  try {
    const response = await generateChat([...interviewHistory, { role: 'user', content: evaluationPrompt }]);
    toggleLoadingBubble(false);

    // Extract numerical score from response (e.g. "8/10" -> score = 8)
    let scoreVal = 7; // Default fallback score
    const scoreMatch = response.match(/(\d+)\s*\/\s*10/);
    if (scoreMatch) {
      scoreVal = parseInt(scoreMatch[1]);
    }

    // Append evaluation card to chat area
    const container = document.getElementById('interview-messages-container');
    const evalBubble = document.createElement('div');
    evalBubble.className = 'message-bubble model';
    evalBubble.innerHTML = `
      <div class="msg-avatar"><i class="fas fa-award"></i></div>
      <div class="msg-content-wrapper">
        <div class="msg-body" style="background: rgba(168, 85, 247, 0.08); border-color: rgba(168, 85, 247, 0.3);">
          <h2>Interview Scorecard</h2>
          <hr style="margin: 10px 0; border: 0; border-top: 1px solid var(--border-glass)">
          ${renderMarkdown(response)}
        </div>
      </div>
    `;
    container.appendChild(evalBubble);
    container.scrollTop = container.scrollHeight;

    // Save score to storage
    saveQuizScore(`${interviewRole} Interview`, scoreVal, 10, 'Medium', 'Interview');
    
    // Sync dashboard
    renderDashboard();

    showToast('Evaluation complete. Scorecard saved!', 'success');
    logActivity('interview_finished', `Finished mock interview for "${interviewRole}" (Score: ${scoreVal}/10)`);

    // Deactivate states
    isInterviewActive = false;
    document.getElementById('interview-eval-box').style.display = 'none';
    document.getElementById('interview-input-field').disabled = true;
    document.getElementById('interview-input-field').placeholder = "Interview concluded.";
    document.getElementById('btn-interview-send').disabled = true;
    document.getElementById('btn-interview-start').disabled = false;
    document.getElementById('interview-role').disabled = false;
  } catch (error) {
    toggleLoadingBubble(false);
    showToast('Failed to evaluate interview: ' + error.message, 'error');
  }
}

/**
 * Toggles loader dots inside mock interviewer panel
 */
function toggleLoadingBubble(show) {
  const container = document.getElementById('interview-messages-container');
  if (!container) return;

  const existing = document.getElementById('interview-typing-loader');
  if (existing) existing.remove();

  if (show) {
    const bubble = document.createElement('div');
    bubble.className = 'message-bubble model';
    bubble.id = 'interview-typing-loader';
    bubble.innerHTML = `
      <div class="msg-avatar"><i class="fas fa-user-tie"></i></div>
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
 * Binds DOM event listeners
 */
function setupInterviewListeners() {
  const startBtn = document.getElementById('btn-interview-start');
  const sendBtn = document.getElementById('btn-interview-send');
  const stopBtn = document.getElementById('btn-interview-stop');
  const chatInput = document.getElementById('interview-input-field');

  if (startBtn) {
    startBtn.replaceWith(startBtn.cloneNode(true));
    document.getElementById('btn-interview-start').addEventListener('click', startInterview);
  }

  if (sendBtn) {
    sendBtn.replaceWith(sendBtn.cloneNode(true));
    document.getElementById('btn-interview-send').addEventListener('click', sendCandidateResponse);
  }

  if (chatInput) {
    chatInput.replaceWith(chatInput.cloneNode(true));
    const newInput = document.getElementById('interview-input-field');
    newInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') sendCandidateResponse();
    });
  }

  if (stopBtn) {
    stopBtn.replaceWith(stopBtn.cloneNode(true));
    document.getElementById('btn-interview-stop').addEventListener('click', () => {
      const conf = confirm('Conclude interview and run performance evaluation?');
      if (conf) evaluateInterview();
    });
  }
}
