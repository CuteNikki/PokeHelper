import { describe, expect, test } from 'bun:test';
import { ComponentType, type APIContainerComponent, type APIMessageTopLevelComponent } from 'discord.js';

import { DiscordLimits } from 'utility/discordLimits';
import { buildCustomMessage, customButtonId, parseCustomButtonId, type LoadedFile } from 'utility/messages/build';
import {
  asContent,
  contentProblem,
  countComponents,
  countText,
  hasBotButtons,
  isButtonLink,
  uploadsOf,
  type Block,
  type MessageButton,
  type MessageContent,
} from 'utility/messages/content';

const linkButton: MessageButton = { id: 'b1', label: 'Website', emoji: null, color: 'secondary', action: { type: 'link', url: 'https://example.com' } };
const roleButton: MessageButton = { id: 'b2', label: null, emoji: '🔔', color: 'success', action: { type: 'role', roleId: '123', mode: 'toggle' } };

const blocks: Block[] = [
  {
    id: 't1',
    type: 'text',
    text: '## Welcome',
    accessory: { type: 'picture', picture: { id: 'p1', source: { upload: 'f1' }, description: 'Logo', spoiler: false } },
  },
  { id: 'd1', type: 'divider', line: true, spacing: 'small' },
  {
    id: 'g1',
    type: 'pictures',
    pictures: [
      { id: 'p2', source: { url: 'https://example.com/a.png' }, description: null, spoiler: true },
      { id: 'p3', source: { upload: 'f1' }, description: null, spoiler: false },
    ],
  },
  { id: 'r1', type: 'buttons', buttons: [linkButton, roleButton] },
];
const content: MessageContent = { parts: [{ id: 'x1', type: 'box', color: 0x3b4cca, spoiler: false, blocks }] };
/** A message of blocks on their own. */
const free = (...parts: Block[]): MessageContent => ({ parts });
const files = new Map<string, LoadedFile>([['f1', { id: 'f1', name: 'Logo.PNG', data: new Uint8Array([1, 2, 3]) }]]);

const containerOf = (components: readonly unknown[] | undefined) =>
  (components![0] as { toJSON(): APIMessageTopLevelComponent }).toJSON() as APIContainerComponent;

describe('counting', () => {
  test('counts the box, a text beside a picture as three, and a row with its buttons', () => {
    expect(countComponents(content)).toBe(1 + 3 + 1 + 1 + 3);
  });

  test('counts the text of all text blocks', () => {
    expect(countText(content)).toBe('## Welcome'.length);
  });

  test('lists each uploaded file once', () => {
    expect(uploadsOf(content)).toEqual(['f1']);
  });
});

describe('hasBotButtons', () => {
  test('is about buttons that give roles or show messages, also beside a text', () => {
    expect(hasBotButtons(content)).toBe(true);
    expect(hasBotButtons(free({ id: 't', type: 'text', text: 'Hi', accessory: { type: 'button', button: roleButton } }))).toBe(true);
  });

  test('is not about links', () => {
    expect(hasBotButtons(free({ id: 'r', type: 'buttons', buttons: [linkButton] }))).toBe(false);
    expect(hasBotButtons(free())).toBe(false);
  });
});

describe('contentProblem', () => {
  test('accepts a message within the limits whose uploads are there', () => {
    expect(contentProblem(content, new Map([['f1', 3]]))).toBeNull();
  });

  test('refuses an empty message, a missing upload, and too much text or uploads', () => {
    expect(contentProblem(free(), new Map())).toBe('empty');
    expect(contentProblem(content, new Map())).toBe('missingFiles');
    expect(contentProblem(free({ id: 'x', type: 'text', text: 'a'.repeat(4001), accessory: null }), new Map())).toBe('text');
    expect(contentProblem(content, new Map([['f1', DiscordLimits.uploadSize + 1]]))).toBe('fileSize');
  });

  test('counts a message of only empty picture and button blocks as empty', () => {
    const empty: Block[] = [
      { id: 'p', type: 'pictures', pictures: [] },
      { id: 'b', type: 'buttons', buttons: [] },
    ];
    expect(contentProblem(free(...empty), new Map())).toBe('empty');
    expect(contentProblem(free(...empty, { id: 'd', type: 'divider', line: true, spacing: 'small' }), new Map())).toBeNull();
  });

  test('counts each box as a component too', () => {
    const many: Block[] = Array.from({ length: 21 }, (_, index) => ({ id: `d${index}`, type: 'divider', line: false, spacing: 'small' }));
    const boxes = many.map((divider, index): MessageContent['parts'][number] => ({
      id: `x${index}`,
      type: 'box',
      color: null,
      spoiler: false,
      blocks: [divider],
    }));
    expect(contentProblem(free(...many), new Map())).toBeNull();
    expect(contentProblem({ parts: boxes }, new Map())).toBe('components');
    expect(countComponents({ parts: [{ id: 'x', type: 'box', color: null, spoiler: false, blocks: [] }] })).toBe(0);
  });

  test('refuses more than 40 components', () => {
    const many: Block[] = Array.from({ length: 41 }, (_, index) => ({ id: `d${index}`, type: 'divider', line: false, spacing: 'small' }));
    expect(contentProblem(free(...many), new Map())).toBe('components');
  });
});

describe('buildCustomMessage', () => {
  test('builds the blocks in order in a box with the color', () => {
    const payload = buildCustomMessage('msg', content, files);
    const container = containerOf(payload.components);
    expect(container.accent_color).toBe(0x3b4cca);
    expect(container.components.map((component) => component.type)).toEqual([
      ComponentType.Section,
      ComponentType.Separator,
      ComponentType.MediaGallery,
      ComponentType.ActionRow,
    ]);
  });

  test('attaches each upload once under its ID, and links to it', () => {
    const payload = buildCustomMessage('msg', content, files);
    expect(payload.files?.map((file) => (file as { name: string }).name)).toEqual(['f1.png']);
    const section = containerOf(payload.components).components[0];
    expect(section?.type === ComponentType.Section && section.accessory.type === ComponentType.Thumbnail && section.accessory.media.url).toBe(
      'attachment://f1.png',
    );
  });

  test('leaves out pictures whose upload is gone, and a gallery with none left', () => {
    const payload = buildCustomMessage('msg', content, new Map());
    const types = containerOf(payload.components).components.map((component) => component.type);
    expect(types).toEqual([ComponentType.TextDisplay, ComponentType.Separator, ComponentType.MediaGallery, ComponentType.ActionRow]);
    expect(payload.files).toEqual([]);
  });

  test('gives link buttons their link, and other buttons an ID with the message, marked on a preview of the draft', () => {
    const row = containerOf(buildCustomMessage('msg', content, files, true).components).components[3];
    if (row?.type !== ComponentType.ActionRow) throw new Error('No row');
    const [link, role] = row.components;
    expect(link && 'url' in link && link.url).toBe('https://example.com');
    expect(role && 'custom_id' in role && role.custom_id).toBe(customButtonId('msg', 'b2', true));
  });

  test('puts blocks on their own beside the boxes, leaves out empty boxes, and hides a spoiler box', () => {
    const divider: Block = { id: 'd2', type: 'divider', line: true, spacing: 'large' };
    const payload = buildCustomMessage(
      'msg',
      {
        parts: [
          divider,
          { id: 'x2', type: 'box', color: null, spoiler: false, blocks: [] },
          { id: 'x3', type: 'box', color: null, spoiler: true, blocks: [divider] },
        ],
      },
      files,
    );
    const top = payload.components!.map((component) => (component as { toJSON(): APIMessageTopLevelComponent }).toJSON());
    expect(top.map((component) => component.type)).toEqual([ComponentType.Separator, ComponentType.Container]);
    expect(top[1]).toMatchObject({ spoiler: true, components: [{ type: ComponentType.Separator }] });
    expect((top[1] as APIContainerComponent).accent_color).toBeUndefined();
  });

  test("doesn't ping anyone", () => {
    expect(buildCustomMessage('msg', content, files).allowedMentions).toEqual({ parse: [] });
  });
});

describe('custom IDs', () => {
  test('read back the message, button and whether it was a draft', () => {
    expect(parseCustomButtonId(customButtonId('msg', 'b2', false))).toEqual({ messageId: 'msg', buttonId: 'b2', draft: false });
    expect(parseCustomButtonId(customButtonId('msg', 'b2', true))).toEqual({ messageId: 'msg', buttonId: 'b2', draft: true });
    expect(parseCustomButtonId('rr_sel_1')).toBeNull();
  });

  test('fit in a custom ID with a full-length message ID', () => {
    expect(customButtonId('c'.repeat(25), 'a'.repeat(10), true).length).toBeLessThanOrEqual(DiscordLimits.customIdLength);
  });
});

describe('asContent', () => {
  test('falls back to an empty message for anything that is not content', () => {
    expect(asContent(null)).toEqual({ parts: [] });
    expect(asContent({ color: 'red', blocks: 'none' })).toEqual({ parts: [] });
  });

  test('puts a message from before boxes into one, with its color', () => {
    expect(asContent({ color: 0x3b4cca, blocks })).toEqual({ parts: [{ id: 'box', type: 'box', color: 0x3b4cca, spoiler: false, blocks }] });
    expect(asContent({ color: 'red', blocks })).toEqual({ parts: [{ id: 'box', type: 'box', color: null, spoiler: false, blocks }] });
  });
});

describe('isButtonLink', () => {
  test('takes web links and links into Discord, nothing else', () => {
    expect(isButtonLink('https://example.com')).toBe(true);
    expect(isButtonLink('discord://-/channels/1/2')).toBe(true);
    expect(isButtonLink('javascript:alert(1)')).toBe(false);
    expect(isButtonLink('not a link')).toBe(false);
  });
});
