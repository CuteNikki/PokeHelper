/**
 * Changes to a text that make Discord's markdown easier to write: marks around what's selected, line formats like headings and lists,
 * and lists that go on when Enter is pressed. Each takes the text with what's selected, from one place to another, and gives the new
 * text with what to select in it.
 */

export interface Edit {
  text: string;
  from: number;
  to: number;
}

export type LineFormat = 'heading1' | 'heading2' | 'heading3' | 'subtext' | 'bullet' | 'numbered' | 'quote';

/** How far a list item is moved in or out, which Discord shows as one level. */
const INDENT = '  ';
/** What a line can start with: its indentation, then one line format. */
const LINE_START = /^( *)(#{1,3} |-# |> |[-*] |\d+\. )?/;
const LIST_ITEM = /^( *)([-*] |\d+\. |> )(.*)$/;
const LIST_MARKER = /^ *([-*]|\d+\.) /;

const PREFIXES: Record<Exclude<LineFormat, 'numbered'>, string> = {
  heading1: '# ',
  heading2: '## ',
  heading3: '### ',
  subtext: '-# ',
  bullet: '- ',
  quote: '> ',
};
const prefixOf = (format: LineFormat, index: number) => (format === 'numbered' ? `${index + 1}. ` : PREFIXES[format]);
const hasFormat = (prefix: string | undefined, format: LineFormat) =>
  format === 'numbered' ? /^\d+\. $/.test(prefix ?? '') : format === 'bullet' ? prefix === '- ' || prefix === '* ' : prefix === PREFIXES[format];

/** Where the lines start and end that what's selected touches. A selection that ends at the start of a line leaves that line out. */
function linesAround(text: string, from: number, to: number) {
  // At the very start there's nothing before it, while a search from -1 would still look at the first character
  const start = from === 0 ? 0 : text.lastIndexOf('\n', from - 1) + 1;
  const last = to > from && text[to - 1] === '\n' ? to - 1 : to;
  const newline = text.indexOf('\n', last);
  return { start, end: newline === -1 ? text.length : newline };
}

/** Puts marks like ** around what's selected, or takes them away if they're already there. */
export function wrap(text: string, from: number, to: number, open: string, close = open): Edit {
  if (text.slice(from - open.length, from) === open && text.slice(to, to + close.length) === close) {
    const inner = text.slice(from, to);
    return { text: text.slice(0, from - open.length) + inner + text.slice(to + close.length), from: from - open.length, to: to - open.length };
  }
  return { text: text.slice(0, from) + open + text.slice(from, to) + close + text.slice(to), from: from + open.length, to: to + open.length };
}

/** A link around what's selected, with its address selected to be typed over, or the cursor where its text goes if nothing is selected. */
export function link(text: string, from: number, to: number): Edit {
  const label = text.slice(from, to);
  const address = 'https://';
  const written = `[${label}](${address})`;
  const result = text.slice(0, from) + written + text.slice(to);
  if (!label) return { text: result, from: from + 1, to: from + 1 };
  const addressStart = from + label.length + 3;
  return { text: result, from: addressStart, to: addressStart + address.length };
}

/**
 * Gives the selected lines a format, like a heading or a list, instead of the one they have. If they all have it already, it's taken
 * away, like a button that's pressed again.
 */
export function toggleLines(text: string, from: number, to: number, format: LineFormat): Edit {
  const { start, end } = linesAround(text, from, to);
  const lines = text.slice(start, end).split('\n');
  const parsed = lines.map((line) => {
    const [whole, indent = '', prefix] = LINE_START.exec(line)!;
    return { indent, prefix, rest: line.slice(whole.length) };
  });
  const isOn = parsed.every(({ prefix }) => hasFormat(prefix, format));
  const changed = parsed.map(({ indent, rest }, index) => indent + (isOn ? '' : prefixOf(format, index)) + rest).join('\n');
  const result = text.slice(0, start) + changed + text.slice(end);
  if (from !== to) return { text: result, from: start, to: start + changed.length };
  // The cursor stays in the text of its line, moved by as much as the line's start changed
  const first = parsed[0]!;
  const moved = changed.split('\n')[0]!.length - lines[0]!.length;
  const caret = Math.max(start + first.indent.length, from + moved);
  return { text: result, from: caret, to: caret };
}

/**
 * What Enter does in a list or quote: the next line starts the same way, numbered one higher. In an empty item, the list ends instead,
 * like in Discord and other editors. Null where Enter does nothing special.
 */
export function continueList(text: string, from: number, to: number): Edit | null {
  if (from !== to) return null;
  const { start, end } = linesAround(text, from, to);
  const item = LIST_ITEM.exec(text.slice(start, end));
  if (!item) return null;
  const [, indent = '', marker = '', content] = item;
  // Only from after the marker, as Enter before it splits the line like it always does
  if (from < start + indent.length + marker.length) return null;
  if (content!.trim() === '') return { text: text.slice(0, start) + text.slice(end), from: start, to: start };
  const number = /^(\d+)\. $/.exec(marker);
  const next = `\n${indent}${number ? `${Number(number[1]) + 1}. ` : marker}`;
  return { text: text.slice(0, from) + next + text.slice(to), from: from + next.length, to: from + next.length };
}

/**
 * Moves the selected list items in or out by a level, or null where the lines aren't all list items, so Tab works like it does
 * elsewhere. In a list it's always taken, even with nothing to move, so Shift+Tab doesn't jump out of the text.
 */
export function indentLines(text: string, from: number, to: number, outward: boolean): Edit | null {
  const { start, end } = linesAround(text, from, to);
  const lines = text.slice(start, end).split('\n');
  if (!lines.every((line) => LIST_MARKER.test(line))) return null;
  const changed = lines.map((line) => (outward ? line.replace(new RegExp(`^ {1,${INDENT.length}}`), '') : INDENT + line));
  const firstMove = changed[0]!.length - lines[0]!.length;
  const totalMove = changed.join('\n').length - lines.join('\n').length;
  return {
    text: text.slice(0, start) + changed.join('\n') + text.slice(end),
    // A selection from the start of a line takes in its new indentation too
    from: from === start && from !== to ? start : Math.max(start, from + firstMove),
    to: Math.max(start, to + totalMove),
  };
}
