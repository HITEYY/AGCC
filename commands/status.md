---
description: Check Antigravity Auth gateway and auth server status
---

# Check Antigravity Auth Status

Help the user check the status of their Antigravity Auth services.

## Health Check Commands

### Check Gateway Status
```bash
curl http://localhost:8080/health
```

### Check Auth Server Status
```bash
curl http://localhost:8081/health
```

### Verify Token
```bash
curl -H "Authorization: Bearer $ANTHROPIC_API_KEY" http://localhost:8081/auth/me
```

### List Available Models
```bash
curl -H "Authorization: Bearer $ANTHROPIC_API_KEY" http://localhost:8080/v1/models
```

## Expected Responses

### Healthy Gateway
```json
{
  "status": "healthy",
  "service": "antigravity-llm-gateway",
  "version": "1.0.0"
}
```

### Healthy Auth Server
```json
{
  "status": "healthy",
  "service": "antigravity-auth-server",
  "version": "1.0.0"
}
```

## Troubleshooting

- **Connection refused**: Services are not running. Start with `npm start`
- **401 Unauthorized**: Token is invalid or expired. Get a new token via `/auth/login`
- **403 Forbidden**: Your token doesn't have access to the requested provider
