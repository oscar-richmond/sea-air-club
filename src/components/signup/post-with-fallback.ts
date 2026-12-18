/**
 * Sends the sign-up through BotID's wrapped `fetch`, which first fetches a challenge
 * script from this site. If that script can't load, or takes too long, the sign-up is
 * sent again without it, so the bot check can never leave a visitor stuck on "Joining…".
 * Without the challenge the server holds the sign-up back (saved, but no welcome email),
 * which is the safe way round. Kept free of `window` so it can be unit tested.
 */

/** The challenge plus the sign-up itself normally take a second or two. */
export const CHALLENGE_TIMEOUT_MS = 10_000;

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export interface PostWithFallbackOptions {
  /** `window.fetch` after BotID has wrapped it. */
  protectedFetch: Fetch;
  /** `window.fetch` as it was before BotID wrapped it. */
  plainFetch: Fetch;
  timeoutMs?: number;
}

export function createPostWithFallback({
  protectedFetch,
  plainFetch,
  timeoutMs = CHALLENGE_TIMEOUT_MS,
}: PostWithFallbackOptions): Fetch {
  return async (url, init) => {
    const controller = new AbortController();
    const attempt = protectedFetch(url, { ...init, signal: controller.signal });
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timedOut = new Promise<'timeout'>((resolve) => {
      timer = setTimeout(() => resolve('timeout'), timeoutMs);
    });
    try {
      const first = await Promise.race([attempt, timedOut]);
      if (first !== 'timeout') return first;
    } catch {
      // The challenge script failed to load, or the request failed: try once more below.
    } finally {
      clearTimeout(timer);
    }
    // If the challenge turns up late, the aborted signal stops a second sign-up going out.
    controller.abort();
    attempt.catch(() => {});
    return plainFetch(url, init);
  };
}
