/**
 * Counts failed attempts in a sliding window, per visitor and in total.
 * The total catches guessing spread over many addresses, or faked ones.
 * Kept in memory: a restart forgets it, which is fine for a single web process.
 */
export function createThrottle({ perKey, total, windowMs, now = Date.now }: { perKey: number; total: number; windowMs: number; now?: () => number }) {
  let failures: { key: string; at: number }[] = [];

  const recent = () => (failures = failures.filter((f) => now() - f.at < windowMs));

  return {
    /** Milliseconds until this visitor may try again, 0 when they may try now. */
    waitMs(key: string): number {
      const all = recent();
      const mine = all.filter((f) => f.key === key);
      const until = (list: typeof all, limit: number) =>
        list.length >= limit ? list[list.length - limit].at + windowMs - now() : 0;
      return Math.max(until(mine, perKey), until(all, total));
    },
    fail(key: string): void {
      recent().push({ key, at: now() });
    },
    clear(key: string): void {
      failures = failures.filter((f) => f.key !== key);
    },
  };
}
