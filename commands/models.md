---
description: List available models through Antigravity Auth gateway
---

# List Available Models

Show the user all available models through the Antigravity Auth gateway.

## Claude Models (via Anthropic API)

| Model ID | Name | Description |
|----------|------|-------------|
| claude-opus-4-5-20251101 | Claude Opus 4.5 | Most capable model |
| claude-sonnet-4-20250514 | Claude Sonnet 4 | Balanced performance |
| claude-3-5-sonnet-20241022 | Claude 3.5 Sonnet | Fast and capable |
| claude-3-5-haiku-20241022 | Claude 3.5 Haiku | Fastest model |
| claude-3-opus-20240229 | Claude 3 Opus | Previous flagship |
| claude-3-sonnet-20240229 | Claude 3 Sonnet | Previous balanced |
| claude-3-haiku-20240307 | Claude 3 Haiku | Previous fast |

## Gemini Models (via Google API)

| Model ID | Name | Description |
|----------|------|-------------|
| gemini-2.0-flash-exp | Gemini 2.0 Flash | Latest experimental model |
| gemini-1.5-pro | Gemini 1.5 Pro | Most capable Gemini model |
| gemini-1.5-flash | Gemini 1.5 Flash | Fast and efficient |
| gemini-1.0-pro | Gemini 1.0 Pro | Previous generation |

## Model Mapping

When using Claude Code with Gemini models, the gateway automatically maps model names:

- claude-opus-4-5-* → gemini-2.0-flash-exp
- claude-sonnet-* → gemini-1.5-pro
- claude-3-5-sonnet-* → gemini-1.5-pro
- claude-3-5-haiku-* → gemini-1.5-flash
- claude-3-haiku-* → gemini-1.5-flash

## Usage

To use a specific model, ensure you have access to that provider in your token.

Check your available models:
```bash
curl -H "Authorization: Bearer $TOKEN" http://localhost:8080/v1/models
```
