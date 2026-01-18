---
description: Set up Antigravity Auth for Claude Code with Claude and Gemini support
---

# Antigravity Auth Setup

Help the user set up Antigravity Auth to enable Claude and Gemini model access through Claude Code.

## Setup Steps

1. **Check Prerequisites**
   - Ensure Node.js 18+ is installed
   - Check if the user has API keys for Claude (Anthropic) and/or Gemini (Google)

2. **Install Dependencies**
   ```bash
   cd /path/to/antigravity-auth
   npm install
   ```

3. **Configure Environment**
   - Run the setup wizard: `npm run setup`
   - Or manually copy `.env.example` to `.env` and fill in the values

4. **Start Services**
   ```bash
   npm start
   ```

5. **Register a User**
   ```bash
   curl -X POST http://localhost:8081/auth/register \
     -H "Content-Type: application/json" \
     -d '{"email":"user@example.com","password":"your-password"}'
   ```

6. **Configure Claude Code**
   ```bash
   export ANTHROPIC_BASE_URL=http://localhost:8080
   export ANTHROPIC_API_KEY=<token-from-registration>
   ```

7. **Verify Setup**
   - Run Claude Code normally
   - Requests will now route through Antigravity Auth gateway

## Using Different Models

- **Claude models**: Use normally (claude-3-5-sonnet, claude-3-opus, etc.)
- **Gemini models**: Use gemini-prefixed models (gemini-1.5-pro, gemini-1.5-flash)

## Troubleshooting

- Check server logs for errors
- Verify API keys are correctly configured
- Ensure firewall allows local connections
