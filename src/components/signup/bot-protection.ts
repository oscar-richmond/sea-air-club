/**
 * Vercel BotID in the browser. `initBotId` wraps `window.fetch` so that POSTs to
 * /api/subscribe carry a challenge header; the server checks it (src/lib/signups/runtime.ts).
 * The challenge script is served from this site, so the Content-Security-Policy in
 * vercel.json doesn't need to change. Under `astro dev` BotID does nothing.
 */
import { initBotId } from 'botid/client/core';
import { createPostWithFallback } from './post-with-fallback';

// Kept before BotID wraps fetch, for the fallback.
const plainFetch = window.fetch.bind(window);

initBotId({ protect: [{ path: '/api/subscribe', method: 'POST' }] });

export const postSignup = createPostWithFallback({
  protectedFetch: (url, init) => window.fetch(url, init),
  plainFetch,
});
