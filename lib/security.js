/**
 * Security middleware for StrichBot API endpoints
 * Provides authentication and request validation
 */

/**
 * Validate cron secret for automated requests
 * Vercel Cron sends the secret as `Authorization: Bearer <CRON_SECRET>`;
 * `X-Cron-Secret` is also accepted for manual testing.
 * @param {Object} req - Request object
 * @returns {boolean} Whether request is from legitimate cron job
 */
function validateCronSecret(req) {
  const cronSecret = process.env.CRON_SECRET;

  // If no cron secret is set, skip validation (backward compatibility)
  if (!cronSecret) {
    return true;
  }

  const authHeader = req.headers.authorization;
  const bearerToken = typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
    ? authHeader.slice('Bearer '.length)
    : undefined;

  const providedSecret = req.headers['x-cron-secret'] || bearerToken;
  return providedSecret === cronSecret;
}

/**
 * Validate API key for authorized manual testing
 * The admin panel authenticates with ADMIN_TOKEN, which is accepted as an API key.
 * @param {Object} req - Request object
 * @returns {boolean} Whether request has valid API key
 */
function validateApiKey(req) {
  const providedKey = req.headers['x-api-key'];

  if (!providedKey) {
    return false;
  }

  return [process.env.API_KEY, process.env.ADMIN_TOKEN].some(key => key && providedKey === key);
}

/**
 * Get client IP address from request
 * @param {Object} req - Request object
 * @returns {string} Client IP address
 */
function getClientIp(req) {
  // Vercel provides client IP in x-forwarded-for header
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }

  // Fallback to other headers
  return req.headers['x-real-ip'] ||
         req.connection?.remoteAddress ||
         req.socket?.remoteAddress ||
         'unknown';
}

/**
 * Validate request method
 * @param {Object} req - Request object
 * @param {Array} allowedMethods - Array of allowed HTTP methods
 * @returns {boolean} Whether method is allowed
 */
function validateMethod(req, allowedMethods = ['GET', 'POST']) {
  return allowedMethods.includes(req.method);
}

/**
 * Validate User-Agent header to block suspicious bots
 * @param {Object} req - Request object
 * @returns {boolean} Whether User-Agent is acceptable
 */
function validateUserAgent(req) {
  const userAgent = req.headers['user-agent'] || '';

  // Block empty or suspicious user agents
  const suspiciousPatterns = [
    /^$/,                    // Empty user agent
    /bot/i,                  // Generic bots
    /crawler/i,              // Crawlers
    /spider/i,               // Spiders
    /scraper/i,              // Scrapers
    /curl\/[0-9]/,           // Basic curl (allow browsers with curl)
    /wget/i,                 // Wget
    /python-requests/i,      // Python requests library
    /go-http-client/i,       // Go HTTP client
  ];

  // Allow legitimate browsers and tools
  const allowedPatterns = [
    /mozilla/i,              // Browsers
    /chrome/i,               // Chrome
    /safari/i,               // Safari
    /firefox/i,              // Firefox
    /edge/i,                 // Edge
    /vercel/i,               // Vercel infrastructure
    /postman/i,              // Postman for testing
  ];

  // Check if user agent is explicitly allowed
  if (allowedPatterns.some(pattern => pattern.test(userAgent))) {
    return true;
  }

  // Check if user agent is suspicious
  if (suspiciousPatterns.some(pattern => pattern.test(userAgent))) {
    return false;
  }

  // Allow unknown user agents that don't match suspicious patterns
  return true;
}

/**
 * Security middleware for API endpoints
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 * @param {Object} options - Security options
 * @returns {Object} Security check result
 */
function securityMiddleware(req, res, options = {}) {
  const {
    allowedMethods = ['GET', 'POST'],
    requireAuth = true         // Require either cron secret or API key
  } = options;

  // Get client IP
  const clientIp = getClientIp(req);

  // Validate HTTP method
  if (!validateMethod(req, allowedMethods)) {
    return {
      allowed: false,
      status: 405,
      error: 'Method not allowed',
      headers: {
        'Allow': allowedMethods.join(', ')
      }
    };
  }

  // Validate User-Agent
  if (!validateUserAgent(req)) {
    return {
      allowed: false,
      status: 403,
      error: 'Forbidden: Suspicious user agent detected'
    };
  }

  // Check authentication
  const authenticated = validateCronSecret(req) || validateApiKey(req);

  if (requireAuth && !authenticated) {
    return {
      allowed: false,
      status: 401,
      error: 'Unauthorized: Valid cron secret or API key required'
    };
  }

  // Security check passed
  return {
    allowed: true,
    clientIp,
    authenticated
  };
}

/**
 * Security headers for all responses
 * @param {Object} res - Response object
 */
function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';");
}

export {
  securityMiddleware,
  setSecurityHeaders,
  validateCronSecret,
  validateApiKey,
  getClientIp,
  validateMethod,
  validateUserAgent
};
