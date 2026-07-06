/**
 * coding.js
 * Coding Sandbox Assistant. Handles code explanations, dry runs, optimizations, 
 * complexity reviews, and copying formatted output.
 */

import { generateText } from './gemini.js';
import { logActivity } from './storage.js';
import { toggleLoader, showToast, renderMarkdown, copyToClipboard } from './ui.js';

let activeAnalysisResult = '';

/**
 * Initializes Coding view
 */
export function initCoding() {
  setupCodingListeners();
  resetCodingState();
}

/**
 * Resets view elements
 */
function resetCodingState() {
  activeAnalysisResult = '';
  document.getElementById('coding-output-box').innerHTML = 'Select language, action and run the analyzer to evaluate.';
  
  // Hide copy btn until output is present
  document.getElementById('btn-coding-copy').style.display = 'none';
}

/**
 * Validates inputs and prompts Gemini with coding-sandbox instructions
 */
async function submitCodeAnalysis() {
  const langEl = document.getElementById('coding-lang');
  const actionEl = document.getElementById('coding-action');
  const textareaEl = document.getElementById('coding-textarea');

  const lang = langEl.value;
  const action = actionEl.value;
  const code = textareaEl.value.trim();

  if (!code) {
    showToast('Please write or paste code in the editor.', 'warning');
    return;
  }

  const actionName = actionEl.options[actionEl.selectedIndex].text;
  toggleLoader(true, `Running code analyzer for ${actionName}...`);

  let prompt = '';
  
  if (action === 'explain') {
    prompt = `Act as an expert computer science professor. Explain the following ${lang} code step-by-step and line-by-line. 
    Explain what each segment accomplishes, what data structures are used, and state the time and space complexity in Big O notation.\n\nCode:\n\`\`\`${lang}\n${code}\n\`\`\``;
  } else if (action === 'debug') {
    prompt = `Review the following ${lang} code for any syntax errors, logic bugs, memory leaks, boundary errors, or efficiency gaps. 
    Detail all issues found, explain why they occur, and provide the fully debugged and corrected code. 
    Note the time and space complexity of the corrected version.\n\nCode:\n\`\`\`${lang}\n${code}\n\`\`\``;
  } else if (action === 'optimize') {
    prompt = `Analyze and optimize the following ${lang} code for better performance, clean style, and reduced space footprint. 
    Provide the optimized solution and detail exactly what alterations were made and why (e.g. loops unrolling, variable scoping, caching). 
    Compare the Old vs New Big O complexities.\n\nCode:\n\`\`\`${lang}\n${code}\n\`\`\``;
  } else if (action === 'dryrun') {
    prompt = `Perform a manual dry run simulation walkthrough of this ${lang} code. 
    Create a mock input trace, and show the step-by-step changes to variables (indexing, counts, conditionals) for each loop iteration. 
    Show what the code prints or returns at the end. Use a Markdown table for trace logs if appropriate.\n\nCode:\n\`\`\`${lang}\n${code}\n\`\`\``;
  } else if (action === 'complexity') {
    prompt = `Determine the exact time complexity and space complexity of the following ${lang} code in Big O notation. 
    Break down your mathematical reasoning step-by-step (e.g. nesting loops, recursion depth, auxiliary space allocated) and summarize the analysis.\n\nCode:\n\`\`\`${lang}\n${code}\n\`\`\``;
  }

  try {
    const responseText = await generateText(prompt);
    toggleLoader(false);

    activeAnalysisResult = responseText;
    
    // Render Markdown output with syntax highlights
    const outputBox = document.getElementById('coding-output-box');
    outputBox.innerHTML = renderMarkdown(responseText);
    
    // Unlock actions
    document.getElementById('btn-coding-copy').style.display = 'inline-flex';
    
    showToast('Code analysis complete!', 'success');
    logActivity('code_analyzed', `Ran code analysis: "${actionName}" on ${lang}`);
  } catch (error) {
    toggleLoader(false);
    showToast('Analysis failed: ' + error.message, 'error');
  }
}

/**
 * Setup Click listeners
 */
function setupCodingListeners() {
  const submitBtn = document.getElementById('btn-coding-submit');
  const copyBtn = document.getElementById('btn-coding-copy');

  if (submitBtn) {
    submitBtn.replaceWith(submitBtn.cloneNode(true));
    document.getElementById('btn-coding-submit').addEventListener('click', submitCodeAnalysis);
  }

  if (copyBtn) {
    copyBtn.replaceWith(copyBtn.cloneNode(true));
    document.getElementById('btn-coding-copy').addEventListener('click', () => {
      if (activeAnalysisResult) {
        copyToClipboard(activeAnalysisResult, 'Analysis output copied!');
      }
    });
  }
}
