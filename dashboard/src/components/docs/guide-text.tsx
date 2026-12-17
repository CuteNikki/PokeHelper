import { useLocale } from 'next-intl';
import { isValidElement } from 'react';
import type { Components } from 'react-markdown';

import { Commands, Definitions } from '@/components/docs/reference';
import { GuideVideo } from '@/components/docs/guide-video';
import { DiscordView } from '@/components/site/discord-view';
import type { DiscordViewName } from '@/lib/discord-messages';
import { Prose } from '@/components/site/prose';
import { referenceIn } from '@/lib/reference';

/**
 * What guides take from the bot itself, written as code blocks: `settings` with where they are, `commands` with a category and maybe
 * which of them, `placeholders` and `styles`.
 */
function Block({ kind, content }: { kind: string; content: string }) {
  const reference = referenceIn(useLocale());
  switch (kind) {
    case 'settings': {
      const entries = reference.settings[content];
      if (!entries) throw new Error(`The bot has no settings at ${content}`);
      return <Definitions entries={entries} />;
    }
    case 'commands': {
      const [category, names] = content.split(':');
      return <Commands category={category} names={names?.split(',').map((name) => name.trim())} />;
    }
    case 'placeholders':
      return <Definitions entries={reference.placeholders} code />;
    case 'styles':
      return <Definitions entries={reference.dateStyles} code />;
    default:
      throw new Error(`There's no block called ${kind}`);
  }
}

/**
 * How guides show the bot's real messages and the recorded guides of the dashboard, written like a picture:
 * `![The welcome message](discord/welcome)` or `![Setting up welcome messages](guide/welcome)`.
 */
const PICTURE = 'discord/';
const VIDEO = 'guide/';

const COMPONENTS: Components = {
  img: ({ src, alt = '' }) => {
    if (typeof src === 'string' && src.startsWith(VIDEO)) {
      // Read while the site runs, as they're kept apart from it, or else in public/guides
      return (
        <GuideVideo
          base={process.env.GUIDES_URL ?? '/guides'}
          name={src.slice(VIDEO.length)}
          label={alt}
          className='mt-6 rounded-2xl border shadow-lg shadow-primary/5 dark:shadow-black/30'
        />
      );
    }
    if (typeof src !== 'string' || !src.startsWith(PICTURE)) throw new Error(`Guides only show the bot's messages, not ${String(src)}`);
    return (
      <DiscordView
        name={src.slice(PICTURE.length) as DiscordViewName}
        label={alt}
        className='mt-6 max-w-140 overflow-hidden rounded-2xl border shadow-lg shadow-primary/5 dark:shadow-black/30'
      />
    );
  },
  // The bot's messages stand on their own, not in a paragraph
  p: ({ node, children }) => {
    const only = node?.children.length === 1 ? node.children[0] : undefined;
    return only?.type === 'element' && only.tagName === 'img' ? children : <p className='mt-4'>{children}</p>;
  },
  pre: ({ children }) => {
    if (!isValidElement<{ className?: string; children?: string }>(children)) return null;
    const { className = '', children: content = '' } = children.props;
    return <Block kind={className.replace('language-', '')} content={content.trim()} />;
  },
};

export function GuideText({ text }: { text: string }) {
  return <Prose text={text} components={COMPONENTS} />;
}
