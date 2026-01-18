/**
 * Antigravity Auth - Authentication Module
 *
 * Handles authentication and token management for Claude and Gemini API access
 */

import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';

// Token storage (in production, use Redis or database)
const tokenStore = new Map();
const refreshTokenStore = new Map();

/**
 * Antigravity Auth Configuration
 */
export const AuthConfig = {
  jwtSecret: process.env.ANTIGRAVITY_JWT_SECRET || crypto.randomBytes(32).toString('hex'),
  accessTokenExpiry: '1h',
  refreshTokenExpiry: '7d',
  issuer: 'antigravity-auth',
  audience: 'claude-code-plugin'
};

/**
 * Supported providers
 */
export const Providers = {
  CLAUDE: 'claude',
  GEMINI: 'gemini'
};

/**
 * Generate access token for a user
 * @param {Object} user - User information
 * @param {string[]} providers - Allowed providers (claude, gemini)
 * @returns {Object} Access token and refresh token
 */
export function generateTokens(user, providers = [Providers.CLAUDE, Providers.GEMINI]) {
  const tokenId = uuidv4();

  const payload = {
    sub: user.id || uuidv4(),
    email: user.email,
    name: user.name,
    providers: providers,
    jti: tokenId,
    iss: AuthConfig.issuer,
    aud: AuthConfig.audience
  };

  const accessToken = jwt.sign(payload, AuthConfig.jwtSecret, {
    expiresIn: AuthConfig.accessTokenExpiry
  });

  const refreshToken = jwt.sign(
    { sub: payload.sub, jti: uuidv4(), type: 'refresh' },
    AuthConfig.jwtSecret,
    { expiresIn: AuthConfig.refreshTokenExpiry }
  );

  // Store tokens
  tokenStore.set(tokenId, {
    userId: payload.sub,
    providers,
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + 3600000) // 1 hour
  });

  refreshTokenStore.set(payload.sub, refreshToken);

  return {
    accessToken,
    refreshToken,
    expiresIn: 3600,
    tokenType: 'Bearer'
  };
}

/**
 * Verify and decode an access token
 * @param {string} token - JWT access token
 * @returns {Object|null} Decoded token payload or null if invalid
 */
export function verifyToken(token) {
  try {
    const decoded = jwt.verify(token, AuthConfig.jwtSecret, {
      issuer: AuthConfig.issuer,
      audience: AuthConfig.audience
    });

    // Check if token is in store (not revoked)
    if (!tokenStore.has(decoded.jti)) {
      return null;
    }

    return decoded;
  } catch (error) {
    return null;
  }
}

/**
 * Refresh an access token
 * @param {string} refreshToken - Refresh token
 * @returns {Object|null} New tokens or null if invalid
 */
export function refreshAccessToken(refreshToken) {
  try {
    const decoded = jwt.verify(refreshToken, AuthConfig.jwtSecret);

    if (decoded.type !== 'refresh') {
      return null;
    }

    const storedRefreshToken = refreshTokenStore.get(decoded.sub);
    if (storedRefreshToken !== refreshToken) {
      return null;
    }

    // Generate new tokens
    return generateTokens({ id: decoded.sub }, [Providers.CLAUDE, Providers.GEMINI]);
  } catch (error) {
    return null;
  }
}

/**
 * Revoke a token
 * @param {string} tokenId - Token ID to revoke
 */
export function revokeToken(tokenId) {
  tokenStore.delete(tokenId);
}

/**
 * Check if user has access to a specific provider
 * @param {Object} tokenPayload - Decoded token payload
 * @param {string} provider - Provider to check
 * @returns {boolean}
 */
export function hasProviderAccess(tokenPayload, provider) {
  return tokenPayload &&
         tokenPayload.providers &&
         tokenPayload.providers.includes(provider);
}

/**
 * Middleware for Express to verify authentication
 */
export function authMiddleware(req, res, next) {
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

  req.user = payload;
  next();
}

/**
 * Middleware to check provider access
 * @param {string} provider - Required provider
 */
export function requireProvider(provider) {
  return (req, res, next) => {
    if (!hasProviderAccess(req.user, provider)) {
      return res.status(403).json({
        error: 'Forbidden',
        message: `Access to ${provider} provider not allowed`
      });
    }
    next();
  };
}

export default {
  AuthConfig,
  Providers,
  generateTokens,
  verifyToken,
  refreshAccessToken,
  revokeToken,
  hasProviderAccess,
  authMiddleware,
  requireProvider
};
