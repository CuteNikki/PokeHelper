import { expect, test } from 'bun:test';
import { Collection, type TextChannel } from 'discord.js';

import { webhookIn } from 'utility/modmail/webhook';

/** A channel without webhooks, whose first tries to make one fail. */
function channelWith(id: string, failures = 0) {
  let made = 0;
  const channel = {
    id,
    client: { user: { id: 'bot' } },
    fetchWebhooks: () => Promise.resolve(new Collection()),
    createWebhook: () => (made++ < failures ? Promise.reject(new Error('No')) : Promise.resolve({ id: `hook-${made}` })),
  } as unknown as TextChannel;
  return { channel, made: () => made };
}

test('messages at the same time share one webhook', async () => {
  const { channel, made } = channelWith('busy');
  const found = await Promise.all([webhookIn(channel), webhookIn(channel)]);
  expect(found[0]).toBe(found[1]);
  await webhookIn(channel);
  expect(made()).toBe(1);
});

test('is tried again after it failed', async () => {
  const { channel, made } = channelWith('failing', 1);
  expect(webhookIn(channel)).rejects.toThrow('No');
  await Bun.sleep(0);
  expect((await webhookIn(channel)).id).toBe('hook-2');
  expect(made()).toBe(2);
});
