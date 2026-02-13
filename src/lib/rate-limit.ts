// Rate limiter simple en memoria (para producción usar Redis)

type RateLimitEntry = {
  count: number;
  resetAt: number;
};

const store = new Map<string, RateLimitEntry>();

// Limpiar entradas expiradas cada 5 minutos
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of store.entries()) {
      if (entry.resetAt < now) {
        store.delete(key);
      }
    }
  }, 5 * 60 * 1000);
}

type RateLimitConfig = {
  /** Máximo de requests permitidos en la ventana */
  maxRequests: number;
  /** Duración de la ventana en milisegundos */
  windowMs: number;
};

export const RATE_LIMITS = {
  chat: { maxRequests: 30, windowMs: 60 * 1000 } as RateLimitConfig,
  startIntake: { maxRequests: 5, windowMs: 60 * 1000 } as RateLimitConfig,
  upload: { maxRequests: 10, windowMs: 60 * 1000 } as RateLimitConfig,
  login: { maxRequests: 5, windowMs: 5 * 60 * 1000 } as RateLimitConfig,
};

/**
 * Verifica si un request excede el rate limit.
 * @returns true si el request es permitido, false si excede el límite.
 */
export function checkRateLimit(
  identifier: string,
  config: RateLimitConfig
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const entry = store.get(identifier);

  if (!entry || entry.resetAt < now) {
    store.set(identifier, { count: 1, resetAt: now + config.windowMs });
    return { allowed: true, remaining: config.maxRequests - 1, resetAt: now + config.windowMs };
  }

  if (entry.count >= config.maxRequests) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt };
  }

  entry.count++;
  return { allowed: true, remaining: config.maxRequests - entry.count, resetAt: entry.resetAt };
}

/**
 * Obtiene el identificador para rate limiting desde headers.
 */
export function getRateLimitKey(request: Request, prefix: string): string {
  const forwarded = request.headers.get('x-forwarded-for');
  const ip = forwarded?.split(',')[0]?.trim() || 'unknown';
  return `${prefix}:${ip}`;
}
