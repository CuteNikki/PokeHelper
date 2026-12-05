import { expect, test } from 'bun:test';

import { highlightCode } from '../../../src/scripts/preview/highlight';

test('code is coloured with the same tags as on Discord', async () => {
  // Copied from a real Discord message with ```js
  expect(await highlightCode('<code class="block" data-language="js">const x = 1;</code>')).toBe(
    '<code class="block language-javascript"><a-k>const</a-k> <a-v>x</a-v> <a-o>=</a-o> <a-n>1</a-n><a-p>;</a-p></code>',
  );
});

test('code in an unknown language, or without one, stays plain', async () => {
  const html = '<code class="block" data-language="brainfreeze">a &lt; b</code><code class="block">c</code>';
  expect(await highlightCode(html)).toBe(html);
});

test('escaped characters are highlighted as the characters they stand for', async () => {
  expect(await highlightCode('<code class="block" data-language="json">{&quot;a&quot;: &quot;&lt;b&gt;&quot;}</code>')).toBe(
    '<code class="block language-json">{<a-s>&quot;a&quot;</a-s>: <a-s>&quot;&lt;b&gt;&quot;</a-s>}</code>',
  );
});
