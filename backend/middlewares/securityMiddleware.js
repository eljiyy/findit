// Lightweight Zero-Dependency Security Headers & Auth Rate-Limiter Middlewares

export function securityHeaders(_req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
}

/**
 * Zero-dependency in-memory rate limiter (default: max 10 requests per IP per 15 minutes).
 */
export function createAuthRateLimiter({
  windowMs = 15 * 60 * 1000,
  maxAttempts = 10,
  message = 'Terlalu banyak percobaan login. Silakan coba lagi dalam beberapa menit.',
} = {}) {
  const buckets = new Map();

  // Periodically prune expired IP buckets so memory never grows unbounded
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [ip, entry] of buckets.entries()) {
      if (now >= entry.resetAt) buckets.delete(ip);
    }
  }, Math.min(windowMs, 5 * 60 * 1000));
  if (typeof cleanupTimer.unref === 'function') cleanupTimer.unref();

  return function authRateLimiter(req, res, next) {
    const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    const ip = forwarded || req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();

    let entry = buckets.get(ip);
    if (!entry || now >= entry.resetAt) {
      entry = { count: 1, resetAt: now + windowMs };
      buckets.set(ip, entry);
      return next();
    }

    entry.count += 1;
    if (entry.count > maxAttempts) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({ ok: false, message });
    }

    return next();
  };
}
