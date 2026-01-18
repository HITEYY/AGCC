/**
 * Antigravity Auth Server
 *
 * Authentication server for generating and managing access tokens
 */

import express from 'express';
import cors from 'cors';
import { config } from 'dotenv';
import {
  generateTokens,
  verifyToken,
  refreshAccessToken,
  revokeToken,
  Providers
} from './auth.js';

config();

const app = express();
const PORT = process.env.AUTH_PORT || 8081;

// Middleware
app.use(cors());
app.use(express.json());

// Simple user store (in production, use a database)
const users = new Map();

/**
 * Health check
 */
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'antigravity-auth-server',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

/**
 * Register a new user
 */
app.post('/auth/register', (req, res) => {
  const { email, name, password, providers } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      error: 'Bad Request',
      message: 'Email and password are required'
    });
  }

  if (users.has(email)) {
    return res.status(409).json({
      error: 'Conflict',
      message: 'User already exists'
    });
  }

  const user = {
    id: `user_${Date.now()}`,
    email,
    name: name || email.split('@')[0],
    password, // In production, hash this!
    providers: providers || [Providers.CLAUDE, Providers.GEMINI],
    createdAt: new Date()
  };

  users.set(email, user);

  const tokens = generateTokens(user, user.providers);

  res.status(201).json({
    message: 'User registered successfully',
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      providers: user.providers
    },
    ...tokens
  });
});

/**
 * Login and get access token
 */
app.post('/auth/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      error: 'Bad Request',
      message: 'Email and password are required'
    });
  }

  const user = users.get(email);

  if (!user || user.password !== password) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid email or password'
    });
  }

  const tokens = generateTokens(user, user.providers);

  res.json({
    message: 'Login successful',
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      providers: user.providers
    },
    ...tokens
  });
});

/**
 * Refresh access token
 */
app.post('/auth/refresh', (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(400).json({
      error: 'Bad Request',
      message: 'Refresh token is required'
    });
  }

  const tokens = refreshAccessToken(refreshToken);

  if (!tokens) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid or expired refresh token'
    });
  }

  res.json({
    message: 'Token refreshed successfully',
    ...tokens
  });
});

/**
 * Verify token and get user info
 */
app.get('/auth/me', (req, res) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Missing or invalid authorization header'
    });
  }

  const token = authHeader.substring(7);
  const payload = verifyToken(token);

  if (!payload) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid or expired token'
    });
  }

  res.json({
    user: {
      id: payload.sub,
      email: payload.email,
      name: payload.name,
      providers: payload.providers
    },
    token: {
      issuedAt: new Date(payload.iat * 1000),
      expiresAt: new Date(payload.exp * 1000)
    }
  });
});

/**
 * Logout / Revoke token
 */
app.post('/auth/logout', (req, res) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Missing or invalid authorization header'
    });
  }

  const token = authHeader.substring(7);
  const payload = verifyToken(token);

  if (payload) {
    revokeToken(payload.jti);
  }

  res.json({
    message: 'Logged out successfully'
  });
});

/**
 * Generate API key for Claude Code integration
 * This endpoint creates a long-lived token for use with Claude Code
 */
app.post('/auth/api-key', (req, res) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Missing or invalid authorization header'
    });
  }

  const token = authHeader.substring(7);
  const payload = verifyToken(token);

  if (!payload) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid or expired token'
    });
  }

  // Generate a new token with longer expiry for API usage
  const apiTokens = generateTokens(
    { id: payload.sub, email: payload.email, name: payload.name },
    payload.providers
  );

  res.json({
    message: 'API key generated successfully',
    apiKey: apiTokens.accessToken,
    expiresIn: apiTokens.expiresIn,
    usage: {
      gateway: `Set ANTHROPIC_BASE_URL to your gateway URL`,
      apiKey: `Use this token as your API key in Claude Code`,
      providers: payload.providers
    }
  });
});

/**
 * Start the auth server
 */
export function startAuthServer(port = PORT) {
  return new Promise((resolve) => {
    const server = app.listen(port, () => {
      console.log(`
╔══════════════════════════════════════════════════════════════╗
║           Antigravity Auth Server v1.0.0                     ║
╠══════════════════════════════════════════════════════════════╣
║  Status: Running                                             ║
║  Port: ${String(port).padEnd(54)}║
║  Endpoints:                                                  ║
║    - GET  /health        Health check                        ║
║    - POST /auth/register Register new user                   ║
║    - POST /auth/login    Login and get token                 ║
║    - POST /auth/refresh  Refresh access token                ║
║    - GET  /auth/me       Get current user info               ║
║    - POST /auth/logout   Logout and revoke token             ║
║    - POST /auth/api-key  Generate API key for Claude Code    ║
╚══════════════════════════════════════════════════════════════╝
      `);
      resolve(server);
    });
  });
}

// Start server if run directly
if (import.meta.url === `file://${process.argv[1]}`) {
  startAuthServer();
}

export default app;
