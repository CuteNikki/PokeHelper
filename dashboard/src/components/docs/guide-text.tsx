import { useLocale } from 'next-intl';
import { isValidElement } from 'react';
import type { Components } from 'react-markdown';

import { Commands, Definitions } from '@/components/docs/reference';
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

const COMPONENTS: Components = {
  pre: ({ children }) => {
    if (!isValidElement<{ className?: string; children?: string }>(children)) return null;
    const { className = '', children: content = '' } = children.props;
    return <Block kind={className.replace('language-', '')} content={content.trim()} />;
  },
};

export function GuideText({ text }: { text: string }) {
  return <Prose text={text} components={COMPONENTS} />;
}
