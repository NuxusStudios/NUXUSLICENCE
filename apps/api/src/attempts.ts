/**
 * Limits guesses against one account (password, PIN, codes) wherever they come
 * from; the per-address rate limit alone does not stop a spread-out attack.
 * Each try is counted before the slow check runs, so sending many at once
 * doesn't get extra guesses.
 */
export class AttemptLimiter {
  private tries = new Map<string, { count: number; until: number }>();

  constructor(
    private max: number,
    private windowMs: number,
  ) {}

  /** Count a try. False when the limit is already used up. */
  allow(key: string, now = Date.now()): boolean {
    if (this.tries.size > 10_000) this.prune(now);
    const entry = this.tries.get(key);
    if (!entry || entry.until <= now) {
      this.tries.set(key, { count: 1, until: now + this.windowMs });
      return true;
    }
    if (entry.count >= this.max) return false;
    entry.count++;
    return true;
  }

  /** The right answer was given: start again from zero. */
  reset(key: string): void {
    this.tries.delete(key);
  }

  private prune(now: number) {
    for (const [key, entry] of this.tries) if (entry.until <= now) this.tries.delete(key);
  }
}
