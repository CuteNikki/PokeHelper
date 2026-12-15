/** What a message is made of: blocks one under the other in a box, the same ones the bot's message builder has. */
export interface MessageContent {
  /** The color of the bar at the box's side as a hex code, or null for the default one. */
  color: string | null;
  blocks: Block[];
}

export interface Picture {
  id: string;
  /** An https link, or a placeholder that's a picture, like {user.avatar}. */
  source: string;
}

export type ButtonColor = 'primary' | 'secondary' | 'success' | 'danger';
export type ButtonAction = { type: 'link'; url: string } | { type: 'role'; roleId: string | null };

export interface MessageButton {
  id: string;
  label: string;
  /** Link buttons are always grey, which Discord decides. */
  color: ButtonColor;
  action: ButtonAction;
}

export type Block =
  | { id: string; type: 'text'; text: string; picture: Picture | null }
  | { id: string; type: 'pictures'; pictures: Picture[] }
  | { id: string; type: 'divider'; line: boolean; spacing: 'small' | 'large' }
  | { id: string; type: 'buttons'; buttons: MessageButton[] };
export type BlockType = Block['type'];

export type MessageKind = 'welcome' | 'leave';

export interface MessageSettings {
  enabled: boolean;
  channelId: string | null;
  /** Whether bots get one too. */
  bots: boolean;
  content: MessageContent;
}

export const KIND_NAMES: MessageKind[] = ['welcome', 'leave'];
export const TAB_NAMES: Record<MessageKind, string> = { welcome: 'Welcome', leave: 'Leave' };

export type ServerSettings = Record<MessageKind, MessageSettings>;

export const DEFAULT_COLORS: Record<MessageKind, string> = { welcome: '#57f287', leave: '#ed4245' };
/** Discord's limits: the text of a whole message, the pictures in one gallery and the buttons in one row. */
export const MAX_TEXT = 4000;
export const MAX_PICTURES = 10;
export const MAX_BUTTONS = 5;
export const MAX_BUTTON_LABEL = 80;

export const newId = () => crypto.randomUUID().slice(0, 8);

export const newPicture = (source: string): Picture => ({ id: newId(), source });
export const newButton = (): MessageButton => ({ id: newId(), label: 'New button', color: 'secondary', action: { type: 'link', url: '' } });

export function newBlock(type: BlockType): Block {
  const id = newId();
  switch (type) {
    case 'text':
      return { id, type, text: '', picture: null };
    case 'pictures':
      return { id, type, pictures: [newPicture('{server.banner}')] };
    case 'divider':
      return { id, type, line: true, spacing: 'small' };
    case 'buttons':
      return { id, type, buttons: [newButton()] };
  }
}

/** How long all texts are together. */
export const countText = (content: MessageContent) => content.blocks.reduce((sum, block) => sum + (block.type === 'text' ? block.text.length : 0), 0);

/** Every text and picture that can have placeholders. */
export const textsOf = (content: MessageContent) =>
  content.blocks.flatMap((block) => {
    if (block.type === 'text') return block.picture ? [block.text, block.picture.source] : [block.text];
    return block.type === 'pictures' ? block.pictures.map((picture) => picture.source) : [];
  });

/** Why a message can't be saved yet, or null if it can. */
function messageProblem(settings: MessageSettings) {
  const { content } = settings;
  if (content.blocks.length === 0) return 'The message is empty.';
  if (countText(content) > MAX_TEXT) return `The text is longer than ${MAX_TEXT.toLocaleString('en')} characters.`;
  const buttons = content.blocks.flatMap((block) => (block.type === 'buttons' ? block.buttons : []));
  if (buttons.some((button) => !button.label.trim())) return 'A button has no label.';
  if (buttons.some((button) => button.action.type === 'link' && !URL.canParse(button.action.url))) return 'A button has no link yet.';
  if (buttons.some((button) => button.action.type === 'role' && !button.action.roleId)) return 'A button has no role yet.';
  return null;
}

/** Why the settings can't be saved yet, or null if they can. */
export function problemOf(settings: ServerSettings) {
  for (const kind of KIND_NAMES) {
    const problem = messageProblem(settings[kind]);
    if (problem) return `${TAB_NAMES[kind]}: ${problem}`;
  }
  return null;
}

export interface Example {
  name: string;
  description: string;
  content: MessageContent;
}

const text = (id: string, value: string, picture?: string): Block => ({
  id,
  type: 'text',
  text: value,
  picture: picture ? { id: `${id}-picture`, source: picture } : null,
});

/** Messages to start from, so nobody begins with an empty box. The first is what a new server has. */
export const EXAMPLES: Record<MessageKind, Example[]> = {
  welcome: [
    {
      name: 'Wild trainer',
      description: 'The default, with their avatar beside it',
      content: {
        color: null,
        blocks: [
          text(
            'default',
            "## A wild {user.name} appeared!\nWelcome to **{server}**, {user}!\nYou're trainer **#{memberCount}** here, have a look around and say hi.",
            '{user.avatar}',
          ),
        ],
      },
    },
    { name: 'One line', description: 'Short, for busy servers', content: { color: null, blocks: [text('line', 'Welcome to **{server}**, {user}!')] } },
    {
      name: 'First steps',
      description: 'A picture, where to go first and a button',
      content: {
        color: '#3b4cca',
        blocks: [
          { id: 'steps-banner', type: 'pictures', pictures: [{ id: 'steps-picture', source: '{server.banner}' }] },
          text('steps-title', '# Welcome to {server}!\nGood to have you here, {user}.'),
          { id: 'steps-divider', type: 'divider', line: true, spacing: 'small' },
          text('steps-list', '**Your first steps**\n- Read the rules in {server.rules}\n- Pick your starter\n- Say hi to the other trainers'),
          {
            id: 'steps-buttons',
            type: 'buttons',
            buttons: [{ id: 'steps-button', label: 'Our website', color: 'secondary', action: { type: 'link', url: 'https://example.com' } }],
          },
        ],
      },
    },
  ],
  leave: [
    {
      name: 'Fled',
      description: 'The default, with how long they were here',
      content: {
        color: null,
        blocks: [
          text('default', "## {user.name} fled!\n{user} was with us for {user.joinedAt:duration}.\nWe're **{memberCount}** trainers now.", '{user.avatar}'),
        ],
      },
    },
    { name: 'One line', description: 'Short, for busy servers', content: { color: null, blocks: [text('line', '**{user.name}** left the server.')] } },
  ],
};

export const defaultSettings = (kind: MessageKind, changes: Partial<MessageSettings> = {}): MessageSettings => ({
  enabled: true,
  channelId: null,
  bots: false,
  content: EXAMPLES[kind][0].content,
  ...changes,
});
