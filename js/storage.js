/**
 * storage.js
 * Handles LocalStorage data persistence for all modules in EduMind AI.
 */

// Local Storage Keys
const KEYS = {
  SETTINGS: 'edumind_settings',
  CHATS: 'edumind_chats',
  NOTES: 'edumind_notes',
  FLASHCARDS: 'edumind_flashcards',
  QUIZ_SCORES: 'edumind_quiz_scores',
  PLANNER: 'edumind_planner',
  HISTORY: 'edumind_history'
};

// Initial Default Settings
const DEFAULT_SETTINGS = {
  theme: 'dark',
  accent: '#a855f7', // Violet
  fontSize: 'medium', // small, medium, large
  sidebarCollapsed: false
};

// Initial Default Planner
const DEFAULT_PLANNER = {
  goals: [], // { id, text, completed, date }
  schedule: [], // { id, day, time, subject, duration }
  pomodoroHistory: [] // { date, durationMinutes }
};

/**
 * Initialize all storage containers if they don't exist
 */
export function initStorage() {
  if (!localStorage.getItem(KEYS.SETTINGS)) {
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(DEFAULT_SETTINGS));
  }
  if (!localStorage.getItem(KEYS.CHATS)) {
    localStorage.setItem(KEYS.CHATS, JSON.stringify([]));
  }
  if (!localStorage.getItem(KEYS.NOTES)) {
    localStorage.setItem(KEYS.NOTES, JSON.stringify([]));
  }
  if (!localStorage.getItem(KEYS.FLASHCARDS)) {
    localStorage.setItem(KEYS.FLASHCARDS, JSON.stringify([]));
  }
  if (!localStorage.getItem(KEYS.QUIZ_SCORES)) {
    localStorage.setItem(KEYS.QUIZ_SCORES, JSON.stringify([]));
  }
  if (!localStorage.getItem(KEYS.PLANNER)) {
    localStorage.setItem(KEYS.PLANNER, JSON.stringify(DEFAULT_PLANNER));
  }
  if (!localStorage.getItem(KEYS.HISTORY)) {
    localStorage.setItem(KEYS.HISTORY, JSON.stringify([]));
  }
}

// ----------------------------------------------------
// SETTINGS
// ----------------------------------------------------
export function getSettings() {
  initStorage();
  try {
    return JSON.parse(localStorage.getItem(KEYS.SETTINGS)) || DEFAULT_SETTINGS;
  } catch (e) {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings) {
  const current = getSettings();
  const updated = { ...current, ...settings };
  localStorage.setItem(KEYS.SETTINGS, JSON.stringify(updated));
  return updated;
}

// ----------------------------------------------------
// CHATS
// ----------------------------------------------------
export function getChats() {
  initStorage();
  try {
    return JSON.parse(localStorage.getItem(KEYS.CHATS)) || [];
  } catch (e) {
    return [];
  }
}

export function saveChats(chats) {
  localStorage.setItem(KEYS.CHATS, JSON.stringify(chats));
}

export function getChatById(id) {
  const chats = getChats();
  return chats.find(c => c.id === id);
}

export function createChat(title = 'New Conversation', systemPrompt = '') {
  const chats = getChats();
  const newChat = {
    id: 'chat_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
    title,
    systemPrompt,
    messages: [],
    createdAt: new Date().toISOString()
  };
  chats.unshift(newChat); // Add to beginning
  saveChats(chats);
  logActivity('chat_created', `Started chat: "${title}"`);
  return newChat;
}

export function addMessageToChat(chatId, role, content) {
  const chats = getChats();
  const chatIndex = chats.findIndex(c => c.id === chatId);
  if (chatIndex === -1) return null;

  const message = {
    id: 'msg_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
    role, // 'user' | 'model'
    content,
    timestamp: new Date().toISOString()
  };

  chats[chatIndex].messages.push(message);
  // Auto update title if it's the first message and it's 'New Conversation'
  if (role === 'user' && chats[chatIndex].messages.length === 1 && chats[chatIndex].title === 'New Conversation') {
    chats[chatIndex].title = content.substring(0, 30) + (content.length > 30 ? '...' : '');
  }

  saveChats(chats);
  return chats[chatIndex];
}

export function deleteChat(chatId) {
  let chats = getChats();
  const deleted = chats.find(c => c.id === chatId);
  chats = chats.filter(c => c.id !== chatId);
  saveChats(chats);
  if (deleted) {
    logActivity('chat_deleted', `Deleted chat: "${deleted.title}"`);
  }
}

export function clearAllChats() {
  saveChats([]);
  logActivity('chat_cleared', 'Cleared all conversations');
}

// ----------------------------------------------------
// NOTES
// ----------------------------------------------------
export function getNotes() {
  initStorage();
  try {
    return JSON.parse(localStorage.getItem(KEYS.NOTES)) || [];
  } catch (e) {
    return [];
  }
}

export function saveNote(title, content, type = 'general') {
  const notes = getNotes();
  const newNote = {
    id: 'note_' + Date.now(),
    title,
    content,
    type, // 'short' | 'detailed' | 'exam' | 'onepage' | 'mindmap' | 'general'
    createdAt: new Date().toISOString()
  };
  notes.unshift(newNote);
  localStorage.setItem(KEYS.NOTES, JSON.stringify(notes));
  logActivity('note_saved', `Saved notes for: "${title}"`);
  return newNote;
}

export function deleteNote(id) {
  let notes = getNotes();
  notes = notes.filter(n => n.id !== id);
  localStorage.setItem(KEYS.NOTES, JSON.stringify(notes));
}

// ----------------------------------------------------
// FLASHCARDS
// ----------------------------------------------------
export function getFlashcards() {
  initStorage();
  try {
    return JSON.parse(localStorage.getItem(KEYS.FLASHCARDS)) || [];
  } catch (e) {
    return [];
  }
}

export function saveFlashcardDeck(title, cards) {
  const decks = getFlashcards();
  const newDeck = {
    id: 'deck_' + Date.now(),
    title,
    cards, // Array of { front, back }
    createdAt: new Date().toISOString()
  };
  decks.unshift(newDeck);
  localStorage.setItem(KEYS.FLASHCARDS, JSON.stringify(decks));
  logActivity('deck_created', `Generated flashcard deck: "${title}" (${cards.length} cards)`);
  return newDeck;
}

export function deleteFlashcardDeck(id) {
  let decks = getFlashcards();
  decks = decks.filter(d => d.id !== id);
  localStorage.setItem(KEYS.FLASHCARDS, JSON.stringify(decks));
}

// ----------------------------------------------------
// QUIZ SCORES
// ----------------------------------------------------
export function getQuizScores() {
  initStorage();
  try {
    return JSON.parse(localStorage.getItem(KEYS.QUIZ_SCORES)) || [];
  } catch (e) {
    return [];
  }
}

export function saveQuizScore(topic, score, total, difficulty, category = 'General') {
  const scores = getQuizScores();
  const entry = {
    id: 'quiz_' + Date.now(),
    topic,
    score,
    total,
    difficulty, // 'Easy' | 'Medium' | 'Hard'
    category,
    timestamp: new Date().toISOString()
  };
  scores.push(entry);
  localStorage.setItem(KEYS.QUIZ_SCORES, JSON.stringify(scores));
  logActivity('quiz_completed', `Completed quiz on "${topic}": ${score}/${total} (${difficulty})`);
  return entry;
}

// ----------------------------------------------------
// STUDY PLANNER
// ----------------------------------------------------
export function getPlanner() {
  initStorage();
  try {
    return JSON.parse(localStorage.getItem(KEYS.PLANNER)) || DEFAULT_PLANNER;
  } catch (e) {
    return DEFAULT_PLANNER;
  }
}

export function savePlanner(plannerData) {
  localStorage.setItem(KEYS.PLANNER, JSON.stringify(plannerData));
}

export function addPlannerGoal(text) {
  const planner = getPlanner();
  const newGoal = {
    id: 'goal_' + Date.now(),
    text,
    completed: false,
    date: new Date().toISOString().split('T')[0]
  };
  planner.goals.push(newGoal);
  savePlanner(planner);
  return newGoal;
}

export function togglePlannerGoal(id) {
  const planner = getPlanner();
  const goal = planner.goals.find(g => g.id === id);
  if (goal) {
    goal.completed = !goal.completed;
    savePlanner(planner);
    if (goal.completed) {
      logActivity('goal_completed', `Completed goal: "${goal.text}"`);
    }
  }
}

export function deletePlannerGoal(id) {
  const planner = getPlanner();
  planner.goals = planner.goals.filter(g => g.id !== id);
  savePlanner(planner);
}

export function saveStudySchedule(schedule) {
  const planner = getPlanner();
  planner.schedule = schedule;
  savePlanner(planner);
}

export function logPomodoroSession(durationMinutes) {
  const planner = getPlanner();
  planner.pomodoroHistory.push({
    date: new Date().toISOString(),
    duration: durationMinutes
  });
  savePlanner(planner);
  logActivity('pomodoro_done', `Completed Pomodoro focus session: ${durationMinutes} minutes`);
}

// ----------------------------------------------------
// ACTIVITY HISTORY & ANALYTICS
// ----------------------------------------------------
export function getHistory() {
  initStorage();
  try {
    return JSON.parse(localStorage.getItem(KEYS.HISTORY)) || [];
  } catch (e) {
    return [];
  }
}

export function logActivity(type, description) {
  const history = getHistory();
  const activity = {
    id: 'act_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
    type, // 'chat_created', 'chat_deleted', 'note_saved', etc.
    description,
    timestamp: new Date().toISOString()
  };
  history.unshift(activity);
  // Keep only the last 200 activities
  if (history.length > 200) {
    history.pop();
  }
  localStorage.setItem(KEYS.HISTORY, JSON.stringify(history));
}

export function clearHistory() {
  localStorage.setItem(KEYS.HISTORY, JSON.stringify([]));
}

export function calculateLearningStreak() {
  const history = getHistory();
  if (history.length === 0) return 0;
  
  // Extract unique active days (YYYY-MM-DD)
  const activeDays = new Set(history.map(h => h.timestamp.split('T')[0]));
  const sortedDays = Array.from(activeDays).sort((a, b) => new Date(b) - new Date(a));
  
  const todayStr = new Date().toISOString().split('T')[0];
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split('T')[0];

  // If the user hasn't active today or yesterday, streak is broken
  if (sortedDays[0] !== todayStr && sortedDays[0] !== yesterdayStr) {
    return 0;
  }

  let streak = 0;
  let currentCheck = new Date();
  
  for (let i = 0; i < 365; i++) {
    const checkStr = currentCheck.toISOString().split('T')[0];
    if (activeDays.has(checkStr)) {
      streak++;
      currentCheck.setDate(currentCheck.getDate() - 1);
    } else {
      // Break only if check is not today (e.g. if today has no activity yet, it might check yesterday first)
      if (checkStr === todayStr) {
        currentCheck.setDate(currentCheck.getDate() - 1);
        continue;
      }
      break;
    }
  }

  return streak;
}

export function clearAllAppData() {
  localStorage.removeItem(KEYS.SETTINGS);
  localStorage.removeItem(KEYS.CHATS);
  localStorage.removeItem(KEYS.NOTES);
  localStorage.removeItem(KEYS.FLASHCARDS);
  localStorage.removeItem(KEYS.QUIZ_SCORES);
  localStorage.removeItem(KEYS.PLANNER);
  localStorage.removeItem(KEYS.HISTORY);
  localStorage.removeItem('edumind_api_key');
}
