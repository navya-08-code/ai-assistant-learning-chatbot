/**
 * roadmap.js
 * Interactive Career and Skill Roadmap Generator. Renders structured JSON 
 * branches from Gemini into visual node timelines with checkboxes and resource links.
 */

import { generateText } from './gemini.js';
import { logActivity } from './storage.js';
import { toggleLoader, showToast } from './ui.js';
import { exportToPdf } from './export.js';

let activeRoadmapData = null;
let activeRoadmapTitle = '';

/**
 * Initializes Roadmap View
 */
export function initRoadmap() {
  setupRoadmapListeners();
}

/**
 * Handles dropdown preset selection changes
 */
function handlePresetChange() {
  const preset = document.getElementById('roadmap-preset').value;
  const customGroup = document.getElementById('roadmap-custom-group');
  
  if (preset === 'custom') {
    customGroup.style.display = 'flex';
  } else {
    customGroup.style.display = 'none';
  }
}

/**
 * Requests Gemini to create a study roadmap in JSON format
 */
async function generateRoadmap() {
  const presetEl = document.getElementById('roadmap-preset');
  const customInputEl = document.getElementById('roadmap-custom-input');
  
  const preset = presetEl.value;
  let topicName = '';
  
  if (preset === 'custom') {
    topicName = customInputEl.value.trim();
    if (!topicName) {
      showToast('Please enter your custom career goal.', 'warning');
      return;
    }
  } else {
    topicName = presetEl.options[presetEl.selectedIndex].text;
  }

  toggleLoader(true, `Drafting study roadmap for "${topicName}"...`);
  
  activeRoadmapTitle = `${topicName} Learning Roadmap`;

  const prompt = `You are EduMind AI, a master career advisor. Design a step-by-step learning roadmap to master the subject or career goal: "${topicName}".
  
  Respond ONLY with a valid JSON array of exactly 5 roadmap milestones. Do not wrap in markdown code blocks or write explanations outside the JSON.
  
  JSON Structure:
  [
    {
      "step": 1,
      "title": "Phase Title (e.g. Programming Basics)",
      "description": "Core concepts, tools, and libraries to learn in this phase.",
      "resources": ["Recommended Resource 1", "Recommended Resource 2"]
    }
  ]`;

  try {
    const rawResponse = await generateText(prompt);
    toggleLoader(false);

    // Parse roadmap JSON
    const cleanJson = rawResponse.replace(/```json/g, '').replace(/```/g, '').trim();
    activeRoadmapData = JSON.parse(cleanJson);

    if (!Array.isArray(activeRoadmapData) || activeRoadmapData.length === 0) {
      throw new Error('Response is not a valid roadmap milestones array');
    }

    // Reset inputs
    customInputEl.value = '';
    
    // Render
    renderRoadmapTree();
    showToast('Roadmap generated!', 'success');
    logActivity('roadmap_generated', `Generated study roadmap for "${topicName}"`);
  } catch (error) {
    toggleLoader(false);
    console.error('Roadmap Error:', error);
    showToast('Failed to compile roadmap JSON. Try again.', 'error');
  }
}

/**
 * Renders the milestone list as an interactive node list
 */
function renderRoadmapTree() {
  const container = document.getElementById('roadmap-view-container');
  if (!container || !activeRoadmapData) return;

  container.innerHTML = '';
  
  // Set View Header Title
  document.getElementById('roadmap-view-title').innerHTML = `<i class="fas fa-route" style="color: var(--accent);"></i> ${activeRoadmapTitle}`;

  const tree = document.createElement('div');
  tree.className = 'roadmap-tree';

  activeRoadmapData.forEach((node, index) => {
    const nodeEl = document.createElement('div');
    nodeEl.className = 'roadmap-node';
    nodeEl.id = `roadmap-node-${index}`;

    nodeEl.innerHTML = `
      <div class="glass-card roadmap-node-card interactive">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 8px;">
          <h3 style="font-family: var(--font-title); font-size: 1.1rem; font-weight: 700;">Step ${node.step}: ${escapeHtml(node.title)}</h3>
          <input type="checkbox" class="roadmap-checkbox" style="cursor: pointer; width: 18px; height: 18px; accent-color: var(--accent);" data-index="${index}">
        </div>
        <p style="font-size: 0.9rem; color: var(--text-secondary); line-height: 1.5; margin-bottom: 12px;">${escapeHtml(node.description)}</p>
        
        <div style="font-size: 0.8rem; color: var(--text-muted);">
          <strong>Suggested Resources:</strong>
          <ul style="margin-left: 18px; margin-top: 4px; display: flex; flex-direction: column; gap: 4px;">
            ${node.resources.map(res => `<li>${escapeHtml(res)}</li>`).join('')}
          </ul>
        </div>
      </div>
    `;

    // Hook checkbox completed state
    nodeEl.querySelector('.roadmap-checkbox').addEventListener('change', (e) => {
      const isChecked = e.target.checked;
      const card = nodeEl.querySelector('.roadmap-node-card');
      if (isChecked) {
        nodeEl.classList.add('completed');
        card.style.borderColor = 'var(--accent)';
        card.style.background = 'rgba(168, 85, 247, 0.03)';
        showToast(`Step ${node.step} completed!`, 'success');
      } else {
        nodeEl.classList.remove('completed');
        card.style.borderColor = '';
        card.style.background = '';
      }
    });

    tree.appendChild(nodeEl);
  });

  container.appendChild(tree);
}

/**
 * Compiles roadmap node details to markdown and exports to PDF
 */
function exportRoadmapPdf() {
  if (!activeRoadmapData) {
    showToast('Generate a roadmap first to export.', 'warning');
    return;
  }

  let markdown = '';
  activeRoadmapData.forEach(node => {
    markdown += `## Step ${node.step}: ${node.title}\n`;
    markdown += `${node.description}\n\n`;
    markdown += `Recommended Resources:\n`;
    node.resources.forEach(r => {
      markdown += `- ${r}\n`;
    });
    markdown += `\n-----------------------------------------\n\n`;
  });

  exportToPdf(activeRoadmapTitle, markdown);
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
 * Setup elements listeners
 */
function setupRoadmapListeners() {
  const presetSelect = document.getElementById('roadmap-preset');
  const genBtn = document.getElementById('btn-roadmap-generate');
  const exportBtn = document.getElementById('btn-roadmap-export');

  if (presetSelect) {
    presetSelect.addEventListener('change', handlePresetChange);
  }

  if (genBtn) {
    genBtn.replaceWith(genBtn.cloneNode(true));
    document.getElementById('btn-roadmap-generate').addEventListener('click', generateRoadmap);
  }

  if (exportBtn) {
    exportBtn.replaceWith(exportBtn.cloneNode(true));
    document.getElementById('btn-roadmap-export').addEventListener('click', exportRoadmapPdf);
  }
}
