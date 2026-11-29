import { afterEach, expect, spyOn, test } from 'bun:test';

import { getActionGif, hasActionGif } from 'utility/actions/gifs';

const answer = (count: number) =>
  Response.json({
    results: Array.from({ length: count }, (_, index) => ({ url: `https://nekos.best/api/v2/hug/${index}.gif`, anime_name: `Anime ${index}` })),
  });

let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, 'fetch'>> | undefined;
afterEach(() => fetchSpy?.mockRestore());

test('gets GIFs in batches, so only the first use waits for nekos.best', async () => {
  fetchSpy = spyOn(globalThis, 'fetch').mockImplementation((() => Promise.resolve(answer(2))) as unknown as typeof fetch);

  expect(hasActionGif('batch')).toBe(false);
  const [first, second] = await Promise.all([getActionGif('batch'), getActionGif('batch')]);
  expect([first?.url, second?.url]).toEqual(['https://nekos.best/api/v2/hug/0.gif', 'https://nekos.best/api/v2/hug/1.gif']);
  expect(first?.anime).toBe('Anime 0');
  // Both waited for the same request
  expect(fetchSpy).toHaveBeenCalledTimes(1);
  expect(hasActionGif('batch')).toBe(false);

  await getActionGif('batch');
  expect(fetchSpy).toHaveBeenCalledTimes(2);
});

test('is null without throwing when nekos.best fails, and asks again next time', async () => {
  fetchSpy = spyOn(globalThis, 'fetch').mockImplementation((() => Promise.resolve(new Response('down', { status: 503 }))) as unknown as typeof fetch);
  expect(await getActionGif('down')).toBeNull();

  fetchSpy.mockImplementation((() => Promise.resolve(answer(1))) as unknown as typeof fetch);
  expect((await getActionGif('down'))?.url).toBe('https://nekos.best/api/v2/hug/0.gif');
});

test('leaves out results without a URL or anime', async () => {
  fetchSpy = spyOn(globalThis, 'fetch').mockImplementation((() =>
    Promise.resolve(
      Response.json({ results: [{ url: 42 }, { url: 'https://nekos.best/api/v2/hug/ok.gif', anime_name: 'Fine' }] }),
    )) as unknown as typeof fetch);
  expect(await getActionGif('partial')).toEqual({ url: 'https://nekos.best/api/v2/hug/ok.gif', anime: 'Fine' });
});
