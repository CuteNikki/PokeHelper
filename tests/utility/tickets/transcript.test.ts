import { describe, expect, test } from 'bun:test';

import {
  formatHtml,
  formatTime,
  renderTranscriptHtml,
  renderTranscriptText,
  type TranscriptInfo,
  type TranscriptMessage,
  base64Size,
  pickImagesToEmbed,
  writeOutMentions,
} from 'utility/tickets/transcript';

const names = {
  user: (id: string) => ({ '111111111111111111': 'Nikki' })[id],
  role: (id: string) => ({ '222222222222222222': 'Support' })[id],
  channel: (id: string) => ({ '333333333333333333': 'rules' })[id],
};

const info: TranscriptInfo = { title: 'Ticket #42 in Poké Club', details: [['Opened by', 'Nikki']], cutNote: null, filesNote: null };
const message = (overrides: Partial<TranscriptMessage> = {}): TranscriptMessage => ({
  authorName: 'Nikki',
  authorTag: 'nikki',
  avatarUrl: 'https://cdn.discordapp.com/embed/avatars/0.png',
  bot: false,
  createdAt: new Date(Date.UTC(2026, 11, 2, 18, 32)),
  edited: false,
  text: 'Hello',
  attachments: [],
  ...overrides,
});

describe('writeOutMentions', () => {
  test('writes users, roles, channels, emoji and timestamps as text', () => {
    expect(
      writeOutMentions(
        '<@111111111111111111> <@!111111111111111111> <@&222222222222222222> <#333333333333333333> <:pokeball:444444444444444444> <t:1796236320:R>',
        names,
      ),
    ).toBe('@Nikki @Nikki @Support #rules :pokeball: 2026-12-02 18:32 UTC');
  });

  test('keeps the ID of someone it has no name for, and says what is unknown', () => {
    expect(writeOutMentions('<@555555555555555555> <@&555555555555555555> <#555555555555555555>', names)).toBe(
      '@555555555555555555 @unknown-role #unknown-channel',
    );
  });

  test('keeps a timestamp too far out to be a date as it was typed', () => {
    expect(writeOutMentions('<t:9999999999999:R>', names)).toBe('<t:9999999999999:R>');
  });
});

describe('formatTime', () => {
  test('is in UTC, to the minute', () => {
    expect(formatTime(new Date(Date.UTC(2026, 0, 5, 9, 3, 59)))).toBe('2026-01-05 09:03 UTC');
  });
});

describe('formatHtml', () => {
  test('escapes HTML, so a message cannot add its own', () => {
    expect(formatHtml('<script>alert("hi")</script>')).toBe('&lt;script&gt;alert(&quot;hi&quot;)&lt;/script&gt;');
  });

  test('formats bold, italics, underline, strikethrough and code', () => {
    expect(formatHtml('**bold** *it* __under__ ~~gone~~ `**not bold**`')).toBe(
      '<strong>bold</strong> <em>it</em> <u>under</u> <s>gone</s> <code>**not bold**</code>',
    );
  });

  test('makes links clickable without formatting inside them', () => {
    expect(formatHtml('see https://example.com/a__b__c.')).toBe(
      'see <a href="https://example.com/a__b__c" target="_blank" rel="noreferrer">https://example.com/a__b__c</a>.',
    );
  });

  test('ends a link before escaped characters around it, but keeps its own &', () => {
    expect(formatHtml('<https://example.com/a?b=1&c=2>')).toBe(
      '&lt;<a href="https://example.com/a?b=1&amp;c=2" target="_blank" rel="noreferrer">https://example.com/a?b=1&amp;c=2</a>&gt;',
    );
    expect(formatHtml('"https://example.com"')).toBe('&quot;<a href="https://example.com" target="_blank" rel="noreferrer">https://example.com</a>&quot;');
  });

  test('keeps code blocks as they are, over several lines', () => {
    expect(formatHtml('```js\nconst a = 1;\n**x**\n```')).toBe('<pre>const a = 1;\n**x**\n</pre>');
  });

  test('turns headings, quotes and small text into blocks, and lines into breaks', () => {
    expect(formatHtml('## Hi\n> quoted\nplain\n-# small')).toBe('<h4>Hi</h4><blockquote>quoted</blockquote>plain<br><small>small</small>');
  });
});

describe('renderTranscriptText', () => {
  test('has the heading, then a line per message with its files under it', () => {
    const text = renderTranscriptText(info, [
      message({ edited: true, attachments: [{ name: 'crash.png', url: 'https://cdn.discordapp.com/crash.png', image: true, size: 1000 }] }),
    ]);
    expect(text).toBe(
      'Ticket #42 in Poké Club\nOpened by: Nikki\n\n[2026-12-02 18:32 UTC] Nikki (@nikki) (edited): Hello\n    crash.png: https://cdn.discordapp.com/crash.png\n',
    );
  });

  test('says when not all messages fit', () => {
    expect(renderTranscriptText({ ...info, cutNote: 'Only the newest 2000 messages.' }, [])).toContain('Only the newest 2000 messages.');
  });
});

describe('renderTranscriptHtml', () => {
  test('is a whole page with every message, escaping names and showing pictures', () => {
    const html = renderTranscriptHtml(
      info,
      [
        message({
          authorName: '<b>Nikki</b>',
          bot: true,
          attachments: [{ name: 'crash.png', url: 'https://cdn.discordapp.com/crash.png', image: true, size: 1000 }],
        }),
        message({ text: '', attachments: [{ name: 'log.txt', url: 'https://cdn.discordapp.com/log.txt', image: false, size: 1000 }] }),
      ],
      'en',
    );
    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toContain('<html lang="en">');
    expect(html).toContain('&lt;b&gt;Nikki&lt;/b&gt;');
    expect(html).toContain('<span class="bot">BOT</span>');
    expect(html).toContain('<img src="https://cdn.discordapp.com/crash.png" alt="crash.png" loading="lazy">');
    expect(html).toContain('>log.txt</a>');
    expect(html.match(/class="message"/g)?.length).toBe(2);
  });

  test('shows a saved picture from the page itself, and says when files only link to Discord', () => {
    const html = renderTranscriptHtml(
      { ...info, filesNote: 'Files link to Discord.' },
      [
        message({
          attachments: [{ name: 'crash.png', url: 'https://cdn.discordapp.com/crash.png', image: true, size: 3, data: 'data:image/png;base64,AAAA' }],
        }),
      ],
      'en',
    );
    expect(html).toContain('<img src="data:image/png;base64,AAAA" alt="crash.png">');
    expect(html).not.toContain('https://cdn.discordapp.com/crash.png');
    expect(html).toContain('<p class="note">Files link to Discord.</p>');
  });
});

describe('pickImagesToEmbed', () => {
  test('takes the newest pictures first, skipping one too big for smaller older ones', () => {
    // As base64: 400, 4000, 400, 400 bytes
    const sizes = [300, 3000, 300, 300];
    expect(base64Size(300)).toBe(400);
    expect([...pickImagesToEmbed(sizes, 1300)].sort()).toEqual([0, 2, 3]);
    expect([...pickImagesToEmbed(sizes, 800)].sort()).toEqual([2, 3]);
    expect(pickImagesToEmbed(sizes, 0).size).toBe(0);
  });
});
