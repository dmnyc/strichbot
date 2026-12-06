# StrichBot Security Documentation

## Overview

StrichBot implements multi-layer security to prevent unauthorized access, spam, and abuse of API endpoints while maintaining functionality for legitimate automated cron jobs and authorized testing.

## Security Features

### 1. Authentication Required

**Posting Endpoints** (`/api/post-stats`, `/api/weekly-nostr-post`, `/api/check-api-key`):
- **Authenticated requests** (cron secret or API key): Full access
- **Unauthenticated requests**: HTTP 401 Unauthorized

**Read-only Endpoints** (`/api/version`):
- **No authentication required**

### 2. Authentication Methods

#### Cron Secret Authentication
- **Environment Variable**: `CRON_SECRET`
- **Header**: `Authorization: Bearer your-secret-here` (sent automatically by Vercel Cron); `X-Cron-Secret` is also accepted for manual testing
- **Purpose**: Authenticates legitimate Vercel cron jobs
- **Grants**: Access to posting endpoints

#### API Key Authentication
- **Environment Variables**: `API_KEY` or `ADMIN_TOKEN`
- **Header**: `X-API-Key: your-key-here`
- **Purpose**: Allows authorized manual testing (the admin panel uses `ADMIN_TOKEN`)
- **Grants**: Access to posting endpoints

### 3. Request Validation

#### HTTP Methods
- **Posting endpoints**: GET, POST only
- **Version endpoint**: GET only
- **Invalid methods**: HTTP 405 Method Not Allowed

#### User-Agent Filtering
**Blocked patterns**:
- Empty user agents
- Generic bots (`bot`, `crawler`, `spider`, `scraper`)
- Command-line tools (`curl`, `wget`, `python-requests`)
- Automated clients (`go-http-client`)

**Allowed patterns**:
- Web browsers (`mozilla`, `chrome`, `safari`, `firefox`, `edge`)
- Vercel infrastructure
- Testing tools (`postman`)

### 4. Security Headers

Applied to all responses:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `X-XSS-Protection: 1; mode=block`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';`

### 5. CORS Policy

**Strict Origin Control**:
- Production: `https://strichbot.vercel.app` only
- No wildcard (`*`) access
- Specific allowed headers: `Content-Type`, `X-Cron-Secret`, `X-API-Key`

## Environment Variables

### Required for Security

```bash
# Cron job authentication (recommended)
CRON_SECRET=your-secure-random-string

# Manual testing authentication (optional)
API_KEY=your-api-key-here
```

### Generation Recommendations

```bash
# Generate secure cron secret (32 characters)
openssl rand -hex 32

# Generate API key (40 characters)
openssl rand -base64 40
```

## Authentication Usage

### For Vercel Cron Jobs

No configuration needed: when `CRON_SECRET` is set, Vercel Cron sends it automatically as `Authorization: Bearer $CRON_SECRET` with every cron invocation.

### For Manual Testing

```bash
# Authenticated request
curl -H "X-API-Key: your-api-key" https://strichbot.vercel.app/api/post-stats

# Unauthenticated request (rejected with 401)
curl https://strichbot.vercel.app/api/post-stats
```

## Security Responses

### Unauthorized
```json
{
  "success": false,
  "error": "Unauthorized: Valid cron secret or API key required",
  "timestamp": "2025-09-21T17:00:00.000Z"
}
```

**Status**: `401 Unauthorized`

### Forbidden User Agent
```json
{
  "success": false,
  "error": "Forbidden: Suspicious user agent detected",
  "timestamp": "2025-09-21T17:00:00.000Z"
}
```

**Status**: `403 Forbidden`

### Method Not Allowed
```json
{
  "success": false,
  "error": "Method not allowed",
  "timestamp": "2025-09-21T17:00:00.000Z"
}
```

**Headers**:
- `Status: 405 Method Not Allowed`
- `Allow: GET, POST`

## Implementation Details

### IP Address Detection
**Priority order**:
1. `X-Forwarded-For` header (first IP)
2. `X-Real-IP` header
3. `req.connection.remoteAddress`
4. `req.socket.remoteAddress`
5. `'unknown'` fallback

### Performance Impact
- **Memory**: No per-request state (authentication is stateless)
- **CPU**: Minimal overhead (O(1) header comparisons)
- **Latency**: <1ms additional processing time

## Monitoring and Logs

### Security Events Logged
- Authentication status (authenticated)
- Blocked user agents
- Method violations

### Log Format
```
StrichBot v1.0.0+abc123: Starting [operation] (authenticated, IP: 192.168.1.1)
```

## Access Scenarios

### Legitimate Cron Jobs
- **Header**: `Authorization: Bearer` with valid `CRON_SECRET` (added by Vercel Cron)
- **Result**: Full access
- **Logging**: Marked as "authenticated"

### Authorized Testing
- **Header**: `X-API-Key` with valid key
- **Result**: Full access
- **Logging**: Marked as "authenticated"

### Unauthenticated Access
- **Result**: `401 Unauthorized` on posting endpoints; `/api/version` remains public

## Security Considerations

### Authentication Token Security
- **Storage**: Use Vercel environment variables only
- **Rotation**: Regenerate tokens periodically
- **Scope**: Cron secret should only be known to Vercel infrastructure

### DoS Protection
- **Layer**: Authentication prevents unauthorized posting; Vercel's platform-level protections cover the rest
- **Limitation**: `/api/version` is public and has no rate limiting
- **Recommendation**: Monitor Vercel function execution costs

## Future Enhancements

### Planned Improvements
1. **Redis Backend**: For distributed rate limiting across serverless instances
2. **Geo-blocking**: Block requests from specific countries/regions
3. **Reputation System**: Track and block repeat offenders
4. **Webhook Validation**: Verify requests come from specific sources
5. **CAPTCHA Integration**: For suspicious activity patterns

### Monitoring Integration
1. **Alerting**: Email/Slack notifications for security violations
2. **Analytics**: Dashboard for security metrics
3. **Threat Intelligence**: Integration with IP reputation services

## Compliance

This security implementation follows:
- **OWASP API Security Top 10**
- **Vercel Security Best Practices**
- **HTTP Security Headers Standards**

## Contact

For security concerns or questions:
- Review this documentation
- Check Vercel function logs
- Open GitHub issue for non-sensitive matters