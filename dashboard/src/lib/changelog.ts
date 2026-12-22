import { plain } from '@/lib/markdown-parts';

/** Something new that gets a card. All of its texts are Markdown. */
export interface NewsCard {
  /** What it's called, or null if its name is a part of the text's first sentence. */
  title: string | null;
  text: string;
  /** The site's page it's about, like its guide, for its icon. */
  about: string | null;
  /** Takes the whole row, as it has much to say or nothing to stand beside. */
  isWide: boolean;
}

export interface News {
  cards: NewsCard[];
  /** Smaller changes, one Markdown text each. */
  notes: string[];
}

/** As long as a text can be, in letters, to stand beside another one. */
const MAX_BESIDE = 380;

/** Bold words at the start, and what comes after them. */
const START = /^\*\*(.+?)\*\*\s*([\s\S]*)$/;
const isList = (block: string) => block.startsWith('- ');
/** Pages with a guide or a use of their own, so not the home page or the list of guides. */
const PAGE = /\]\((\/docs\/[\w-]+|\/leaderboard|\/status)\)/;

/** A part's texts: its paragraphs and the points of its lists. A list that only explains the paragraph before it stays with it. */
function textsOf(body: string) {
  const texts: string[] = [];
  for (const block of body.split(/\n\s*\n/).filter(Boolean)) {
    if (!isList(block)) texts.push(block);
    else if (START.test(block.slice(2)) || !texts.length)
      texts.push(
        ...block
          .split(/^- /m)
          .filter(Boolean)
          .map((point) => point.trim()),
      );
    else texts.push(`${texts.pop()}\n\n${block}`);
  }
  return texts;
}

/** Two short ones stand beside each other, and the others take a row each, so there are never gaps and they stay in their order. */
function arrange(cards: Omit<NewsCard, 'isWide'>[]): NewsCard[] {
  const fits = (index: number) => {
    const card = cards[index];
    return card !== undefined && !card.text.includes('\n- ') && plain(card.text).length <= MAX_BESIDE;
  };
  const arranged: NewsCard[] = [];
  for (let index = 0; index < cards.length; index++) {
    const isPair = fits(index) && fits(index + 1);
    arranged.push({ ...cards[index], isWide: !isPair });
    if (isPair) arranged.push({ ...cards[++index], isWide: false });
  }
  return arranged;
}

/** What's new in a part of the changelog. What has a page to read more on, or a list of what it can do, gets a card. */
export function newsOf(body: string): News {
  const cards: Omit<NewsCard, 'isWide'>[] = [];
  const notes: string[] = [];
  for (const text of textsOf(body)) {
    const about = PAGE.exec(text)?.[1] ?? null;
    const start = START.exec(text);
    if (!start || (!about && !text.includes('\n- '))) {
      notes.push(text);
      continue;
    }
    const [, title, rest] = start;
    // Only a whole sentence can be taken off without breaking the one it starts
    const isTitle = /[.?!]$/.test(plain(title));
    cards.push({ title: isTitle ? title.replace(/\.(?=\]|$)/, '') : null, text: isTitle ? rest : text, about });
  }
  return { cards: arrange(cards), notes };
}
