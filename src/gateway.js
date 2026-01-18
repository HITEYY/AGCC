/**
 * Antigravity LLM Gateway
 *
 * A proxy server that handles authentication and routes requests
 * to Claude or Gemini APIs based on configuration
 */

import express from 'express';
import cors from 'cors';
import { config } from 'dotenv';
import { authMiddleware, requireProvider, Providers, verifyToken } from './auth.js';
import ClaudeProvider from './providers/claude.js';
import GeminiProvider from './providers/gemini.js';

config();

const app = express();
const PORT = process.env.GATEWAY_PORT || 8080;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Request logging
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path} - ${res.statusCode} (${duration}ms)`);
  });
  next();
});

/**
 * Health check endpoint
 */
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'antigravity-llm-gateway',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

/**
 * List available models
 */
app.get('/v1/models', authMiddleware, (req, res) => {
  const models = [];

  if (req.user.providers.includes(Providers.CLAUDE)) {
    models.push(...ClaudeProvider.getAvailableModels().map(m => ({
      ...m,
      provider: 'claude'
    })));
  }

  if (req.user.providers.includes(Providers.GEMINI)) {
    models.push(...GeminiProvider.getAvailableModels().map(m => ({
      ...m,
      provider: 'gemini'
    })));
  }

  res.json({
    object: 'list',
    data: models
  });
});

/**
 * Claude Messages API endpoint (Claude-compatible)
 */
app.post('/v1/messages', authMiddleware, async (req, res) => {
  try {
    const { model, stream } = req.body;
    const provider = getProviderForModel(model);

    // Check provider access
    if (!req.user.providers.includes(provider)) {
      return res.status(403).json({
        error: {
          type: 'forbidden',
          message: `Access to ${provider} provider not allowed for this user`
        }
      });
    }

    if (provider === Providers.CLAUDE) {
      await handleClaudeRequest(req, res, stream);
    } else if (provider === Providers.GEMINI) {
      await handleGeminiRequest(req, res, stream);
    } else {
      res.status(400).json({
        error: {
          type: 'invalid_request',
          message: `Unknown model: ${model}`
        }
      });
    }
  } catch (error) {
    console.error('Gateway error:', error);
    res.status(error.statusCode || 500).json({
      error: {
        type: error.type || 'internal_error',
        message: error.message || 'Internal server error'
      }
    });
  }
});

/**
 * Handle Claude API requests
 */
async function handleClaudeRequest(req, res, stream) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error('ANTHROPIC_API_KEY not configured');
  }

  const claude = new ClaudeProvider(apiKey);

  if (stream) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    try {
      for await (const event of claude.streamMessages(req.body)) {
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      }
      res.write('data: [DONE]\n\n');
      res.end();
    } catch (error) {
      res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`);
      res.end();
    }
  } else {
    const response = await claude.messages(req.body);
    res.json(response);
  }
}

/**
 * Handle Gemini API requests
 */
async function handleGeminiRequest(req, res, stream) {
  const apiKey = process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    throw new Error('GOOGLE_API_KEY not configured');
  }

  const gemini = new GeminiProvider(apiKey);

  if (stream) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    try {
      // Send initial message event
      res.write(`data: ${JSON.stringify({
        type: 'message_start',
        message: {
          id: `msg_${Date.now()}`,
          type: 'message',
          role: 'assistant',
          model: req.body.model,
          content: []
        }
      })}\n\n`);

      // Send content block start
      res.write(`data: ${JSON.stringify({
        type: 'content_block_start',
        index: 0,
        content_block: { type: 'text', text: '' }
      })}\n\n`);

      for await (const event of gemini.streamContent(req.body)) {
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      }

      // Send content block stop
      res.write(`data: ${JSON.stringify({
        type: 'content_block_stop',
        index: 0
      })}\n\n`);

      // Send message delta and stop
      res.write(`data: ${JSON.stringify({
        type: 'message_delta',
        delta: { stop_reason: 'end_turn' },
        usage: { output_tokens: 0 }
      })}\n\n`);

      res.write(`data: ${JSON.stringify({ type: 'message_stop' })}\n\n`);
      res.end();
    } catch (error) {
      res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`);
      res.end();
    }
  } else {
    const response = await gemini.generateContent(req.body);
    res.json(response);
  }
}

/**
 * Determine which provider to use based on model name
 */
function getProviderForModel(model) {
  if (!model) return Providers.CLAUDE;

  // Explicit Gemini models
  if (model.startsWith('gemini')) {
    return Providers.GEMINI;
  }

  // Check for routing prefix
  if (model.startsWith('gemini:')) {
    return Providers.GEMINI;
  }

  // Default to Claude for claude-* models
  if (model.startsWith('claude')) {
    return Providers.CLAUDE;
  }

  // Check environment variable for default provider
  const defaultProvider = process.env.DEFAULT_PROVIDER || 'claude';
  return defaultProvider === 'gemini' ? Providers.GEMINI : Providers.CLAUDE;
}

/**
 * Error handling middleware
 */
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: {
      type: 'internal_error',
      message: 'An unexpected error occurred'
    }
  });
});

/**
 * Start the gateway server
 */
export function startGateway(port = PORT) {
  return new Promise((resolve) => {
    const server = app.listen(port, () => {
      console.log(`
╔══════════════════════════════════════════════════════════════╗
║           Antigravity LLM Gateway v1.0.0                     ║
╠══════════════════════════════════════════════════════════════╣
║  Status: Running                                             ║
║  Port: ${String(port).padEnd(54)}║
║  Endpoints:                                                  ║
║    - GET  /health     Health check                           ║
║    - GET  /v1/models  List available models                  ║
║    - POST /v1/messages Chat completions                      ║
╚══════════════════════════════════════════════════════════════╝
      `);
      resolve(server);
    });
  });
}

// Start server if run directly
if (import.meta.url === `file://${process.argv[1]}`) {
  startGateway();
}

export default app;
