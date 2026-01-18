#!/usr/bin/env node

/**
 * Antigravity Auth - Claude Code Plugin
 *
 * Main entry point for starting both auth server and LLM gateway
 */

import { config } from 'dotenv';
import { startGateway } from './gateway.js';
import { startAuthServer } from './auth-server.js';

config();

const GATEWAY_PORT = process.env.GATEWAY_PORT || 8080;
const AUTH_PORT = process.env.AUTH_PORT || 8081;

async function main() {
  console.log(`
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║         █████╗ ███╗   ██╗████████╗██╗ ██████╗               ║
║        ██╔══██╗████╗  ██║╚══██╔══╝██║██╔════╝               ║
║        ███████║██╔██╗ ██║   ██║   ██║██║  ███╗              ║
║        ██╔══██║██║╚██╗██║   ██║   ██║██║   ██║              ║
║        ██║  ██║██║ ╚████║   ██║   ██║╚██████╔╝              ║
║        ╚═╝  ╚═╝╚═╝  ╚═══╝   ╚═╝   ╚═╝ ╚═════╝               ║
║                                                              ║
║              GRAVITY  AUTH                                   ║
║                                                              ║
║        Claude Code Plugin for Multi-Model Access             ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
  `);

  try {
    // Start both servers
    await Promise.all([
      startAuthServer(AUTH_PORT),
      startGateway(GATEWAY_PORT)
    ]);

    console.log(`
╔══════════════════════════════════════════════════════════════╗
║  All services started successfully!                          ║
╠══════════════════════════════════════════════════════════════╣
║                                                              ║
║  To use with Claude Code, set these environment variables:   ║
║                                                              ║
║    export ANTHROPIC_BASE_URL=http://localhost:${GATEWAY_PORT}          ║
║    export ANTHROPIC_API_KEY=<your-token>                     ║
║                                                              ║
║  Get your token by calling:                                  ║
║    POST http://localhost:${AUTH_PORT}/auth/login                       ║
║    or                                                        ║
║    POST http://localhost:${AUTH_PORT}/auth/register                    ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
    `);

  } catch (error) {
    console.error('Failed to start services:', error);
    process.exit(1);
  }
}

// Handle shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down Antigravity Auth...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\nShutting down Antigravity Auth...');
  process.exit(0);
});

main();
