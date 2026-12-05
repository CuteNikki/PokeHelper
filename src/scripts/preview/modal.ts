import {
  ComponentType,
  TextInputStyle,
  type APIComponentInLabel,
  type APIModalInteractionResponseCallbackComponent,
  type APIModalInteractionResponseCallbackData,
  type APITextInputComponent,
} from 'discord.js';

import { select } from './components';
import { escapeHtml, markdown, type Names } from './markdown';

/** A form (modal) as HTML, like Discord shows it over the chat: the app's icon and the title, a warning, the fields, Cancel and Submit. */

const CLOSE =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19.3 20.7a1 1 0 0 0 1.4-1.4L13.42 12l7.3-7.3a1 1 0 0 0-1.42-1.4L12 10.58l-7.3-7.3a1 1 0 0 0-1.4 1.42L10.58 12l-7.3 7.3a1 1 0 1 0 1.42 1.4L12 13.42l7.3 7.3Z"/></svg>';
const WARNING =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M10 3.1a2.37 2.37 0 0 1 4 0l8.71 14.75c.84 1.41-.26 3.15-2 3.15H3.29c-1.74 0-2.84-1.74-2-3.15L9.99 3.1Zm3.25 14.65a1.25 1.25 0 1 1-2.5 0 1.25 1.25 0 0 1 2.5 0ZM13.06 14l.37-5.94a1 1 0 0 0-1-1.06h-.87a1 1 0 0 0-1 1.06l.38 5.94a1.06 1.06 0 0 0 2.12 0Z" clip-rule="evenodd"/></svg>';
const CHECK =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8.99 17.5a1 1 0 0 1-.7-.29l-4.5-4.5a1 1 0 1 1 1.42-1.42l3.79 3.8 9.29-9.3a1 1 0 1 1 1.42 1.42l-10 10a1 1 0 0 1-.72.29Z"/></svg>';

function textInput(input: APITextInputComponent): string {
  const value = input.value ? escapeHtml(input.value) : '';
  const placeholder = !value && input.placeholder ? `<span class="form-placeholder">${escapeHtml(input.placeholder)}</span>` : '';
  const paragraph = input.style === TextInputStyle.Paragraph ? ' paragraph' : '';
  return `<div class="form-input${paragraph}">${value}${placeholder}</div>`;
}

/** What goes under a label: a text field, a checkbox or a select. */
function control(value: APIComponentInLabel, names: Names): string {
  switch (value.type) {
    case ComponentType.TextInput:
      return textInput(value);
    case ComponentType.Checkbox:
      return `<div class="form-checkbox${value.default ? ' checked' : ''}">${value.default ? CHECK : ''}</div>`;
    case ComponentType.StringSelect:
    case ComponentType.UserSelect:
    case ComponentType.RoleSelect:
    case ComponentType.MentionableSelect:
    case ComponentType.ChannelSelect:
      return select(value, names);
    default:
      return `<div class="unknown">form field type ${value.type}</div>`;
  }
}

/** Whether a field has to be filled in, which Discord marks with a red star. */
const isRequired = (value: APIComponentInLabel) => value.type === ComponentType.TextInput && value.required !== false;

function field(value: APIModalInteractionResponseCallbackComponent, names: Names): string {
  if (value.type === ComponentType.TextDisplay) return `<div class="markup">${markdown(value.content, names)}</div>`;
  if (value.type === ComponentType.Label) {
    const star = isRequired(value.component) ? '<span class="form-required">*</span>' : '';
    const description = value.description ? `<div class="form-description">${escapeHtml(value.description)}</div>` : '';
    return `<div class="form-field"><div class="form-label">${escapeHtml(value.label)}${star}</div>${description}${control(value.component, names)}</div>`;
  }
  // The older way, a text field in an action row, which carries its own label
  const input = value.components[0];
  if (!input) return '';
  const star = input.required !== false ? '<span class="form-required">*</span>' : '';
  return `<div class="form-field"><div class="form-label">${escapeHtml(input.label ?? '')}${star}</div>${textInput(input)}</div>`;
}

/** The whole form, centred over the dimmed chat. */
export function form(data: APIModalInteractionResponseCallbackData, app: { name: string; avatar: string }, names: Names): string {
  const fields = data.components.map((value) => field(value, names)).join('');
  return `<div class="form-backdrop"><div class="form">
<div class="form-header"><img class="form-icon" alt="" src="${app.avatar}"><h1 class="form-title">${escapeHtml(data.title)}</h1><div class="form-close">${CLOSE}</div></div>
<div class="form-body"><div class="form-warning">${WARNING}<div>This form will be submitted to <strong>${escapeHtml(app.name)}</strong>. Do not share passwords or other sensitive information.</div></div><div class="form-fields">${fields}</div></div>
<div class="form-actions"><div class="form-button secondary">Cancel</div><div class="form-button primary">Submit</div></div>
</div></div>`;
}
