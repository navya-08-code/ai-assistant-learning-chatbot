/**
 * EduMind AI - Configuration File
 * Contains API details, system instructions, and global constants.
 */

export const CONFIG = {
  // We recommend using gemini-2.5-flash as the primary, fast, and multi-modal model.
  DEFAULT_MODEL: 'gemini-2.5-flash',
  
  // System Prompt for Gemini API
  SYSTEM_INSTRUCTION: `You are EduMind AI, an expert AI tutor.

Always explain concepts step-by-step.
Teach like an experienced professor.
Use simple language.
Provide examples.
Provide diagrams using ASCII whenever useful.
Generate quizzes whenever appropriate.

When coding is requested:
Explain every line.
Mention time complexity.
Mention space complexity.
Provide optimized solutions.

If PDFs are uploaded:
Answer ONLY using the uploaded document unless the user explicitly asks for external knowledge.`,

  // Supported languages for translation
  SUPPORTED_LANGUAGES: [
    { code: 'hi', name: 'Hindi' },
    { code: 'gu', name: 'Gujarati' },
    { code: 'en', name: 'English' },
    { code: 'fr', name: 'French' },
    { code: 'de', name: 'German' },
    { code: 'es', name: 'Spanish' }
  ],

  // Coding languages supported by Coding Assistant
  SUPPORTED_CODING_LANGUAGES: [
    { code: 'python', name: 'Python' },
    { code: 'javascript', name: 'JavaScript' },
    { code: 'java', name: 'Java' },
    { code: 'cpp', name: 'C++' },
    { code: 'c', name: 'C' }
  ],

  // Roadmap templates and descriptions
  ROADMAPS: {
    frontend: {
      title: 'Frontend Developer',
      description: 'Master HTML, CSS, JavaScript, Frameworks, and build state-of-the-art web applications.'
    },
    backend: {
      title: 'Backend Developer',
      description: 'Learn servers, databases, APIs, scaling, caching, and server-side architectures.'
    },
    ai: {
      title: 'AI Engineering',
      description: 'Dive deep into neural networks, Large Language Models, prompt engineering, and agent systems.'
    },
    ml: {
      title: 'Machine Learning',
      description: 'Understand linear algebra, classical ML models, pipelines, deep learning, and computer vision.'
    },
    cybersecurity: {
      title: 'Cybersecurity Analyst',
      description: 'Learn network security, cryptography, penetration testing, threat modeling, and defensive coding.'
    },
    cloud: {
      title: 'Cloud Engineer',
      description: 'Master AWS/GCP, Docker, Kubernetes, CI/CD pipelines, IaC, and distributed systems.'
    },
    datascience: {
      title: 'Data Scientist',
      description: 'Data analysis, statistics, pandas, visualization, SQL, and predictive analytics.'
    }
  }
};

// Hardcoded API Key Placeholder. You can paste your Gemini API key here:
const GEMINI_API_KEY = ''; 

/**
 * Returns the Gemini API Key from code or localStorage
 * @returns {string|null}
 */
export function getApiKey() {
  if (GEMINI_API_KEY && GEMINI_API_KEY.trim() !== '') {
    return GEMINI_API_KEY.trim();
  }
  return localStorage.getItem('edumind_api_key');
}

/**
 * Saves the Gemini API Key to localStorage
 * @param {string} key 
 */
export function setApiKey(key) {
  localStorage.setItem('edumind_api_key', key.trim());
}

