/**
 * Claude Provider - Handles requests to Anthropic Claude API
 */

import fetch from 'node-fetch';

const CLAUDE_API_BASE = 'https://api.anthropic.com';
const CLAUDE_API_VERSION = '2023-06-01';

/**
 * Claude API Client
 */
export class ClaudeProvider {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.baseUrl = process.env.CLAUDE_API_BASE_URL || CLAUDE_API_BASE;
  }

  /**
   * Get headers for Claude API requests
   */
  getHeaders() {
    return {
      'Content-Type': 'application/json',
      'x-api-key': this.apiKey,
      'anthropic-version': CLAUDE_API_VERSION
    };
  }

  /**
   * Send a messages request to Claude API
   * @param {Object} body - Request body
   * @returns {Promise<Object>} API response
   */
  async messages(body) {
    const response = await fetch(`${this.baseUrl}/v1/messages`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(body)
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new ClaudeError(
        error.error?.message || 'Claude API request failed',
        response.status,
        error.error?.type
      );
    }

    return response.json();
  }

  /**
   * Stream messages from Claude API
   * @param {Object} body - Request body
   * @returns {AsyncGenerator} Stream of events
   */
  async *streamMessages(body) {
    const response = await fetch(`${this.baseUrl}/v1/messages`, {
      method: 'POST',
      headers: {
        ...this.getHeaders(),
        'Accept': 'text/event-stream'
      },
      body: JSON.stringify({ ...body, stream: true })
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new ClaudeError(
        error.error?.message || 'Claude API stream request failed',
        response.status,
        error.error?.type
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
            yield JSON.parse(data);
          } catch (e) {
            // Skip invalid JSON
          }
        }
      }
    }
  }

  /**
   * List available Claude models
   * @returns {Array} List of available models
   */
  static getAvailableModels() {
    return [
      { id: 'claude-opus-4-5-20251101', name: 'Claude Opus 4.5', description: 'Most capable model' },
      { id: 'claude-sonnet-4-20250514', name: 'Claude Sonnet 4', description: 'Balanced performance' },
      { id: 'claude-3-5-sonnet-20241022', name: 'Claude 3.5 Sonnet', description: 'Fast and capable' },
      { id: 'claude-3-5-haiku-20241022', name: 'Claude 3.5 Haiku', description: 'Fastest model' },
      { id: 'claude-3-opus-20240229', name: 'Claude 3 Opus', description: 'Previous flagship' },
      { id: 'claude-3-sonnet-20240229', name: 'Claude 3 Sonnet', description: 'Previous balanced' },
      { id: 'claude-3-haiku-20240307', name: 'Claude 3 Haiku', description: 'Previous fast' }
    ];
  }
}

/**
 * Custom error class for Claude API errors
 */
export class ClaudeError extends Error {
  constructor(message, statusCode, type) {
    super(message);
    this.name = 'ClaudeError';
    this.statusCode = statusCode;
    this.type = type;
  }
}

export default ClaudeProvider;
