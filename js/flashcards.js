/**
 * flashcards.js
 * Flashcards builder and practice reviewer. Handles flip card rendering, 
 * JSON deck generation from Gemini, and card flip state resets.
 */

import { generateText } from './gemini.js';
import { getFlashcards, saveFlashcardDeck, deleteFlashcardDeck, logActivity } from './storage.js';
import { toggleLoader, showToast } from './ui.js';
import { renderDashboard } from './dashboard.js';

// Flashcards state
let activeDeck = null;
let currentCardIndex = 0;

/**
 * Initializes Flashcards page
 */
export function initFlashcards() {
  setupFlashcardListeners();
  renderDecksList();
  resetCardsViewer();
}

/**
 * Renders deck list sidebar
 */
function renderDecksList() {
  const container = document.getElementById('cards-saved-list');
  if (!container) return;
  container.innerHTML = '';

  const decks = getFlashcards();
  
  if (decks.length === 0) {
    container.innerHTML = '<div style="color: var(--text-muted); font-size: 0.85rem; text-align: center; margin-top: 20px;">No saved decks</div>';
    return;
  }

  decks.forEach(deck => {
    const item = document.createElement('div');
    item.className = 'history-item';
    item.style.padding = '10px 12px';
    item.setAttribute('data-id', deck.id);

    item.innerHTML = `
      <div style="display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0;">
        <i class="fas fa-clone" style="font-size: 0.85rem; color: var(--accent);"></i>
        <span class="history-item-title" style="font-size: 0.8rem;">${deck.title} (${deck.cards.length} cards)</span>
      </div>
      <span class="history-item-delete" style="font-size: 0.75rem;"><i class="fas fa-trash-alt"></i></span>
    `;

    // Click handler
    item.addEventListener('click', (e) => {
      if (e.target.closest('.history-item-delete')) {
        e.stopPropagation();
        if (confirm('Delete this flashcard deck?')) {
          deleteFlashcardDeck(deck.id);
          renderDecksList();
          if (activeDeck && activeDeck.id === deck.id) {
            resetCardsViewer();
          }
        }
        return;
      }
      selectDeck(deck);
    });

    container.appendChild(item);
  });
}

/**
 * Resets deck reviewer screen to empty state
 */
function resetCardsViewer() {
  activeDeck = null;
  currentCardIndex = 0;
  
  document.getElementById('cards-engine').style.display = 'none';
  document.getElementById('cards-empty-state').style.display = 'block';
}

/**
 * Selects a deck for review and opens cards engine
 * @param {object} deck 
 */
function selectDeck(deck) {
  activeDeck = deck;
  currentCardIndex = 0;

  // Highlight selected item
  document.querySelectorAll('#cards-saved-list .history-item').forEach(item => {
    if (item.getAttribute('data-id') === deck.id) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });

  document.getElementById('cards-empty-state').style.display = 'none';
  document.getElementById('cards-engine').style.display = 'flex';

  renderCard();
}

/**
 * Renders the active card and resets flip classes
 */
function renderCard() {
  if (!activeDeck || activeDeck.cards.length === 0) return;

  const card = activeDeck.cards[currentCardIndex];
  const wrapper = document.getElementById('flashcard-el');
  
  // Reset flipped state first
  wrapper.classList.remove('flipped');

  // Load texts
  document.getElementById('flashcard-front-text').textContent = card.front;
  document.getElementById('flashcard-back-text').textContent = card.back;
  
  // Update tracker
  document.getElementById('card-index-tracker').textContent = `${currentCardIndex + 1} / ${activeDeck.cards.length}`;
}

/**
 * Shifts to previous card in deck
 */
function previousCard() {
  if (!activeDeck) return;
  if (currentCardIndex > 0) {
    currentCardIndex--;
    renderCard();
  } else {
    showToast('First card reached.', 'info');
  }
}

/**
 * Shifts to next card in deck
 */
function nextCard() {
  if (!activeDeck) return;
  if (currentCardIndex < activeDeck.cards.length - 1) {
    currentCardIndex++;
    renderCard();
  } else {
    showToast('Deck completed! Resetting to start.', 'success');
    currentCardIndex = 0;
    renderCard();
  }
}

/**
 * Prompts Gemini to generate flashcard deck JSON
 */
async function generateDeck() {
  const topicEl = document.getElementById('cards-topic');
  const topic = topicEl.value.trim();

  if (!topic) {
    showToast('Please enter a flashcard deck topic.', 'warning');
    return;
  }

  toggleLoader(true, 'Compiling cards deck...');

  const prompt = `You are EduMind AI, a revision cards generator. Generate a study flashcard deck with 5 cards on the topic: "${topic}".
  Respond ONLY with a valid JSON array of objects. Do not include markdown wraps or code fences.
  
  Structure:
  [
    { "front": "A concise question or term", "back": "A concise definition or answer" }
  ]`;

  try {
    const rawResponse = await generateText(prompt);
    toggleLoader(false);

    const cleanJson = rawResponse.replace(/```json/g, '').replace(/```/g, '').trim();
    const cardsArray = JSON.parse(cleanJson);

    if (!Array.isArray(cardsArray) || cardsArray.length === 0) {
      throw new Error('Response is not a valid flashcards array');
    }

    // Clear input
    topicEl.value = '';

    // Save
    const newDeck = saveFlashcardDeck(`${topic} Deck`, cardsArray);
    
    // Refresh Sidebar and select
    renderDecksList();
    selectDeck(newDeck);
    
    // Sync dashboard
    renderDashboard();
    
    showToast('Flashcard deck saved successfully!', 'success');
    logActivity('deck_generated', `Generated flashcards deck for "${topic}"`);
  } catch (error) {
    toggleLoader(false);
    console.error('Flashcard Generation Error:', error);
    showToast('Failed to compile flashcard JSON. Please check API settings.', 'error');
  }
}

/**
 * Sets up click and flip handlers
 */
function setupFlashcardListeners() {
  const wrapper = document.getElementById('flashcard-el');
  const genBtn = document.getElementById('btn-cards-generate');
  const prevBtn = document.getElementById('btn-card-prev');
  const nextBtn = document.getElementById('btn-card-next');

  // Card Flip Click Event
  if (wrapper) {
    wrapper.replaceWith(wrapper.cloneNode(true));
    document.getElementById('flashcard-el').addEventListener('click', () => {
      document.getElementById('flashcard-el').classList.toggle('flipped');
    });
  }

  // Generation click
  if (genBtn) {
    genBtn.replaceWith(genBtn.cloneNode(true));
    document.getElementById('btn-cards-generate').addEventListener('click', generateDeck);
  }

  // Navigation clicks
  if (prevBtn) {
    prevBtn.replaceWith(prevBtn.cloneNode(true));
    document.getElementById('btn-card-prev').addEventListener('click', previousCard);
  }

  if (nextBtn) {
    nextBtn.replaceWith(nextBtn.cloneNode(true));
    document.getElementById('btn-card-next').addEventListener('click', nextCard);
  }
}
