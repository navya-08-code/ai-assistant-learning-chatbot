/**
 * gemini.js
 * Handles direct communication with Google's Gemini API client-side.
 */

import { CONFIG, getApiKey } from '../config.js';

/**
 * Common headers for the Gemini API requests
 */
const HEADERS = {
  'Content-Type': 'application/json'
};

/**
 * Builds the endpoint URL for content generation
 * @param {string} model 
 * @returns {string}
 */
function getEndpointUrl(model = CONFIG.DEFAULT_MODEL) {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error('API_KEY_MISSING');
  }
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
}

/**
 * Executes a basic text generation request
 * @param {string} prompt 
 * @param {string|null} systemInstruction 
 * @returns {Promise<string>}
 */
export async function generateText(prompt, systemInstruction = null) {
  try {
    const url = getEndpointUrl();
    const payload = {
      contents: [
        {
          parts: [{ text: prompt }]
        }
      ],
      systemInstruction: {
        parts: [{ text: systemInstruction || CONFIG.SYSTEM_INSTRUCTION }]
      },
      generationConfig: {
        temperature: 0.7,
        topP: 0.95,
        maxOutputTokens: 2048
      }
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: HEADERS,
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || 'Gemini API request failed.');
    }

    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || 'No response generated.';
  } catch (error) {
    console.error('Gemini API Error:', error);
    throw error;
  }
}

/**
 * Executes a conversational request with history
 * @param {Array<{role: string, content: string}>} messages 
 * @param {string|null} systemInstruction 
 * @returns {Promise<string>}
 */
export async function generateChat(messages, systemInstruction = null) {
  try {
    const url = getEndpointUrl();
    
    // Map messages array to Gemini API schema
    const formattedContents = messages.map(msg => ({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.content }]
    }));

    const payload = {
      contents: formattedContents,
      systemInstruction: {
        parts: [{ text: systemInstruction || CONFIG.SYSTEM_INSTRUCTION }]
      },
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 2048
      }
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: HEADERS,
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || 'Gemini API chat request failed.');
    }

    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || 'No response generated.';
  } catch (error) {
    console.error('Gemini API Chat Error:', error);
    throw error;
  }
}

/**
 * Executes a vision (image + text) request
 * @param {string} prompt 
 * @param {string} base64Data - Base64 string of image (without prefix)
 * @param {string} mimeType - e.g. 'image/png', 'image/jpeg'
 * @param {string|null} systemInstruction 
 * @returns {Promise<string>}
 */
export async function generateVision(prompt, base64Data, mimeType, systemInstruction = null) {
  try {
    const url = getEndpointUrl();
    
    const payload = {
      contents: [
        {
          parts: [
            {
              inlineData: {
                mimeType: mimeType,
                data: base64Data
              }
            },
            {
              text: prompt
            }
          ]
        }
      ],
      systemInstruction: {
        parts: [{ text: systemInstruction || CONFIG.SYSTEM_INSTRUCTION }]
      },
      generationConfig: {
        temperature: 0.4, // lower temp for more analytical vision explanation
        maxOutputTokens: 2048
      }
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: HEADERS,
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || 'Gemini Vision request failed.');
    }

    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || 'No description could be generated.';
  } catch (error) {
    console.error('Gemini Vision Error:', error);
    throw error;
  }
}
