/**
 * resume.js
 * Resume Analyzer and ATS checker module. Provides match scoring, structural advice,
 * and key phrase optimization suggestions.
 */

import { generateText } from './gemini.js';
import { logActivity } from './storage.js';
import { toggleLoader, showToast, renderMarkdown } from './ui.js';

/**
 * Initializes Resume review view
 */
export function initResume() {
  setupResumeListeners();
  resetResumeState();
}

/**
 * Resets visual state
 */
function resetResumeState() {
  document.getElementById('resume-target').value = '';
  document.getElementById('resume-textarea').value = '';
  document.getElementById('resume-output-box').innerHTML = 'Paste your resume and click Audit to receive visual scoring and improvement feedback.';
}

/**
 * Audits the text of the resume using Gemini
 */
async function auditResume() {
  const targetEl = document.getElementById('resume-target');
  const textEl = document.getElementById('resume-textarea');

  const targetRole = targetEl.value.trim();
  const resumeText = textEl.value.trim();

  if (!targetRole) {
    showToast('Please specify a target job position.', 'warning');
    return;
  }

  if (!resumeText) {
    showToast('Please paste your resume text content.', 'warning');
    return;
  }

  toggleLoader(true, 'Auditing resume matching metrics...');

  const prompt = `You are a professional hiring manager and ATS (Applicant Tracking System) optimizer.
  Analyze the resume text provided below for the target job role: "${targetRole}".
  
  Provide a detailed audit report containing:
  1. **ATS Match Score** (estimated percentage out of 100%, e.g., "75% Match").
  2. **Keyword Gap Analysis**: List crucial skills, methodologies, or tools commonly required for a "${targetRole}" that are missing or weak in this resume.
  3. **Bullet Point Improvements**: Critique existing sentences and show how to make them action-oriented and result-focused (using the STAR method: Situation, Task, Action, Result).
  4. **Structural formatting advice**: Highlight any formatting elements that could throw off ATS parsers.
  
  Format the feedback cleanly using markdown with bold headers and lists.
  
  Resume Content:
  ${resumeText}`;

  try {
    const responseText = await generateText(prompt);
    toggleLoader(false);

    // Render results
    const outputBox = document.getElementById('resume-output-box');
    outputBox.innerHTML = renderMarkdown(responseText);

    showToast('Resume audit complete!', 'success');
    logActivity('resume_audited', `Audited resume for target role: "${targetRole}"`);
  } catch (error) {
    toggleLoader(false);
    showToast('Resume analysis failed: ' + error.message, 'error');
  }
}

/**
 * Sets up button listeners
 */
function setupResumeListeners() {
  const submitBtn = document.getElementById('btn-resume-submit');
  
  if (submitBtn) {
    submitBtn.replaceWith(submitBtn.cloneNode(true));
    document.getElementById('btn-resume-submit').addEventListener('click', auditResume);
  }
}
