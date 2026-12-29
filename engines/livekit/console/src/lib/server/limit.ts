// Slows down password guessing: after 10 failed sign-ins from one address in 15 minutes,
// that address waits. Kept in memory; a restart clears it.
const WINDOW = 15 * 60 * 1000;
const MAX = 10;
const failures = new Map<string, number[]>();

const recent = (key: string) => (failures.get(key) ?? []).filter((t) => Date.now() - t < WINDOW);

export const tooManyFailures = (key: string) => recent(key).length >= MAX;
export const recordFailure = (key: string) => failures.set(key, [...recent(key), Date.now()]);
export const clearFailures = (key: string) => failures.delete(key);

/** The caller's address as the proxy in front of the console reports it. */
export const clientKey = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
