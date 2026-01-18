#!/bin/bash

# Antigravity Auth - API Key Helper for Claude Code
#
# This script is used by Claude Code to dynamically fetch API keys
# from the Antigravity Auth server.
#
# Usage:
#   1. Configure this script in Claude Code settings:
#      { "apiKeyHelper": "/path/to/get-api-key.sh" }
#
#   2. Set environment variables:
#      export ANTIGRAVITY_AUTH_URL=http://localhost:8081
#      export ANTIGRAVITY_EMAIL=your@email.com
#      export ANTIGRAVITY_PASSWORD=your-password

set -e

# Configuration
AUTH_URL="${ANTIGRAVITY_AUTH_URL:-http://localhost:8081}"
TOKEN_FILE="${HOME}/.antigravity-token"

# Check if we have a stored token
if [ -f "$TOKEN_FILE" ]; then
    STORED_TOKEN=$(cat "$TOKEN_FILE")

    # Verify token is still valid
    VERIFY_RESULT=$(curl -s -o /dev/null -w "%{http_code}" \
        -H "Authorization: Bearer $STORED_TOKEN" \
        "$AUTH_URL/auth/me" 2>/dev/null)

    if [ "$VERIFY_RESULT" = "200" ]; then
        echo "$STORED_TOKEN"
        exit 0
    fi
fi

# Token is invalid or doesn't exist, get a new one
if [ -z "$ANTIGRAVITY_EMAIL" ] || [ -z "$ANTIGRAVITY_PASSWORD" ]; then
    echo "Error: ANTIGRAVITY_EMAIL and ANTIGRAVITY_PASSWORD must be set" >&2
    exit 1
fi

# Login and get new token
RESPONSE=$(curl -s -X POST "$AUTH_URL/auth/login" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"$ANTIGRAVITY_EMAIL\",\"password\":\"$ANTIGRAVITY_PASSWORD\"}")

# Extract access token
ACCESS_TOKEN=$(echo "$RESPONSE" | grep -o '"accessToken":"[^"]*"' | cut -d'"' -f4)

if [ -z "$ACCESS_TOKEN" ]; then
    echo "Error: Failed to get access token" >&2
    echo "Response: $RESPONSE" >&2
    exit 1
fi

# Store token for future use
echo "$ACCESS_TOKEN" > "$TOKEN_FILE"
chmod 600 "$TOKEN_FILE"

echo "$ACCESS_TOKEN"
