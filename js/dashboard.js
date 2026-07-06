/**
 * dashboard.js
 * Handles Dashboard analytics charts, count stats, streak calculation, and achievement badges.
 */

import { getChats, getNotes, getQuizScores, getPlanner, calculateLearningStreak, getHistory } from './storage.js';

let statsChart = null;

/**
 * Main initializer for the Dashboard
 */
export function initDashboard() {
  renderDashboard();
}

/**
 * Renders the dashboard elements, recalculates numbers, runs chart loaders, and checks badges
 */
export function renderDashboard() {
  // 1. Gather stats
  const chats = getChats();
  const notes = getNotes();
  const quizScores = getQuizScores();
  const planner = getPlanner();
  
  // 2. Compute study time
  const totalFocusMinutes = (planner.pomodoroHistory || []).reduce((acc, curr) => acc + (curr.duration || 0), 0);

  // 3. Update DOM stats card elements
  document.getElementById('stat-chats-count').textContent = chats.length;
  document.getElementById('stat-notes-count').textContent = notes.length;
  document.getElementById('stat-quiz-count').textContent = quizScores.length;
  document.getElementById('stat-study-hours').textContent = `${totalFocusMinutes}m`;

  // 4. Update Header Streak (Sync)
  const streak = calculateLearningStreak();
  const streakSpan = document.getElementById('header-streak-count');
  if (streakSpan) streakSpan.textContent = streak;

  // 5. Load/Update Charts
  loadAnalyticsChart(quizScores, planner.pomodoroHistory || []);

  // 6. Compute Achievements
  loadAchievements(chats, notes, quizScores, totalFocusMinutes, streak);
}

/**
 * Builds the Chart.js visual canvas
 */
function loadAnalyticsChart(quizScores, pomodoroHistory) {
  const ctx = document.getElementById('dashboard-chart-analytics');
  if (!ctx) return;

  // Destroy existing chart to prevent canvas redraw bugs
  if (statsChart) {
    statsChart.destroy();
  }

  // Generate labels (last 7 days)
  const labels = [];
  const studyData = [];
  const quizData = [];

  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    const displayStr = d.toLocaleDateString('en-US', { weekday: 'short' });
    labels.push(displayStr);

    // Sum pomodoros on this date
    const dailyPomodoros = pomodoroHistory.filter(p => p.date.startsWith(dateStr));
    const dailyMins = dailyPomodoros.reduce((sum, p) => sum + p.duration, 0);
    studyData.push(dailyMins);

    // Average quiz score on this date
    const dailyQuizzes = quizScores.filter(q => q.timestamp.startsWith(dateStr));
    if (dailyQuizzes.length > 0) {
      const avgPercent = dailyQuizzes.reduce((sum, q) => sum + (q.score / q.total * 100), 0) / dailyQuizzes.length;
      quizData.push(Math.round(avgPercent));
    } else {
      quizData.push(0);
    }
  }

  // Check if we need placeholder demo data to make the UI look gorgeous
  const totalStudyTime = studyData.reduce((a, b) => a + b, 0);
  const totalQuizzes = quizScores.length;
  const isDemoMode = totalStudyTime === 0 && totalQuizzes === 0;

  const finalStudyData = isDemoMode ? [25, 50, 0, 25, 75, 50, 30] : studyData;
  const finalQuizData = isDemoMode ? [80, 90, 0, 70, 85, 100, 75] : quizData;

  const activeColor = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#a855f7';

  statsChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [
        {
          label: 'Focus Time (min)',
          data: finalStudyData,
          backgroundColor: 'rgba(168, 85, 247, 0.45)',
          borderColor: activeColor,
          borderWidth: 1.5,
          borderRadius: 6,
          yAxisID: 'y'
        },
        {
          label: 'Avg Quiz Score (%)',
          data: finalQuizData,
          type: 'line',
          borderColor: '#10b981',
          backgroundColor: 'rgba(16, 185, 129, 0.15)',
          borderWidth: 3,
          tension: 0.35,
          yAxisID: 'y1'
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: {
            color: '#94a3b8',
            font: { family: 'Inter', size: 12 }
          }
        },
        title: {
          display: isDemoMode,
          text: 'Practice Demo Data Shown - Log activities to track progress!',
          color: '#e2e8f0',
          font: { size: 12, weight: '500', style: 'italic' }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: '#94a3b8' }
        },
        y: {
          type: 'linear',
          position: 'left',
          grid: { color: 'rgba(255,255,255,0.05)' },
          ticks: { color: '#94a3b8' },
          title: { display: true, text: 'Study focus (mins)', color: '#94a3b8' }
        },
        y1: {
          type: 'linear',
          position: 'right',
          grid: { display: false },
          ticks: { color: '#94a3b8', max: 100, min: 0 },
          title: { display: true, text: 'Quiz performance (%)', color: '#94a3b8' }
        }
      }
    }
  });
}

/**
 * Calculates unlocked achievements based on user metrics
 */
function loadAchievements(chats, notes, quizScores, totalFocusMinutes, streak) {
  const container = document.getElementById('dashboard-achievements');
  if (!container) return;

  const badgeRules = [
    {
      id: 'first_chat',
      title: 'First Spark',
      desc: 'Initiated your first chat session with EduMind.',
      icon: 'fa-comments',
      color: '#c084fc',
      unlocked: chats.length > 0
    },
    {
      id: 'note_taker',
      title: 'Active Scribe',
      desc: 'Compiled and saved learning notes.',
      icon: 'fa-file-alt',
      color: '#38bdf8',
      unlocked: notes.length > 0
    },
    {
      id: 'quiz_cleared',
      title: 'Curious Mind',
      desc: 'Completed at least one trivia quiz.',
      icon: 'fa-lightbulb',
      color: '#fbbf24',
      unlocked: quizScores.length > 0
    },
    {
      id: 'perfect_score',
      title: 'Grand Master',
      desc: 'Scored 100% on any practice quiz.',
      icon: 'fa-star',
      color: '#10b981',
      unlocked: quizScores.some(q => q.score === q.total)
    },
    {
      id: 'deep_focus',
      title: 'Time Boxer',
      desc: 'Completed 25+ minutes of Pomodoro focus.',
      icon: 'fa-hourglass-half',
      color: '#ec4899',
      unlocked: totalFocusMinutes >= 25
    },
    {
      id: 'streak_3',
      title: 'Determined',
      desc: 'Maintained a 3-day active learning streak.',
      icon: 'fa-fire',
      color: '#f97316',
      unlocked: streak >= 3
    }
  ];

  container.innerHTML = '';
  
  badgeRules.forEach(badge => {
    const opacity = badge.unlocked ? 1 : 0.4;
    const border = badge.unlocked ? 'border: 1px solid rgba(255,255,255,0.15)' : 'border: 1px dashed rgba(255,255,255,0.05)';
    const glow = badge.unlocked ? `box-shadow: 0 0 15px rgba(255,255,255,0.03)` : '';
    const badgeColor = badge.unlocked ? badge.color : '#64748b';

    const card = document.createElement('div');
    card.style.cssText = `
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px;
      border-radius: 12px;
      background: rgba(255,255,255,0.01);
      opacity: ${opacity};
      ${border};
      ${glow};
      transition: all 0.3s;
    `;

    card.innerHTML = `
      <div style="
        width: 40px;
        height: 40px;
        border-radius: 10px;
        background: rgba(255, 255, 255, 0.05);
        color: ${badgeColor};
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 1.2rem;
        flex-shrink: 0;
      ">
        <i class="fas ${badge.icon}"></i>
      </div>
      <div style="flex: 1;">
        <div style="font-size: 0.85rem; font-weight: 700; color: ${badge.unlocked ? 'var(--text-primary)' : 'var(--text-muted)'}">${badge.title}</div>
        <div style="font-size: 0.75rem; color: var(--text-secondary); margin-top: 2px;">${badge.desc}</div>
      </div>
      <div style="font-size: 0.8rem; color: ${badge.unlocked ? '#10b981' : 'var(--text-muted)'}; font-weight: 600;">
        ${badge.unlocked ? '<i class="fas fa-check-circle"></i>' : '<i class="far fa-circle"></i>'}
      </div>
    `;

    container.appendChild(card);
  });
}
