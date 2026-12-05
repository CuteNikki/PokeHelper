import { expect, test } from 'bun:test';
import { ComponentType, TextInputStyle } from 'discord.js';

import type { Names } from '../../../src/scripts/preview/markdown';
import { form } from '../../../src/scripts/preview/modal';

const names: Names = { users: {}, channels: {}, roles: {}, commands: {}, emojis: {}, locale: 'en-GB', timeZone: 'Europe/Berlin' };
const app = { name: 'Poke Helper', avatar: 'icon.png' };
const input = (extra: object) => ({ type: ComponentType.TextInput, custom_id: 'x', style: TextInputStyle.Short, ...extra }) as const;

test('a field is marked required unless it says otherwise', () => {
  const html = form(
    {
      custom_id: 'f',
      title: 'Prize',
      components: [
        { type: ComponentType.Label, label: 'Prize', component: input({ value: 'nitro' }) },
        { type: ComponentType.Label, label: 'Note', component: input({ required: false, placeholder: 'Optional' }) },
      ],
    },
    app,
    names,
  );
  expect(html.match(/form-required/g)).toHaveLength(1);
  expect(html).toContain('>nitro</div>');
  expect(html).toContain('<span class="form-placeholder">Optional</span>');
  expect(html).toContain('submitted to <strong>Poke Helper</strong>');
});

test('the older text field in an action row shows its own label', () => {
  const html = form(
    {
      custom_id: 'f',
      title: 'Old',
      components: [{ type: ComponentType.ActionRow, components: [input({ label: 'Reason', style: TextInputStyle.Paragraph })] }],
    },
    app,
    names,
  );
  expect(html).toContain('<div class="form-label">Reason<span class="form-required">*</span></div>');
  expect(html).toContain('class="form-input paragraph"');
});

test('a checked checkbox and a description', () => {
  const html = form(
    {
      custom_id: 'f',
      title: 'Suggest',
      components: [
        {
          type: ComponentType.Label,
          label: 'Anonymous',
          description: 'Hide your <name>',
          component: { type: ComponentType.Checkbox, custom_id: 'a', default: true },
        },
      ],
    },
    app,
    names,
  );
  expect(html).toContain('form-checkbox checked');
  expect(html).toContain('Hide your &lt;name&gt;');
  expect(html).not.toContain('form-required');
});
