/**
 * quiz.js
 * Interactive Quiz Generator. Handles JSON quiz generation from Gemini, 
 * quiz runner engine (timer, options, scoring), and score summary logs.
 */

import { generateText } from './gemini.js';
import { saveQuizScore, getQuizScores, logActivity } from './storage.js';
import { toggleLoader, showToast } from './ui.js';
import { renderDashboard } from './dashboard.js';

// Quiz State
let quizQuestions = [];
let currentQuestionIndex = 0;
let quizScore = 0;
let quizTimerInterval = null;
let quizSecondsElapsed = 0;
let selectedOptionIndex = null;
let currentTopic = '';
let currentDifficulty = 'Medium';
let currentCategory = 'General';

/**
 * Initializes Quiz Page
 */
export function initQuiz() {
  setupQuizListeners();
  renderRecentQuizScores();
  resetQuizUi();
}

/**
 * Renders scores listing
 */
function renderRecentQuizScores() {
  const container = document.getElementById('quiz-scores-list');
  if (!container) return;

  const scores = getQuizScores();
  if (scores.length === 0) {
    container.innerHTML = '<li style="color: var(--text-muted); font-size: 0.85rem; text-align: center; margin-top: 20px;">No quizzes taken yet</li>';
    return;
  }

  container.innerHTML = '';
  // Show last 5 scores
  scores.slice(-5).reverse().forEach(entry => {
    const li = document.createElement('li');
    li.style.cssText = `
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 12px;
      border-radius: 8px;
      background: rgba(255,255,255,0.02);
      border: 1px solid var(--border-glass);
      font-size: 0.85rem;
    `;
    
    const pct = Math.round((entry.score / entry.total) * 100);
    let color = '#ef4444'; // Red
    if (pct >= 80) color = '#10b981'; // Green
    else if (pct >= 50) color = '#fbbf24'; // Yellow

    li.innerHTML = `
      <div style="min-width: 0; flex: 1; padding-right: 8px;">
        <div style="font-weight: 600; text-overflow: ellipsis; overflow: hidden; white-space: nowrap;">${entry.topic}</div>
        <div style="font-size: 0.75rem; color: var(--text-muted); margin-top: 2px;">${entry.difficulty} • ${entry.category}</div>
      </div>
      <div style="font-weight: 700; color: ${color};">${entry.score}/${entry.total} (${pct}%)</div>
    `;
    container.appendChild(li);
  });
}

/**
 * Resets state and display setup panels
 */
function resetQuizUi() {
  clearInterval(quizTimerInterval);
  quizQuestions = [];
  currentQuestionIndex = 0;
  quizScore = 0;
  quizSecondsElapsed = 0;
  selectedOptionIndex = null;

  document.getElementById('quiz-setup-container').style.display = 'grid';
  document.getElementById('quiz-engine-container').style.display = 'none';
  document.getElementById('quiz-results-container').style.display = 'none';
}

/**
 * Requests Gemini to create a quiz JSON payload
 */
async function generateQuiz() {
  const topicEl = document.getElementById('quiz-topic');
  const difficultyEl = document.getElementById('quiz-difficulty');
  const typeEl = document.getElementById('quiz-type');

  currentTopic = topicEl.value.trim();
  currentDifficulty = difficultyEl.value;
  currentCategory = typeEl.value;

  if (!currentTopic) {
    showToast('Please enter a topic for the quiz.', 'warning');
    return;
  }

  toggleLoader(true, 'Assembling your quiz questions...');

  let structurePrompt = '';
  if (currentCategory === 'MCQs' || currentCategory === 'True/False') {
    structurePrompt = `Respond ONLY with a valid JSON array of 5 objects, containing:
    "question": "Question text",
    "options": ["Option 0", "Option 1", "Option 2", "Option 3"],
    "answer": 0, // representing the index of the correct option
    "explanation": "Brief explanation of why this option is correct"`;
  } else {
    // Short Answer or Coding
    structurePrompt = `Respond ONLY with a valid JSON array of 5 objects, containing:
    "question": "Question/Task text",
    "answer": "Expected key concepts or reference code snippet",
    "explanation": "Step-by-step description of the solution"`;
  }

  const prompt = `You are EduMind AI, a quiz generator. Generate a 5-question quiz on the topic: "${currentTopic}". 
  Difficulty: ${currentDifficulty}. 
  Type: ${currentCategory}. 
  
  ${structurePrompt}
  
  Make sure questions are challenging and educational. Strictly return valid JSON. Do not include markdown code block syntax (like \`\`\`json) or comments.`;

  try {
    const rawResponse = await generateText(prompt);
    toggleLoader(false);

    // Parse Quiz JSON
    const cleanJson = rawResponse.replace(/```json/g, '').replace(/```/g, '').trim();
    quizQuestions = JSON.parse(cleanJson);

    if (!Array.isArray(quizQuestions) || quizQuestions.length === 0) {
      throw new Error('Response is not a valid question array');
    }

    // Clear topics input
    topicEl.value = '';
    
    // Start Quiz Runner
    startQuizRunner();
  } catch (error) {
    toggleLoader(false);
    console.error('Quiz Generation Error:', error);
    showToast('Failed to compile quiz JSON. Please try again.', 'error');
  }
}

/**
 * Opens the quiz engine and starts timer
 */
function startQuizRunner() {
  document.getElementById('quiz-setup-container').style.display = 'none';
  document.getElementById('quiz-engine-container').style.display = 'flex';
  document.getElementById('quiz-results-container').style.display = 'none';

  currentQuestionIndex = 0;
  quizScore = 0;
  quizSecondsElapsed = 0;
  
  // Start Timer
  document.getElementById('quiz-timer').innerHTML = `<i class="far fa-clock"></i> 00:00`;
  quizTimerInterval = setInterval(() => {
    quizSecondsElapsed++;
    const mins = String(Math.floor(quizSecondsElapsed / 60)).padStart(2, '0');
    const secs = String(quizSecondsElapsed % 60).padStart(2, '0');
    document.getElementById('quiz-timer').innerHTML = `<i class="far fa-clock"></i> ${mins}:${secs}`;
  }, 1000);

  renderQuestion();
}

/**
 * Renders the active question on screen
 */
function renderQuestion() {
  selectedOptionIndex = null;
  
  const questionObj = quizQuestions[currentQuestionIndex];
  
  // Update tracker
  document.getElementById('quiz-tracker').textContent = `Question ${currentQuestionIndex + 1} of ${quizQuestions.length}`;
  
  // Question text
  document.getElementById('quiz-question-text').textContent = questionObj.question;

  const optionsContainer = document.getElementById('quiz-options-container');
  optionsContainer.innerHTML = '';

  const nextBtn = document.getElementById('btn-quiz-next');
  nextBtn.textContent = 'Submit Answer';
  nextBtn.disabled = true; // Block until answer is submitted/selected

  // MCQs & T/F Option Buttons Rendering
  if (currentCategory === 'MCQs' || currentCategory === 'True/False') {
    questionObj.options.forEach((optText, index) => {
      const optionCard = document.createElement('div');
      optionCard.className = 'quiz-option';
      optionCard.innerHTML = `
        <div class="option-badge">${String.fromCharCode(65 + index)}</div>
        <div style="flex: 1; line-height: 1.4;">${optText}</div>
      `;

      optionCard.addEventListener('click', () => {
        // Prevent clicking after submission
        if (selectedOptionIndex !== null) return;
        
        document.querySelectorAll('.quiz-option').forEach(c => c.classList.remove('selected'));
        optionCard.classList.add('selected');
        
        nextBtn.disabled = false;
        // Keep track of which index they selected
        optionCard.dataset.selectedIndex = index;
      });

      optionsContainer.appendChild(optionCard);
    });
  } else {
    // Short Answer or Coding text responses
    const formGroup = document.createElement('div');
    formGroup.className = 'form-group';
    formGroup.innerHTML = `
      <label class="form-label">Your Answer</label>
      <textarea class="form-control" id="quiz-written-input" style="height: 120px; font-family: inherit;" placeholder="Type your response here..."></textarea>
    `;
    optionsContainer.appendChild(formGroup);
    
    nextBtn.disabled = false; // Input forms can submit directly
  }
}

/**
 * Handles Submission of active question
 */
function submitAnswer() {
  const nextBtn = document.getElementById('btn-quiz-next');
  const questionObj = quizQuestions[currentQuestionIndex];

  if (nextBtn.textContent === 'Next Question' || nextBtn.textContent === 'Finish Quiz') {
    currentQuestionIndex++;
    if (currentQuestionIndex < quizQuestions.length) {
      renderQuestion();
    } else {
      finishQuizAndEvaluate();
    }
    return;
  }

  // Submit flow
  if (currentCategory === 'MCQs' || currentCategory === 'True/False') {
    const selectedEl = document.querySelector('.quiz-option.selected');
    if (!selectedEl) return;

    const chosenIdx = parseInt(selectedEl.dataset.selectedIndex);
    selectedOptionIndex = chosenIdx;

    const correctIdx = questionObj.answer;

    // Highlight options
    const optionCards = document.querySelectorAll('.quiz-option');
    optionCards.forEach((card, index) => {
      if (index === correctIdx) {
        card.classList.add('correct');
      } else if (index === chosenIdx) {
        card.classList.add('incorrect');
      }
    });

    if (chosenIdx === correctIdx) {
      quizScore++;
      showToast('Correct!', 'success');
    } else {
      showToast('Incorrect answer.', 'error');
    }

    // Render explanation bubble
    renderExplanation(questionObj.explanation);
  } else {
    // Short answer / Coding evaluation
    const answerText = document.getElementById('quiz-written-input').value.trim();
    if (!answerText) {
      showToast('Please type something before submitting.', 'warning');
      return;
    }

    // Display expected response & self evaluate buttons
    const optionsContainer = document.getElementById('quiz-options-container');
    optionsContainer.innerHTML = `
      <div style="background: rgba(255,255,255,0.02); border: 1px solid var(--border-glass); border-radius: 12px; padding: 16px; margin-bottom: 12px;">
        <strong style="color: #10b981;">Reference Answer:</strong>
        <p style="margin-top: 6px; font-family: var(--font-mono); white-space: pre-wrap; font-size: 0.9rem;">${questionObj.answer}</p>
      </div>
      <div style="background: rgba(255,255,255,0.02); border: 1px solid var(--border-glass); border-radius: 12px; padding: 16px; margin-bottom: 16px;">
        <strong>Detailed Explanation:</strong>
        <p style="margin-top: 6px; font-size: 0.9rem;">${questionObj.explanation}</p>
      </div>
      
      <div style="text-align: center;">
        <p style="font-weight: 600; margin-bottom: 10px;">Self Evaluation: Did you get this correct?</p>
        <div style="display: flex; gap: 12px; justify-content: center;">
          <button class="btn btn-secondary" id="btn-self-correct" style="border-color: #10b981; color: #34d399;"><i class="fas fa-check"></i> Yes, correct</button>
          <button class="btn btn-secondary" id="btn-self-wrong" style="border-color: #ef4444; color: #f87171;"><i class="fas fa-times"></i> No, incorrect</button>
        </div>
      </div>
    `;

    nextBtn.style.display = 'none'; // Hide next until self graded

    document.getElementById('btn-self-correct').addEventListener('click', () => {
      quizScore++;
      nextBtn.style.display = 'inline-flex';
      nextBtn.disabled = false;
      showToast('Graded as Correct!', 'success');
      setNextBtnText();
    });

    document.getElementById('btn-self-wrong').addEventListener('click', () => {
      nextBtn.style.display = 'inline-flex';
      nextBtn.disabled = false;
      showToast('Graded as Incorrect.', 'info');
      setNextBtnText();
    });
    
    return;
  }

  setNextBtnText();
}

/**
 * Adjusts Submit button text on last question
 */
function setNextBtnText() {
  const nextBtn = document.getElementById('btn-quiz-next');
  if (currentQuestionIndex === quizQuestions.length - 1) {
    nextBtn.textContent = 'Finish Quiz';
  } else {
    nextBtn.textContent = 'Next Question';
  }
}

/**
 * Appends answer explanation text to the MCQs quiz interface
 */
function renderExplanation(text) {
  const optionsContainer = document.getElementById('quiz-options-container');
  const explEl = document.createElement('div');
  explEl.style.cssText = `
    background: rgba(168, 85, 247, 0.08);
    border: 1px solid rgba(168, 85, 247, 0.25);
    padding: 14px;
    border-radius: 10px;
    margin-top: 16px;
    font-size: 0.9rem;
    line-height: 1.5;
  `;
  explEl.innerHTML = `<strong>Explanation:</strong> ${text}`;
  optionsContainer.appendChild(explEl);
}

/**
 * Finishes quiz, stops clock, saves scores, updates metrics and shows results view
 */
function finishQuizAndEvaluate() {
  clearInterval(quizTimerInterval);

  document.getElementById('quiz-engine-container').style.display = 'none';
  document.getElementById('quiz-results-container').style.display = 'flex';

  const summaryEl = document.getElementById('quiz-score-summary');
  const feedbackEl = document.getElementById('quiz-score-feedback');

  const pct = Math.round((quizScore / quizQuestions.length) * 100);
  summaryEl.textContent = `Your Score: ${quizScore} / ${quizQuestions.length} (${pct}%)`;

  let feedback = 'Keep practicing! Review the concepts and try again.';
  if (pct === 100) {
    feedback = 'Outstanding! Perfect score. You have fully mastered this topic!';
  } else if (pct >= 80) {
    feedback = 'Excellent job! Great comprehension of this material.';
  } else if (pct >= 60) {
    feedback = 'Good effort! Review the questions you missed to sharpen your skills.';
  }

  feedbackEl.textContent = feedback;

  // Save quiz score
  saveQuizScore(currentTopic, quizScore, quizQuestions.length, currentDifficulty, currentCategory);
  
  // Re-render local list
  renderRecentQuizScores();
  
  // Sync dashboard
  renderDashboard();
  
  logActivity('quiz_score', `Completed quiz score logged: ${quizScore}/${quizQuestions.length} on topic "${currentTopic}"`);
}

/**
 * Hooks up quiz setup button and runners
 */
function setupQuizListeners() {
  const genBtn = document.getElementById('btn-quiz-generate');
  const nextBtn = document.getElementById('btn-quiz-next');
  const quitBtn = document.getElementById('btn-quiz-quit');
  const retryBtn = document.getElementById('btn-quiz-retry');

  if (genBtn) {
    genBtn.replaceWith(genBtn.cloneNode(true));
    document.getElementById('btn-quiz-generate').addEventListener('click', generateQuiz);
  }

  if (nextBtn) {
    nextBtn.replaceWith(nextBtn.cloneNode(true));
    document.getElementById('btn-quiz-next').addEventListener('click', submitAnswer);
  }

  if (quitBtn) {
    quitBtn.replaceWith(quitBtn.cloneNode(true));
    document.getElementById('btn-quiz-quit').addEventListener('click', () => {
      const conf = confirm('Quit active quiz? Your progress will not be saved.');
      if (conf) resetQuizUi();
    });
  }

  if (retryBtn) {
    retryBtn.replaceWith(retryBtn.cloneNode(true));
    document.getElementById('btn-quiz-retry').addEventListener('click', resetQuizUi);
  }
}
