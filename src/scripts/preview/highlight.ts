import { readFileSync } from 'node:fs';

import { highlight, normalizeLanguage, setConfig } from '@arborium/arborium';

/**
 * Colours code blocks like Discord does, with the same highlighter (arborium). Its grammars are dev dependencies
 * (`@arborium/<language>`); a language without one stays plain, as it would on Discord for an unknown language.
 */

const localFile = (specifier: string) => readFileSync(new URL(import.meta.resolve(specifier)));

// arborium loads its host and grammars from a CDN by default; these load them from node_modules instead
setConfig({
  logger: { debug: () => undefined, warn: console.warn, error: console.error },
  resolveHostJs: () => import('@arborium/arborium/arborium_host.js'),
  resolveHostWasm: () => localFile('@arborium/arborium/arborium_host_bg.wasm'),
  resolveJs: ({ language }) => import(`@arborium/${language}/grammar.js`),
  resolveWasm: ({ language }) => localFile(`@arborium/${language}/grammar_bg.wasm`),
});

const installed = (language: string) => {
  try {
    import.meta.resolve(`@arborium/${language}/grammar.js`);
    return true;
  } catch {
    return false;
  }
};

const unescapeHtml = (text: string) => text.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&');

const CODE_BLOCK = /<code class="block" data-language="([^"]+)">([\s\S]*?)<\/code>/g;

/** The page's code blocks with a language, like ```js, coloured with Discord's tags (`<a-k>` for keywords and so on). */
export async function highlightCode(html: string): Promise<string> {
  const blocks = [...html.matchAll(CODE_BLOCK)];
  const coloured = await Promise.all(
    blocks.map(async ([whole, name, code]) => {
      const language = normalizeLanguage(name!);
      if (!installed(language)) return whole;
      return `<code class="block language-${language}">${await highlight(language, unescapeHtml(code!))}</code>`;
    }),
  );
  let index = 0;
  return html.replace(CODE_BLOCK, () => coloured[index++]!);
}
