import { describe, expect, it, vi } from 'vitest';
import { createPostWithFallback } from '../../src/components/signup/post-with-fallback';

const URL = 'https://seaairclub.co.uk/api/subscribe';
const INIT: RequestInit = { method: 'POST', body: '{}' };
const ok = (label: string) => new Response(label, { status: 200 });

describe('sending the sign-up with the BotID challenge', () => {
  it('uses the protected fetch when the challenge works', async () => {
    const protectedFetch = vi.fn(async () => ok('protected'));
    const plainFetch = vi.fn(async () => ok('plain'));
    const post = createPostWithFallback({ protectedFetch, plainFetch });
    expect(await (await post(URL, INIT)).text()).toBe('protected');
    expect(plainFetch).not.toHaveBeenCalled();
    expect(protectedFetch).toHaveBeenCalledWith(
      URL,
      expect.objectContaining({ method: 'POST', body: '{}' }),
    );
  });

  it('sends without the challenge when the challenge script fails to load', async () => {
    const protectedFetch = vi.fn(async (): Promise<Response> => {
      throw new Error('Error loading script');
    });
    const plainFetch = vi.fn(async () => ok('plain'));
    const post = createPostWithFallback({ protectedFetch, plainFetch });
    expect(await (await post(URL, INIT)).text()).toBe('plain');
    expect(plainFetch).toHaveBeenCalledWith(URL, INIT);
  });

  it('sends without the challenge when it hangs, and cancels the late one', async () => {
    let lateSignal: AbortSignal | undefined;
    const protectedFetch = vi.fn((_url: string, init: RequestInit) => {
      lateSignal = init.signal ?? undefined;
      return new Promise<Response>(() => {});
    });
    const plainFetch = vi.fn(async () => ok('plain'));
    const post = createPostWithFallback({ protectedFetch, plainFetch, timeoutMs: 20 });
    expect(await (await post(URL, INIT)).text()).toBe('plain');
    expect(lateSignal?.aborted).toBe(true);
  });

  it('passes a network failure on when the plain send fails too', async () => {
    const offline = async (): Promise<Response> => {
      throw new TypeError('Failed to fetch');
    };
    const post = createPostWithFallback({ protectedFetch: offline, plainFetch: offline });
    await expect(post(URL, INIT)).rejects.toThrow('Failed to fetch');
  });
});
