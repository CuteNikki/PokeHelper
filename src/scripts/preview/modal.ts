import {
  ComponentType,
  TextInputStyle,
  type APICheckboxGroupOption,
  type APIComponentInLabel,
  type APIModalInteractionResponseCallbackComponent,
  type APIModalInteractionResponseCallbackData,
  type APIRadioGroupOption,
  type APITextInputComponent,
} from 'discord.js';

import { select } from './components';
import { escapeHtml, markdown, type Names } from './markdown';

/**
 * A form (modal) as HTML, like Discord shows it over the chat: the app's icon and the title, a warning, the fields, Cancel and
 * Submit. Checked against copies of real ones with every kind of field.
 */

const CLOSE =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19.3 20.7a1 1 0 0 0 1.4-1.4L13.42 12l7.3-7.3a1 1 0 0 0-1.42-1.4L12 10.58l-7.3-7.3a1 1 0 0 0-1.4 1.42L10.58 12l-7.3 7.3a1 1 0 1 0 1.42 1.4L12 13.42l7.3 7.3Z"/></svg>';
const WARNING =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M10 3.1a2.37 2.37 0 0 1 4 0l8.71 14.75c.84 1.41-.26 3.15-2 3.15H3.29c-1.74 0-2.84-1.74-2-3.15L9.99 3.1Zm3.25 14.65a1.25 1.25 0 1 1-2.5 0 1.25 1.25 0 0 1 2.5 0ZM13.06 14l.37-5.94a1 1 0 0 0-1-1.06h-.87a1 1 0 0 0-1 1.06l.38 5.94a1.06 1.06 0 0 0 2.12 0Z" clip-rule="evenodd"/></svg>';
const CHECK =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M19.06 6.94a1.5 1.5 0 0 1 0 2.12l-8 8a1.5 1.5 0 0 1-2.12 0l-4-4a1.5 1.5 0 0 1 2.12-2.12L10 13.88l6.94-6.94a1.5 1.5 0 0 1 2.12 0Z" clip-rule="evenodd"/></svg>';
const RADIO =
  '<svg class="form-radio-indicator" viewBox="0 0 40 40" aria-hidden="true" shape-rendering="geometricPrecision"><circle class="base" cx="20" cy="20" r="20"/><circle class="fill" cx="20" cy="20" r="20"/><circle class="dot" cx="20" cy="20" r="8"/></svg>';
const UPLOAD =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.82 21.7c.17.05.14.3-.04.3H6a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4h7.5c.28 0 .5.22.5.5V5a5 5 0 0 0 5 5h2.5c.28 0 .5.22.5.5v2.3a.4.4 0 0 1-.68.27l-.2-.2a3 3 0 0 0-4.24 0l-4 4a3 3 0 0 0 0 4.25c.3.3.6.46.94.58Z"/><path fill="currentColor" d="M21.66 8c.03 0 .05-.03.04-.06a3 3 0 0 0-.58-.82l-4.24-4.24a3 3 0 0 0-.82-.58.04.04 0 0 0-.06.04V5a3 3 0 0 0 3 3h2.66ZM18.3 14.3a1 1 0 0 1 1.4 0l4 4a1 1 0 0 1-1.4 1.4L20 17.42V23a1 1 0 1 1-2 0v-5.59l-2.3 2.3a1 1 0 0 1-1.4-1.42l4-4Z"/></svg>';

function textInput(input: APITextInputComponent): string {
  const value = input.value ? escapeHtml(input.value) : '';
  const placeholder = !value && input.placeholder ? `<span class="form-placeholder">${escapeHtml(input.placeholder)}</span>` : '';
  const paragraph = input.style === TextInputStyle.Paragraph ? ' paragraph' : '';
  return `<div class="form-input${paragraph}">${value}${placeholder}</div>`;
}

/** A checkbox with its label beside it and the description under that, alone or in a group. */
const checkbox = (label: string, description: string | undefined, checked: boolean) =>
  `<div class="form-option${checked ? ' checked' : ''}"><div class="form-checkbox">${CHECK}</div><span class="form-option-label">${escapeHtml(label)}</span>${description ? `<div class="form-option-description">${escapeHtml(description)}</div>` : ''}</div>`;

const radio = (option: APIRadioGroupOption) =>
  `<div class="form-option radio${option.default ? ' checked' : ''}">${RADIO}<span class="form-option-label">${escapeHtml(option.label)}</span>${option.description ? `<div class="form-option-description">${escapeHtml(option.description)}</div>` : ''}</div>`;

const group = (options: string[]) => `<div class="form-group">${options.join('')}</div>`;

function fileUpload(max = 1): string {
  const limit = max === 1 ? 'Upload a file under 1 GB.' : `Upload up to ${max} files under 1 GB.`;
  return `<div class="form-upload">${UPLOAD}<div>Drop files here or <span class="form-link">browse</span></div><div class="form-upload-limit">${limit}</div></div>`;
}

/** What goes under a label: a text field, choices, a select or a file upload. */
function control(value: APIComponentInLabel, names: Names): string {
  switch (value.type) {
    case ComponentType.TextInput:
      return textInput(value);
    case ComponentType.CheckboxGroup:
      return group(value.options.map((option: APICheckboxGroupOption) => checkbox(option.label, option.description, option.default ?? false)));
    case ComponentType.RadioGroup:
      return group(value.options.map(radio));
    case ComponentType.FileUpload:
      return fileUpload(value.max_values);
    case ComponentType.StringSelect:
      return select(value, names);
    // Selects Discord fills itself, with members, roles or channels, can be searched by typing
    case ComponentType.UserSelect:
    case ComponentType.RoleSelect:
    case ComponentType.MentionableSelect:
    case ComponentType.ChannelSelect:
      return select(value, names).replace('class="select', 'class="select searchable');
    default:
      return `<div class="unknown">form field type ${value.type}</div>`;
  }
}

/** Whether a field has to be filled in, which Discord marks with a red star: all are, unless they say otherwise. */
const isRequired = (value: APIComponentInLabel) => value.type !== ComponentType.Checkbox && value.required !== false;

/** A one-line text field sits 4px lower than the other fields, as on Discord. */
const isShortText = (value: APIComponentInLabel) => value.type === ComponentType.TextInput && value.style !== TextInputStyle.Paragraph;

function labelled(label: string, description: string | undefined, required: boolean, short: boolean, content: string): string {
  const star = required ? '<span class="form-required">*</span>' : '';
  const text = description ? `<div class="form-description">${escapeHtml(description)}</div>` : '';
  return `<div class="form-field${short ? ' short' : ''}"><div class="form-label">${escapeHtml(label)}${star}</div>${text}${content}</div>`;
}

function field(value: APIModalInteractionResponseCallbackComponent, names: Names): string {
  if (value.type === ComponentType.TextDisplay) return `<div class="markup text-display">${markdown(value.content, names)}</div>`;
  if (value.type === ComponentType.Label) {
    // A lone checkbox has its label beside it, not above
    if (value.component.type === ComponentType.Checkbox) return checkbox(value.label, value.description, value.component.default ?? false);
    return labelled(value.label, value.description, isRequired(value.component), isShortText(value.component), control(value.component, names));
  }
  // The older way, a text field in an action row, which carries its own label
  const input = value.components[0];
  if (!input) return '';
  return labelled(input.label ?? '', undefined, input.required !== false, input.style !== TextInputStyle.Paragraph, textInput(input));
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
