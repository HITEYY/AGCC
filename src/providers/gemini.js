/**
 * Gemini Provider - Handles requests to Google Gemini API
 */

import fetch from 'node-fetch';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com';
const GEMINI_API_VERSION = 'v1beta';

/**
 * Gemini API Client
 */
export class GeminiProvider {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.baseUrl = process.env.GEMINI_API_BASE_URL || GEMINI_API_BASE;
  }

  /**
   * Get the full API URL for a model endpoint
   */
  getModelUrl(model, action) {
    return `${this.baseUrl}/${GEMINI_API_VERSION}/models/${model}:${action}?key=${this.apiKey}`;
  }

  /**
   * Get headers for Gemini API requests
   */
  getHeaders() {
    return {
      'Content-Type': 'application/json'
    };
  }

  /**
   * Convert Claude-style messages to Gemini format
   * @param {Array} messages - Claude-style messages
   * @returns {Array} Gemini-style contents
   */
  static convertMessages(messages) {
    return messages.map(msg => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: Array.isArray(msg.content)
        ? msg.content.map(part => {
            if (part.type === 'text') {
              return { text: part.text };
            } else if (part.type === 'image') {
              return {
                inlineData: {
                  mimeType: part.source?.media_type || 'image/jpeg',
                  data: part.source?.data
                }
              };
            }
            return { text: JSON.stringify(part) };
          })
        : [{ text: msg.content }]
    }));
  }

  /**
   * Generate content using Gemini API
   * @param {Object} body - Request body (Claude format)
   * @returns {Promise<Object>} API response (converted to Claude format)
   */
  async generateContent(body) {
    const model = this.mapModelName(body.model);
    const geminiBody = this.convertToGeminiFormat(body);

    const response = await fetch(this.getModelUrl(model, 'generateContent'), {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(geminiBody)
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new GeminiError(
        error.error?.message || 'Gemini API request failed',
        response.status,
        error.error?.code
      );
    }

    const geminiResponse = await response.json();
    return this.convertToClaudeFormat(geminiResponse, body.model);
  }

  /**
   * Stream content from Gemini API
   * @param {Object} body - Request body
   * @returns {AsyncGenerator} Stream of events
   */
  async *streamContent(body) {
    const model = this.mapModelName(body.model);
    const geminiBody = this.convertToGeminiFormat(body);

    const response = await fetch(this.getModelUrl(model, 'streamGenerateContent') + '&alt=sse', {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(geminiBody)
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new GeminiError(
        error.error?.message || 'Gemini API stream request failed',
        response.status,
        error.error?.code
      );
    }

    const reader = response.body;
    const decoder = new TextDecoder();
    let buffer = '';

    for await (const chunk of reader) {
      buffer += decoder.decode(chunk, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6);
          if (data === '[DONE]') {
            return;
          }
          try {
            const parsed = JSON.parse(data);
            yield this.convertStreamEventToClaudeFormat(parsed);
          } catch (e) {
            // Skip invalid JSON
          }
        }
      }
    }
  }

  /**
   * Convert request body to Gemini format
   */
  convertToGeminiFormat(body) {
    const contents = GeminiProvider.convertMessages(body.messages || []);

    const geminiBody = {
      contents,
      generationConfig: {
        maxOutputTokens: body.max_tokens || 4096,
        temperature: body.temperature ?? 1.0,
        topP: body.top_p ?? 0.95,
        topK: body.top_k ?? 40
      }
    };

    // Add system instruction if provided
    if (body.system) {
      geminiBody.systemInstruction = {
        parts: [{ text: Array.isArray(body.system) ? body.system.map(s => s.text).join('\n') : body.system }]
      };
    }

    // Add safety settings
    geminiBody.safetySettings = [
      { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' }
    ];

    return geminiBody;
  }

  /**
   * Convert Gemini response to Claude format
   */
  convertToClaudeFormat(geminiResponse, originalModel) {
    const candidate = geminiResponse.candidates?.[0];
    const content = candidate?.content?.parts?.map(part => ({
      type: 'text',
      text: part.text || ''
    })) || [{ type: 'text', text: '' }];

    return {
      id: `msg_${Date.now()}`,
      type: 'message',
      role: 'assistant',
      content,
      model: originalModel,
      stop_reason: this.mapStopReason(candidate?.finishReason),
      usage: {
        input_tokens: geminiResponse.usageMetadata?.promptTokenCount || 0,
        output_tokens: geminiResponse.usageMetadata?.candidatesTokenCount || 0
      }
    };
  }

  /**
   * Convert stream event to Claude format
   */
  convertStreamEventToClaudeFormat(geminiEvent) {
    const candidate = geminiEvent.candidates?.[0];
    const text = candidate?.content?.parts?.[0]?.text || '';

    return {
      type: 'content_block_delta',
      index: 0,
      delta: {
        type: 'text_delta',
        text
      }
    };
  }

  /**
   * Map Claude model names to Gemini model names
   */
  mapModelName(claudeModel) {
    const modelMap = {
      // Map Claude models to appropriate Gemini models
      'claude-opus-4-5-20251101': 'gemini-2.0-flash-exp',
      'claude-sonnet-4-20250514': 'gemini-2.0-flash-exp',
      'claude-3-5-sonnet-20241022': 'gemini-1.5-pro',
      'claude-3-5-haiku-20241022': 'gemini-1.5-flash',
      'claude-3-opus-20240229': 'gemini-1.5-pro',
      'claude-3-sonnet-20240229': 'gemini-1.5-pro',
      'claude-3-haiku-20240307': 'gemini-1.5-flash',
      // Direct Gemini model names
      'gemini-2.0-flash-exp': 'gemini-2.0-flash-exp',
      'gemini-1.5-pro': 'gemini-1.5-pro',
      'gemini-1.5-flash': 'gemini-1.5-flash',
      'gemini-1.0-pro': 'gemini-1.0-pro'
    };

    return modelMap[claudeModel] || 'gemini-1.5-pro';
  }

  /**
   * Map Gemini finish reason to Claude stop reason
   */
  mapStopReason(finishReason) {
    const reasonMap = {
      'STOP': 'end_turn',
      'MAX_TOKENS': 'max_tokens',
      'SAFETY': 'stop_sequence',
      'RECITATION': 'stop_sequence',
      'OTHER': 'end_turn'
    };

    return reasonMap[finishReason] || 'end_turn';
  }

  /**
   * List available Gemini models
   * @returns {Array} List of available models
   */
  static getAvailableModels() {
    return [
      { id: 'gemini-2.0-flash-exp', name: 'Gemini 2.0 Flash', description: 'Latest experimental model' },
      { id: 'gemini-1.5-pro', name: 'Gemini 1.5 Pro', description: 'Most capable Gemini model' },
      { id: 'gemini-1.5-flash', name: 'Gemini 1.5 Flash', description: 'Fast and efficient' },
      { id: 'gemini-1.0-pro', name: 'Gemini 1.0 Pro', description: 'Previous generation' }
    ];
  }
}

/**
 * Custom error class for Gemini API errors
 */
export class GeminiError extends Error {
  constructor(message, statusCode, code) {
    super(message);
    this.name = 'GeminiError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export default GeminiProvider;
