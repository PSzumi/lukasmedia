const attempts = new Map<string, number[]>();

/** Clear all rate-limit state (for testing). */
export function resetRateLimit() {
  attempts.clear();
}

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 60_000; // 1 minute

export function checkRateLimit(key: string): { allowed: boolean; retryAfterMs?: number } {
  const now = Date.now();
  const timestamps = attempts.get(key) ?? [];

  // Remove expired timestamps
  const recent = timestamps.filter(t => now - t < WINDOW_MS);

  if (recent.length >= MAX_ATTEMPTS) {
    const oldestInWindow = recent[0];
    const retryAfterMs = WINDOW_MS - (now - oldestInWindow);
    return { allowed: false, retryAfterMs };
  }

  recent.push(now);
  attempts.set(key, recent);

  // Periodic cleanup: remove keys with no recent attempts
  if (attempts.size > 10_000) {
    attempts.forEach((v, k) => {
      if (v.every(t => now - t >= WINDOW_MS)) {
        attempts.delete(k);
      }
    });
  }

  return { allowed: true };
}
