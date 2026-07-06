/**
 * planner.js
 * Handles Pomodoro timer clocks, SVG progress circle updates, 
 * audio alert trigger, and daily goals check-off tracker.
 */

import { 
  getPlanner, 
  addPlannerGoal, 
  togglePlannerGoal, 
  deletePlannerGoal, 
  logPomodoroSession 
} from './storage.js';
import { showToast } from './ui.js';
import { renderDashboard } from './dashboard.js';

// Timer State
let timerSecondsLeft = 25 * 60;
let timerTotalSeconds = 25 * 60;
let timerInterval = null;
let timerMode = 'Focus Session'; // 'Focus Session' | 'Short Break' | 'Long Break'

// Audio focus alarm beep
const alarmAudio = new Audio('data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAA=='); // Mock brief clean beep
alarmAudio.volume = 0.5;

/**
 * Initializes the Planner View
 */
export function initPlanner() {
  setupPlannerListeners();
  renderGoalsList();
  updateTimerDisplay();
  
  // Make Pomodoro setter global for inline HTML bindings
  window.setPomodoroSession = setPomodoroSession;
}

/**
 * Renders the goal list items from LocalStorage
 */
function renderGoalsList() {
  const container = document.getElementById('planner-goals-list');
  if (!container) return;
  container.innerHTML = '';

  const planner = getPlanner();
  const goals = planner.goals || [];

  if (goals.length === 0) {
    container.innerHTML = '<li style="color: var(--text-muted); font-size: 0.85rem; text-align: center; margin-top: 20px;">No goals logged for today.</li>';
    return;
  }

  goals.forEach(goal => {
    const li = document.createElement('li');
    li.style.cssText = `
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px;
      background: rgba(255,255,255,0.02);
      border: 1px solid var(--border-glass);
      border-radius: 10px;
      transition: opacity 0.2s;
      opacity: ${goal.completed ? 0.6 : 1};
    `;

    li.innerHTML = `
      <div style="display: flex; align-items: center; gap: 10px; flex: 1;">
        <input type="checkbox" ${goal.completed ? 'checked' : ''} style="cursor: pointer; width: 16px; height: 16px; accent-color: var(--accent);">
        <span style="font-size: 0.9rem; text-decoration: ${goal.completed ? 'line-through' : 'none'};">${escapeHtml(goal.text)}</span>
      </div>
      <button class="goal-delete-btn" style="background: none; border: none; color: var(--text-muted); cursor: pointer;"><i class="fas fa-trash-alt"></i></button>
    `;

    // Toggle completed listener
    li.querySelector('input[type="checkbox"]').addEventListener('change', () => {
      togglePlannerGoal(goal.id);
      renderGoalsList();
      renderDashboard(); // Update counts
    });

    // Delete listener
    li.querySelector('.goal-delete-btn').addEventListener('click', () => {
      deletePlannerGoal(goal.id);
      renderGoalsList();
      renderDashboard();
    });

    container.appendChild(li);
  });
}

/**
 * Adds a new daily goal
 */
function addNewGoal() {
  const input = document.getElementById('planner-goal-input');
  const text = input.value.trim();
  if (!text) return;

  addPlannerGoal(text);
  input.value = '';
  renderGoalsList();
  renderDashboard();
  showToast('Goal added!', 'success');
}

// ----------------------------------------------------
// POMODORO TIMER ENGINE
// ----------------------------------------------------

/**
 * Configure Pomodoro Session properties
 * @param {number} minutes 
 * @param {string} mode 
 */
export function setPomodoroSession(minutes, mode) {
  clearInterval(timerInterval);
  timerInterval = null;
  
  timerMode = mode;
  timerTotalSeconds = minutes * 60;
  timerSecondsLeft = timerTotalSeconds;

  document.getElementById('pom-timer-status').textContent = mode;
  
  // UI buttons toggle
  document.getElementById('btn-pom-start').disabled = false;
  document.getElementById('btn-pom-pause').disabled = true;

  updateTimerDisplay();
  showToast(`Timer set to ${minutes}m (${mode})`, 'info');
}

/**
 * Starts countdown intervals
 */
function startTimer() {
  if (timerInterval) return;

  document.getElementById('btn-pom-start').disabled = true;
  document.getElementById('btn-pom-pause').disabled = false;

  timerInterval = setInterval(() => {
    if (timerSecondsLeft > 0) {
      timerSecondsLeft--;
      updateTimerDisplay();
    } else {
      handleTimerComplete();
    }
  }, 1000);
}

/**
 * Pauses active intervals
 */
function pauseTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
  
  document.getElementById('btn-pom-start').disabled = false;
  document.getElementById('btn-pom-pause').disabled = true;
}

/**
 * Resets timers to baseline initial state
 */
function resetTimer() {
  pauseTimer();
  timerSecondsLeft = timerTotalSeconds;
  updateTimerDisplay();
}

/**
 * Updates text clock and updates SVG progress ring
 */
function updateTimerDisplay() {
  const mins = String(Math.floor(timerSecondsLeft / 60)).padStart(2, '0');
  const secs = String(timerSecondsLeft % 60).padStart(2, '0');
  
  document.getElementById('pom-timer-display').textContent = `${mins}:${secs}`;

  // Update SVG Progress circle (r = 110, circumference = 691)
  const circle = document.getElementById('pom-progress-circle');
  if (circle) {
    const fraction = timerSecondsLeft / timerTotalSeconds;
    const offset = 691 * fraction;
    circle.style.strokeDashoffset = offset;
  }
}

/**
 * Triggered when Pomodoro countdown finishes
 */
function handleTimerComplete() {
  pauseTimer();
  
  // Sound alarm
  try {
    alarmAudio.play();
  } catch (e) {
    console.warn('Audio play blocked:', e);
  }

  showToast(`Timer Completed: "${timerMode}"!`, 'success');

  // If focus session finished, log it in stats
  if (timerMode === 'Focus Session') {
    const focusMins = Math.round(timerTotalSeconds / 60);
    logPomodoroSession(focusMins);
    renderDashboard(); // refresh stats
  }

  // Switch modes automatically
  if (timerMode === 'Focus Session') {
    setPomodoroSession(5, 'Short Break');
  } else {
    setPomodoroSession(25, 'Focus Session');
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
 * Setup Click bindings
 */
function setupPlannerListeners() {
  const addGoalBtn = document.getElementById('btn-planner-goal-add');
  const goalInput = document.getElementById('planner-goal-input');

  const startBtn = document.getElementById('btn-pom-start');
  const pauseBtn = document.getElementById('btn-pom-pause');
  const resetBtn = document.getElementById('btn-pom-reset');

  if (addGoalBtn) {
    addGoalBtn.replaceWith(addGoalBtn.cloneNode(true));
    document.getElementById('btn-planner-goal-add').addEventListener('click', addNewGoal);
  }

  if (goalInput) {
    goalInput.replaceWith(goalInput.cloneNode(true));
    const newInput = document.getElementById('planner-goal-input');
    newInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') addNewGoal();
    });
  }

  if (startBtn) {
    startBtn.replaceWith(startBtn.cloneNode(true));
    document.getElementById('btn-pom-start').addEventListener('click', startTimer);
  }

  if (pauseBtn) {
    pauseBtn.replaceWith(pauseBtn.cloneNode(true));
    document.getElementById('btn-pom-pause').addEventListener('click', pauseTimer);
  }

  if (resetBtn) {
    resetBtn.replaceWith(resetBtn.cloneNode(true));
    document.getElementById('btn-pom-reset').addEventListener('click', resetTimer);
  }
}
