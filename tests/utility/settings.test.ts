import { afterEach, beforeAll, describe, expect, spyOn, test } from 'bun:test';
import {
  ChannelType,
  Collection,
  ComponentType,
  SelectMenuDefaultValueType,
  type APIContainerComponent,
  type Attachment,
  type Client,
  type Guild,
  type GuildMember,
} from 'discord.js';

import { getTranslate, initI18Next } from 'utility/i18next';
import {
  createSettingsPanel,
  parseSettingsCustomId,
  SettingsRefusal,
  tipsFor,
  type Entry,
  type ModalInput,
  type SettingsContext,
  type SettingsInput,
  type SettingsModal,
} from 'utility/settings';

// The panel renders labels like On and Off through i18next
beforeAll(() => initI18Next());

interface Config {
  enabled: boolean;
  mode: string;
  channelId: string | null;
  roleId: string | null;
  ignoredChannels: string[];
  multipliers: Entry[];
  rewards: Entry[];
  title: string | null;
  emojis: Entry<string>[];
}

const baseConfig: Config = {
  enabled: false,
  mode: 'image',
  channelId: '123',
  roleId: null,
  ignoredChannels: [],
  multipliers: [],
  rewards: [],
  title: null,
  emojis: [],
};

/** A panel over an in-memory configuration, with every setting type, split over two categories. */
function createTestPanel(initial: Config | null) {
  let config = initial;
  const patch = (changes: Partial<Config>) => {
    config = { ...config!, ...changes };
    return Promise.resolve();
  };
  const setEntry = (list: 'multipliers' | 'rewards', targetId: string, value: number | null) => {
    const others = config![list].filter((entry) => entry.targetId !== targetId);
    return patch({ [list]: value === null ? others : [...others, { targetId, value }] });
  };
  const parseNumber = (input: string) => (/^\d+(\.\d+)?$/.test(input) ? Number(input) : null);

  const panel = createSettingsPanel<Config>({
    id: 'test',
    title: () => 'Test settings',
    permissions: ['ManageGuild'],
    categories: [
      { id: 'general', label: () => 'General' },
      { id: 'lists', label: () => 'Lists' },
      { id: 'multipliers', label: () => 'Multipliers' },
      // Left out in a mode only the tests of hidden pages use
      { id: 'text', label: () => 'Text', hidden: (config) => config.mode === 'no-text' },
    ],
    load: () => Promise.resolve(config),
    notConfigured: () => 'Not set up',
    settings: [
      {
        type: 'boolean',
        key: 'enabled',
        category: 'general',
        label: () => 'Enabled',
        description: () => '',
        get: (c) => c.enabled,
        set: (_, enabled) => patch({ enabled }),
      },
      {
        type: 'choice',
        key: 'mode',
        category: 'general',
        options: [
          { value: 'image', label: () => 'Image' },
          { value: 'text', label: () => 'Text' },
        ],
        label: () => 'Mode',
        description: () => '',
        get: (c) => c.mode,
        set: (_, mode) => patch({ mode }),
      },
      {
        type: 'channel',
        key: 'channel',
        category: 'general',
        channelTypes: [ChannelType.GuildText],
        required: true,
        botPermissions: ['ViewChannel', 'SendMessages'],
        label: () => 'Channel',
        description: () => '',
        get: (c) => c.channelId,
        set: (_, channelId) => patch({ channelId }),
      },
      {
        type: 'role',
        key: 'role',
        category: 'general',
        label: () => 'Role',
        description: () => '',
        get: (c) => c.roleId,
        set: (_, roleId) => patch({ roleId }),
      },
      {
        type: 'role',
        key: 'assignableRole',
        category: 'general',
        assignable: true,
        label: () => 'Assignable role',
        description: () => '',
        get: (c) => c.roleId,
        set: (_, roleId) => patch({ roleId }),
      },
      {
        type: 'channels',
        key: 'ignored',
        category: 'lists',
        channelTypes: [ChannelType.GuildText],
        max: 20,
        label: () => 'Ignored',
        description: () => '',
        get: (c) => c.ignoredChannels,
        set: (_, ignoredChannels) => patch({ ignoredChannels }),
      },
      {
        type: 'entries',
        key: 'multipliers',
        category: 'multipliers',
        target: 'role',
        max: 10,
        presets: [1.5, 2, 3],
        defaultValue: 2,
        formatValue: (value) => `${value}x`,
        input: { label: () => 'Multiplier', parse: parseNumber, invalid: () => 'Not a number' },
        label: () => 'Multipliers',
        description: () => '',
        get: (c) => c.multipliers,
        set: (_, targetId, value) => setEntry('multipliers', targetId, value),
      },
      {
        type: 'entries',
        key: 'rewards',
        category: 'lists',
        target: 'role',
        assignable: true,
        max: 20,
        formatValue: (value) => `Level ${value}`,
        input: { label: () => 'Level', parse: parseNumber, invalid: () => 'Not a level' },
        label: () => 'Rewards',
        description: () => '',
        get: (c) => c.rewards,
        set: (_, targetId, value) => setEntry('rewards', targetId, value),
      },
      {
        type: 'text',
        key: 'title',
        category: 'text',
        maxLength: 100,
        defaultText: () => 'Default title',
        label: () => 'Title',
        description: () => '',
        get: (c) => c.title,
        set: (_, title) => patch({ title }),
      },
      {
        type: 'textEntries',
        key: 'emojis',
        category: 'text',
        target: 'role',
        max: 20,
        formatValue: (value) => value,
        input: { label: () => 'Emoji', parse: (input) => (/^:\w+:$/.test(input) ? input : null), invalid: () => 'Not an emoji' },
        label: () => 'Emojis',
        description: () => '',
        get: (c) => c.emojis,
        set: (_, targetId, value) => {
          const others = config!.emojis.filter((entry) => entry.targetId !== targetId);
          return patch({ emojis: value === null ? others : [...others, { targetId, value }] });
        },
      },
    ],
  });

  return { panel, getConfig: () => config! };
}

/**
 * Just enough of a guild for the panel to check which channels and roles exist, which permissions the bot has,
 * and which roles it can give. The bot's highest role is at position 10, and roles are at position 1 unless they're `highRoles`.
 */
const fakeGuild = ({
  channelIds = [] as string[],
  roleIds = [] as string[],
  botMissing = [] as string[],
  highRoles = [] as string[],
  dangerousRoles = [] as string[],
} = {}) => {
  const has = (permission: string) => !botMissing.includes(permission);
  return {
    id: 'guild',
    ownerId: 'owner',
    members: { me: { permissions: { has }, roles: { highest: { position: 10 } } } },
    channels: {
      cache: new Collection(channelIds.map((id) => [id, { name: `channel-${id}`, permissionsFor: () => ({ has }) }])),
    },
    roles: {
      cache: new Collection(
        roleIds.map((id) => [
          id,
          { id, name: `role-${id}`, managed: false, position: highRoles.includes(id) ? 20 : 1, permissions: { any: () => dangerousRoles.includes(id) } },
        ]),
      ),
    },
  } as unknown as Guild;
};

/** A panel used in the fake server, by a member if given. */
const inGuild = (guild: Guild, member?: GuildMember): SettingsContext => ({ client: {} as Client, guild, userId: member?.id ?? 'user', member });

/** Render to JSON, which is where discord.js validates the components. */
async function renderJson(panel: ReturnType<typeof createTestPanel>['panel'], page?: string, guild = fakeGuild()) {
  const payload = await panel.render(inGuild(guild), getTranslate('en'), page);
  return (payload.components ?? []).map((component) => ('toJSON' in component ? component.toJSON() : component)) as APIContainerComponent[];
}

/** Use a component of the panel and save the change, like the settings handler does when it's clicked or selected. */
async function use(panel: ReturnType<typeof createTestPanel>['panel'], customId: string, input: SettingsInput = { type: 'button' }, guild = fakeGuild()) {
  const result = await panel.handle(inGuild(guild), parseSettingsCustomId(customId)!, input, getTranslate('en'));
  await result.save?.();
  return result;
}

/** What a text popup sends with what was typed. */
const typed = (text: string): ModalInput => ({ text, files: [], clear: false });

/** Submit a popup, saving the value if it's valid. Returns the error, or null when it was saved. */
async function submit(modal: SettingsModal, input: string) {
  const result = modal.submit(typed(input));
  if ('error' in result) return result.error;
  await result.save();
  return null;
}

/** Count every component, nested ones included, as Discord allows at most 40 per message. */
function countComponents(component: unknown): number {
  if (!component || typeof component !== 'object') return 0;
  const { components, accessory } = component as { components?: unknown[]; accessory?: unknown };
  return 1 + (components ?? []).reduce<number>((sum, child) => sum + countComponents(child), 0) + countComponents(accessory);
}

/** The default values of the select with the given custom ID. */
function defaultValuesOf(container: APIContainerComponent, id: string) {
  for (const component of container.components) {
    if (component.type !== ComponentType.ActionRow) continue;
    const select = component.components.find((child) => 'custom_id' in child && child.custom_id === id);
    if (select && 'default_values' in select) return select.default_values ?? [];
  }
  return [];
}

describe('settings panel', () => {
  test('renders valid components on every page', async () => {
    const { panel } = createTestPanel({
      ...baseConfig,
      ignoredChannels: ['1'],
      multipliers: [{ targetId: '5', value: 2 }],
      rewards: [{ targetId: '6', value: 10 }],
    });

    const [general] = await renderJson(panel, 'general');
    expect(general!.components.filter((component) => component.type === ComponentType.Section)).toHaveLength(2);

    const [lists] = await renderJson(panel, 'lists');
    expect(JSON.stringify(lists)).toContain('Level 10');
  });

  test('switching categories shows the chosen page, and unknown pages fall back to the first', async () => {
    const { panel } = createTestPanel(baseConfig);

    expect(await use(panel, 'settings:test:general:_page', { type: 'select', values: ['lists'] })).toEqual({ page: 'lists' });
    expect(JSON.stringify(await renderJson(panel, 'nope'))).toContain('settings:test:general:enabled');
  });

  test('a hidden page is left out of the select, and asking for it shows the first page', async () => {
    const { panel } = createTestPanel({ ...baseConfig, mode: 'no-text' });

    const [page] = await renderJson(panel, 'text');
    expect(JSON.stringify(page)).toContain('settings:test:general:enabled');
    expect(JSON.stringify(page)).not.toContain('"value":"text"');
    // Shown again once it applies
    expect(JSON.stringify((await renderJson(createTestPanel(baseConfig).panel, 'text'))[0])).toContain('"value":"text"');
  });

  test('a full page stays within the 40 components a message can have', async () => {
    const full = Array.from({ length: 10 }, (_, i) => ({ targetId: String(i), value: 2 }));
    const rewards = Array.from({ length: 20 }, (_, i) => ({ targetId: String(100 + i), value: i }));
    const { panel } = createTestPanel({ ...baseConfig, ignoredChannels: ['1', '2'], multipliers: full, rewards });

    for (const page of ['general', 'lists', 'multipliers', 'text']) {
      const components = await renderJson(panel, page);
      expect(components.reduce((sum, component) => sum + countComponents(component), 0)).toBeLessThanOrEqual(40);
    }
  });

  test('preselects saved channels and roles that still exist, and warns about deleted ones', async () => {
    const { panel } = createTestPanel({ ...baseConfig, roleId: '456' });

    const [existing] = await renderJson(panel, 'general', fakeGuild({ channelIds: ['123'], roleIds: ['456'] }));
    expect(defaultValuesOf(existing!, 'settings:test:general:channel:-:-')).toEqual([{ id: '123', type: SelectMenuDefaultValueType.Channel }]);
    expect(defaultValuesOf(existing!, 'settings:test:general:role:-:-')).toEqual([{ id: '456', type: SelectMenuDefaultValueType.Role }]);

    const [deleted] = await renderJson(panel, 'general', fakeGuild());
    expect(defaultValuesOf(deleted!, 'settings:test:general:channel:-:-')).toEqual([]);
    expect(JSON.stringify(deleted)).toContain("That channel doesn't exist anymore");
  });

  test('shows a message instead when the feature is not set up', async () => {
    const { panel } = createTestPanel(null);
    expect(JSON.stringify(await renderJson(panel))).toContain('Not set up');
  });

  test('buttons toggle booleans and cycle choices', async () => {
    const { panel, getConfig } = createTestPanel(baseConfig);

    await use(panel, 'settings:test:general:enabled:-:0');
    expect(getConfig().enabled).toBe(true);
    await use(panel, 'settings:test:general:mode:-:image');
    expect(getConfig().mode).toBe('text');
  });

  test('selects set channels and roles, and only optional ones can be cleared', async () => {
    const { panel, getConfig } = createTestPanel({ ...baseConfig, roleId: '456' });

    await use(panel, 'settings:test:general:channel', { type: 'select', values: [] });
    expect(getConfig().channelId).toBe('123');
    await use(panel, 'settings:test:general:role', { type: 'select', values: [] });
    expect(getConfig().roleId).toBeNull();
  });

  test('multi selects save every selected channel', async () => {
    const { panel, getConfig } = createTestPanel(baseConfig);

    await use(panel, 'settings:test:lists:ignored', { type: 'select', values: ['1', '2'] });
    expect(getConfig().ignoredChannels).toEqual(['1', '2']);
  });

  describe('entries with presets', () => {
    test('adding starts at the default value, and adding again changes nothing', async () => {
      const { panel, getConfig } = createTestPanel(baseConfig);

      await use(panel, 'settings:test:multipliers:multipliers:add', { type: 'select', values: ['5'] });
      expect(getConfig().multipliers).toEqual([{ targetId: '5', value: 2 }]);
      await use(panel, 'settings:test:multipliers:multipliers:add', { type: 'select', values: ['5'] });
      expect(getConfig().multipliers).toHaveLength(1);
    });

    test('the button cycles the presets, then asks for a custom value', async () => {
      const { panel, getConfig } = createTestPanel({ ...baseConfig, multipliers: [{ targetId: '5', value: 2 }] });

      expect((await use(panel, 'settings:test:multipliers:multipliers:5:2')).modal).toBeUndefined();
      expect(getConfig().multipliers[0]!.value).toBe(3);

      const { modal } = await use(panel, 'settings:test:multipliers:multipliers:5:3');
      expect(modal?.value).toBe('3');
      expect(await submit(modal!, 'abc')).toBe('Not a number');
      expect(await submit(modal!, '1.25')).toBeNull();
      expect(getConfig().multipliers[0]!.value).toBe(1.25);

      // A custom value starts over at the first preset
      await use(panel, 'settings:test:multipliers:multipliers:5:1.25');
      expect(getConfig().multipliers[0]!.value).toBe(1.5);
    });

    test('removing takes the entry out', async () => {
      const { panel, getConfig } = createTestPanel({ ...baseConfig, multipliers: [{ targetId: '5', value: 2 }] });

      await use(panel, 'settings:test:multipliers:multipliers:remove', { type: 'select', values: ['5'] });
      expect(getConfig().multipliers).toEqual([]);
    });

    test('no more can be added once the list is full', async () => {
      const full = Array.from({ length: 10 }, (_, i) => ({ targetId: String(i), value: 2 }));
      const { panel, getConfig } = createTestPanel({ ...baseConfig, multipliers: full });

      await use(panel, 'settings:test:multipliers:multipliers:add', { type: 'select', values: ['99'] });
      expect(getConfig().multipliers).toHaveLength(10);
      expect(JSON.stringify(await renderJson(panel, 'multipliers'))).not.toContain('settings:test:multipliers:multipliers:add');
    });
  });

  describe('entries without presets', () => {
    test('adding asks for the value, and picking an existing entry changes it', async () => {
      const { panel, getConfig } = createTestPanel(baseConfig);

      const { modal } = await use(panel, 'settings:test:lists:rewards:add', { type: 'select', values: ['6'] });
      expect(modal?.value).toBeUndefined();
      await submit(modal!, '10');
      expect(getConfig().rewards).toEqual([{ targetId: '6', value: 10 }]);

      const edit = await use(panel, 'settings:test:lists:rewards:add', { type: 'select', values: ['6'] });
      expect(edit.modal?.value).toBe('10');
      await submit(edit.modal!, '15');
      expect(getConfig().rewards).toEqual([{ targetId: '6', value: 15 }]);
    });
  });

  describe('texts', () => {
    test('the popup starts from the default, and an empty or unchanged text keeps following it', async () => {
      const { panel, getConfig } = createTestPanel(baseConfig);

      const { modal } = await use(panel, 'settings:test:text:title');
      expect(modal?.value).toBe('Default title');
      expect(modal?.optional).toBe(true);
      await submit(modal!, '  My menu  ');
      expect(getConfig().title).toBe('My menu');

      await submit(modal!, 'Default title');
      expect(getConfig().title).toBeNull();
      await submit(modal!, 'Again');
      await submit(modal!, '');
      expect(getConfig().title).toBeNull();
    });

    test('the panel shows the text, or the default while none is set', async () => {
      const { panel } = createTestPanel(baseConfig);
      expect(JSON.stringify(await renderJson(panel, 'text'))).toContain('> Default title');

      const { modal } = await use(panel, 'settings:test:text:title');
      await submit(modal!, 'Line one\nLine two');
      // Every line is quoted, which JSON shows with an escaped line break
      expect(JSON.stringify(await renderJson(panel, 'text'))).toContain('> Line one\\n> Line two');
    });
  });

  test('entries can have text values, like emoji', async () => {
    const { panel, getConfig } = createTestPanel(baseConfig);

    const { modal } = await use(panel, 'settings:test:text:emojis:add', { type: 'select', values: ['6'] });
    expect(await submit(modal!, 'star')).toBe('Not an emoji');
    expect(await submit(modal!, ':star:')).toBeNull();
    expect(getConfig().emojis).toEqual([{ targetId: '6', value: ':star:' }]);
  });

  describe('popups', () => {
    test('are handled by their custom ID whenever they are submitted, like after a restart', async () => {
      const t = getTranslate('en');
      const { panel: before } = createTestPanel(baseConfig);
      const { modal } = await use(before, 'settings:test:lists:rewards:add', { type: 'select', values: ['6'] });

      // A new panel, like after a restart, knows what the popup was for from its custom ID alone
      const { panel, getConfig } = createTestPanel(baseConfig);
      const result = await panel.submitModal(inGuild(fakeGuild()), parseSettingsCustomId(modal!.customId)!, typed('12'), t);
      await result.save?.();
      expect(getConfig().rewards).toEqual([{ targetId: '6', value: 12 }]);

      const text = await use(panel, 'settings:test:text:title');
      await (await panel.submitModal(inGuild(fakeGuild()), parseSettingsCustomId(text.modal!.customId)!, typed('Later'), t)).save?.();
      expect(getConfig().title).toBe('Later');
    });

    test('with an invalid value give the error and save nothing', async () => {
      const { panel, getConfig } = createTestPanel(baseConfig);
      const { modal } = await use(panel, 'settings:test:lists:rewards:add', { type: 'select', values: ['6'] });

      const result = await panel.submitModal(inGuild(fakeGuild()), parseSettingsCustomId(modal!.customId)!, typed('abc'), getTranslate('en'));
      expect(result.error).toBe('Not a level');
      expect(result.save).toBeUndefined();
      expect(getConfig().rewards).toEqual([]);
    });
  });

  test('custom IDs round trip', () => {
    expect(parseSettingsCustomId('settings:counting:_:allowMath:-:1')).toEqual({
      panelId: 'counting',
      page: '_',
      key: 'allowMath',
      argument: undefined,
      shown: '1',
    });
    expect(parseSettingsCustomId('settings:leveling:lists:multipliers:123:1.5')).toEqual({
      panelId: 'leveling',
      page: 'lists',
      key: 'multipliers',
      argument: '123',
      shown: '1.5',
    });
    expect(parseSettingsCustomId('lb_next')).toBeNull();
    expect(parseSettingsCustomId('settings:counting:_')).toBeNull();
  });
});

describe('panels left open', () => {
  test('a button that showed an outdated value changes nothing', async () => {
    const { panel, getConfig } = createTestPanel({ ...baseConfig, enabled: true });

    // The panel showed Off, but someone else turned it on since
    const result = await use(panel, 'settings:test:general:enabled:-:0');
    expect(result.outdated).toBe(true);
    expect(getConfig().enabled).toBe(true);
  });

  test('the same goes for choices and entries', async () => {
    const { panel, getConfig } = createTestPanel({ ...baseConfig, mode: 'text', multipliers: [{ targetId: '5', value: 3 }] });

    expect((await use(panel, 'settings:test:general:mode:-:image')).outdated).toBe(true);
    expect(getConfig().mode).toBe('text');
    expect((await use(panel, 'settings:test:multipliers:multipliers:5:2')).outdated).toBe(true);
    expect(getConfig().multipliers[0]!.value).toBe(3);
  });

  test('an entry that was removed meanwhile changes nothing', async () => {
    const { panel } = createTestPanel(baseConfig);
    expect((await use(panel, 'settings:test:multipliers:multipliers:5:2')).outdated).toBe(true);
  });
});

describe('bot permissions in channels', () => {
  test('a channel where the bot is missing permissions is refused and not saved', async () => {
    const { panel, getConfig } = createTestPanel(baseConfig);
    const guild = fakeGuild({ channelIds: ['999'], botMissing: ['SendMessages'] });

    const result = await use(panel, 'settings:test:general:channel:-:-', { type: 'select', values: ['999'] }, guild);
    expect(result.error).toContain('Send Messages');
    expect(getConfig().channelId).toBe('123');
  });

  test('a channel where the bot has the permissions is saved', async () => {
    const { panel, getConfig } = createTestPanel(baseConfig);
    const guild = fakeGuild({ channelIds: ['999'] });

    const result = await use(panel, 'settings:test:general:channel:-:-', { type: 'select', values: ['999'] }, guild);
    expect(result.error).toBeUndefined();
    expect(getConfig().channelId).toBe('999');
  });

  test('a saved channel that lost permissions gets a warning', async () => {
    const { panel } = createTestPanel(baseConfig);
    const [container] = await renderJson(panel, 'general', fakeGuild({ channelIds: ['123'], botMissing: ['ViewChannel'] }));

    expect(JSON.stringify(container)).toContain("I'm missing permissions in this channel: View Channel");
  });
});

describe('roles the bot has to give', () => {
  test('roles the bot cannot give are refused, for role settings and entries', async () => {
    const { panel, getConfig } = createTestPanel(baseConfig);
    const guild = fakeGuild({ roleIds: ['50'], highRoles: ['50'] });

    const role = await use(panel, 'settings:test:general:assignableRole:-:-', { type: 'select', values: ['50'] }, guild);
    expect(role.error).toContain('not below my highest role');
    expect(getConfig().roleId).toBeNull();

    const reward = await use(panel, 'settings:test:lists:rewards:add:-', { type: 'select', values: ['50'] }, guild);
    expect(reward.error).toContain('not below my highest role');
    expect(reward.modal).toBeUndefined();
  });

  test('@everyone and roles without Manage Roles are refused too', async () => {
    const { panel } = createTestPanel(baseConfig);

    const everyone = await use(panel, 'settings:test:general:assignableRole:-:-', { type: 'select', values: ['guild'] }, fakeGuild({ roleIds: ['guild'] }));
    expect(everyone.error).toContain('@everyone');

    const noPermission = await use(
      panel,
      'settings:test:general:assignableRole:-:-',
      { type: 'select', values: ['7'] },
      fakeGuild({ roleIds: ['7'], botMissing: ['ManageRoles'] }),
    );
    expect(noPermission.error).toContain('Manage Roles');
  });

  test('roles with moderator or admin permissions are refused, also once they get them', async () => {
    const { panel, getConfig } = createTestPanel({ ...baseConfig, roleId: '8' });
    const guild = fakeGuild({ roleIds: ['8', '9'], dangerousRoles: ['8', '9'] });

    const refused = await use(panel, 'settings:test:general:assignableRole:-:-', { type: 'select', values: ['9'] }, guild);
    expect(refused.error).toContain('moderator or admin permissions');
    expect(getConfig().roleId).toBe('8');
    expect(JSON.stringify(await renderJson(panel, 'general', guild))).toContain('moderator or admin permissions');
  });

  describe('who picks the role', () => {
    /** A member whose highest role is at the given position, with Manage Roles unless left out. */
    const member = (guild: Guild, id: string, position: number, manageRoles = true) =>
      ({ id, guild, roles: { highest: { position } }, permissions: { has: () => manageRoles } }) as unknown as GuildMember;

    test('can only pick roles below their own highest role, unless they own the server', async () => {
      const { panel, getConfig } = createTestPanel(baseConfig);
      const guild = fakeGuild({ roleIds: ['7'] });
      const pick = (who: GuildMember) =>
        panel.handle(
          inGuild(guild, who),
          parseSettingsCustomId('settings:test:general:assignableRole:-:-')!,
          { type: 'select', values: ['7'] },
          getTranslate('en'),
        );

      expect((await pick(member(guild, 'someone', 1))).error).toContain('below your own highest role');
      expect((await pick(member(guild, 'someone', 2))).error).toBeUndefined();
      const owner = await pick(member(guild, 'owner', 0));
      await owner.save?.();
      expect(getConfig().roleId).toBe('7');
    });

    test('need Manage Roles, unless they own the server', async () => {
      const { panel, getConfig } = createTestPanel(baseConfig);
      const guild = fakeGuild({ roleIds: ['7'] });
      const pick = (who: GuildMember) =>
        panel.handle(
          inGuild(guild, who),
          parseSettingsCustomId('settings:test:general:assignableRole:-:-')!,
          { type: 'select', values: ['7'] },
          getTranslate('en'),
        );

      expect((await pick(member(guild, 'someone', 2, false))).error).toContain('Manage Roles');
      const owner = await pick(member(guild, 'owner', 0, false));
      await owner.save?.();
      expect(getConfig().roleId).toBe('7');
    });

    test('is checked again when the popup of an entry is submitted', async () => {
      const { panel, getConfig } = createTestPanel(baseConfig);
      const guild = fakeGuild({ roleIds: ['7'] });
      const id = parseSettingsCustomId('settings:test:lists:rewards:7:modal')!;

      const result = await panel.submitModal(inGuild(guild, member(guild, 'someone', 1)), id, typed('5'), getTranslate('en'));
      expect(result.error).toContain('below your own highest role');
      expect(getConfig().rewards).toEqual([]);
    });
  });

  test('a role the bot can give is saved', async () => {
    const { panel, getConfig } = createTestPanel(baseConfig);
    await use(panel, 'settings:test:general:assignableRole:-:-', { type: 'select', values: ['7'] }, fakeGuild({ roleIds: ['7'] }));
    expect(getConfig().roleId).toBe('7');
  });

  test('a saved role the bot can no longer give gets a warning', async () => {
    const { panel } = createTestPanel({ ...baseConfig, roleId: '50', rewards: [{ targetId: '50', value: 5 }] });

    expect(JSON.stringify(await renderJson(panel, 'general', fakeGuild({ roleIds: ['50'], highRoles: ['50'] })))).toContain("I can't give this role");
    expect(JSON.stringify(await renderJson(panel, 'lists', fakeGuild({ roleIds: ['50'], highRoles: ['50'] })))).toContain('not below my highest role');
  });
});

describe('personal panels', () => {
  interface Profile {
    name: string | null;
    public: boolean;
    servers: string[];
  }

  /** A personal panel over in-memory profiles, by user. */
  function createProfilePanel(profiles: Record<string, Profile>) {
    const patch = (userId: string, changes: Partial<Profile>) => {
      profiles[userId] = { ...(profiles[userId] ?? { name: null, public: false, servers: [] }), ...changes };
      return Promise.resolve();
    };
    return createSettingsPanel<Profile>({
      id: 'profile',
      scope: 'user',
      title: () => 'Profile',
      permissions: [],
      load: (userId) => Promise.resolve(profiles[userId] ?? { name: null, public: false, servers: [] }),
      notConfigured: () => 'Not set up',
      settings: [
        {
          type: 'text',
          key: 'name',
          maxLength: 20,
          required: true,
          validate: (text) => (/^[a-z]+$/.test(text) ? null : 'Only letters'),
          formatValue: (value) => value.toUpperCase(),
          label: () => 'Name',
          description: () => '',
          get: (profile) => profile.name,
          set: (userId, name) => patch(userId, { name }),
        },
        {
          type: 'boolean',
          key: 'public',
          hidden: (profile) => profile.name === null,
          label: () => 'Public',
          description: () => '',
          get: (profile) => profile.public,
          set: (userId, value) => patch(userId, { public: value }),
        },
        {
          type: 'multiChoice',
          key: 'servers',
          hidden: (profile) => !profile.public,
          options: () => [
            { value: 'a', label: 'Server A' },
            { value: 'b', label: 'Server B' },
          ],
          placeholder: () => 'Pick servers',
          noOptions: () => 'No servers',
          label: () => 'Servers',
          description: () => '',
          get: (profile) => profile.servers,
          set: (userId, servers) => patch(userId, { servers }),
        },
      ],
    });
  }

  const t = getTranslate('en');
  /** Used by a user in DMs, where there's no server. */
  const inDms = (userId: string): SettingsContext => ({ client: {} as Client, guild: null, userId });
  const render = async (panel: ReturnType<typeof createProfilePanel>, userId: string) => JSON.stringify(await panel.render(inDms(userId), t));

  test('are saved for whoever uses them, also in DMs, and show settings once they matter', async () => {
    const profiles: Record<string, Profile> = {};
    const panel = createProfilePanel(profiles);
    expect(await render(panel, 'ann')).not.toContain('Public');

    const { modal } = await panel.handle(inDms('ann'), parseSettingsCustomId('settings:profile:_:name')!, { type: 'button' }, t);
    expect(modal?.optional).toBe(false);
    expect(modal!.submit(typed('Ann 1'))).toEqual({ error: 'Only letters' });
    const result = await panel.submitModal(inDms('ann'), parseSettingsCustomId(modal!.customId)!, typed('ann'), t);
    await result.save?.();

    expect(profiles).toEqual({ ann: { name: 'ann', public: false, servers: [] } });
    const shown = await render(panel, 'ann');
    expect(shown).toContain('> ANN');
    expect(shown).toContain('Public');
    expect(shown).not.toContain('Pick servers');
  });

  test('hidden settings change nothing when clicked on an older panel', async () => {
    const profiles: Record<string, Profile> = {};
    const panel = createProfilePanel(profiles);
    const result = await panel.handle(inDms('bo'), parseSettingsCustomId('settings:profile:_:public:-:0')!, { type: 'button' }, t);
    expect(result.outdated).toBe(true);
    expect(profiles).toEqual({});
  });

  test('multi selects save only options there are, and can be cleared', async () => {
    const profiles: Record<string, Profile> = { cy: { name: 'cy', public: true, servers: ['a'] } };
    const panel = createProfilePanel(profiles);
    expect(await render(panel, 'cy')).toContain('Pick servers');

    const pick = async (values: string[]) =>
      (await panel.handle(inDms('cy'), parseSettingsCustomId('settings:profile:_:servers')!, { type: 'select', values }, t)).save?.();
    await pick(['a', 'b', 'gone']);
    expect(profiles.cy!.servers).toEqual(['a', 'b']);
    await pick([]);
    expect(profiles.cy!.servers).toEqual([]);
  });
});

test('tips are the list, or the list of the page shown, and nothing when the translation is missing', () => {
  expect(tipsFor(['a', 'b'], '_')).toEqual(['a', 'b']);
  expect(tipsFor({ general: ['a'], rewards: ['b'] }, 'rewards')).toEqual(['b']);
  expect(tipsFor({ general: ['a'] }, 'rewards')).toEqual([]);
  // i18next answers with the key itself when there's no translation
  expect(tipsFor('starboard.tips', '_')).toEqual([]);
  expect(tipsFor(undefined, '_')).toEqual([]);
});

describe('picture settings', () => {
  const PICTURE = 'https://cdn.example/avatar.png';
  const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);

  afterEach(() => spyOn(globalThis, 'fetch').mockRestore());

  /** A panel with one picture, which notes every picture it's given. */
  function createPicturePanel(initial: string | null) {
    let url = initial;
    const saved: (Uint8Array | null)[] = [];
    const panel = createSettingsPanel<{ url: string | null }>({
      id: 'look',
      title: () => 'Look',
      permissions: ['ManageGuild'],
      load: () => Promise.resolve({ url }),
      notConfigured: () => 'Not set up',
      settings: [
        {
          type: 'picture',
          key: 'avatar',
          label: () => 'Avatar',
          description: () => '',
          none: () => 'Uses the global one',
          clear: () => 'Use the global one',
          maxSize: 100,
          get: (config) => config.url,
          set(_, picture) {
            saved.push(picture);
            url = picture ? PICTURE : null;
            return Promise.resolve();
          },
        },
      ],
    });
    return { panel, saved };
  }

  const file = (changes: Partial<Attachment> = {}) => ({ url: 'https://cdn.example/upload.png', contentType: 'image/png', size: 4, ...changes }) as Attachment;

  async function submitPicture(panel: ReturnType<typeof createPicturePanel>['panel'], input: Partial<ModalInput>) {
    const t = getTranslate('en');
    const { modal } = await panel.handle(inGuild(fakeGuild()), parseSettingsCustomId('settings:look:_:avatar:-:-')!, { type: 'button' }, t);
    expect(modal?.upload).toBeDefined();
    return panel.submitModal(inGuild(fakeGuild()), parseSettingsCustomId(modal!.customId)!, { text: '', files: [], clear: false, ...input }, t);
  }

  test('show the picture there is, or what is worn without one', async () => {
    const t = getTranslate('en');
    expect(JSON.stringify(await createPicturePanel(PICTURE).panel.render(inGuild(fakeGuild()), t))).toContain(PICTURE);
    expect(JSON.stringify(await createPicturePanel(null).panel.render(inGuild(fakeGuild()), t))).toContain('Uses the global one');
  });

  test('save an uploaded picture as it is', async () => {
    spyOn(globalThis, 'fetch').mockResolvedValue(new Response(PNG));
    const { panel, saved } = createPicturePanel(null);
    await (await submitPicture(panel, { files: [file()] })).save?.();
    expect(saved).toEqual([PNG]);
  });

  test('take the picture off with the box, and change nothing without a picture or the box', async () => {
    const { panel, saved } = createPicturePanel(PICTURE);
    await (await submitPicture(panel, {})).save?.();
    expect(saved).toEqual([]);
    await (await submitPicture(panel, { clear: true })).save?.();
    expect(saved).toEqual([null]);
  });

  test('turn down files that are no pictures or too big', async () => {
    const { panel, saved } = createPicturePanel(null);
    expect((await submitPicture(panel, { files: [file({ contentType: 'application/pdf' })] })).error).toBeDefined();
    expect((await submitPicture(panel, { files: [file({ size: 101 })] })).error).toBeDefined();
    expect(saved).toEqual([]);
  });

  test("are refused when the picture can't be gotten from Discord", async () => {
    spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 404 }));
    const { panel, saved } = createPicturePanel(null);
    const result = await submitPicture(panel, { files: [file()] });
    expect(await result.save!().catch((error: unknown) => error)).toBeInstanceOf(SettingsRefusal);
    expect(saved).toEqual([]);
  });
});
