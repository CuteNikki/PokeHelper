import type { APIEmbed, APIEmbedField } from 'discord.js';

import { escapeHtml, inline, markdown, type Names } from './markdown';

/** Embeds as HTML, laid out like Discord's: author, title, description and fields left, a thumbnail right, then picture and footer. */

/** How Discord sizes a picture: shrunk to fit in a box, never made bigger. */
function fit(width: number | undefined, height: number | undefined, maxWidth: number, maxHeight: number) {
  if (!width || !height) return { width: maxWidth, height: maxHeight };
  const scale = Math.min(1, maxWidth / width, maxHeight / height);
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/**
 * Where each field goes on Discord's 12 column grid: inline fields share a row, up to 3, evenly; the others take a row of their own.
 * Returns `grid-column` values like `1 / 5`.
 */
export function fieldColumns(fields: Pick<APIEmbedField, 'inline'>[]): string[] {
  const columns: string[] = [];
  let row: number[] = [];
  const endRow = () => {
    const span = 12 / row.length;
    row.forEach((_, i) => columns.push(`${1 + i * span} / ${1 + (i + 1) * span}`));
    row = [];
  };
  fields.forEach((field, i) => {
    if (!field.inline) {
      if (row.length) endRow();
      columns.push('1 / 13');
      return;
    }
    row.push(i);
    if (row.length === 3) endRow();
  });
  if (row.length) endRow();
  return columns;
}

/** The footer's time as Discord writes it: "Today at 22:34", "Yesterday at 22:34", or the date and time. */
export function footerTime(iso: string, names: Pick<Names, 'locale' | 'timeZone'>, now = new Date()): string {
  const date = new Date(iso);
  const day = (value: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: names.timeZone }).format(value);
  const time = new Intl.DateTimeFormat(names.locale, { timeStyle: 'short', timeZone: names.timeZone }).format(date);
  if (day(date) === day(now)) return `Today at ${time}`;
  if (day(date) === day(new Date(now.getTime() - 24 * 3600 * 1000))) return `Yesterday at ${time}`;
  return `${new Intl.DateTimeFormat(names.locale, { dateStyle: 'short', timeZone: names.timeZone }).format(date)} ${time}`;
}

const link = (url: string | undefined, className: string, content: string) =>
  url ? `<a class="${className} link" href="${escapeHtml(url)}">${content}</a>` : `<span class="${className}">${content}</span>`;

/** One embed. `media` turns a URL like `attachment://card.png` into the picture sent with the message. */
export function embed(value: APIEmbed, names: Names, media: (url: string) => string): string {
  const parts: string[] = [];
  // The site a link preview is from, which Discord adds above the rest
  if (value.provider?.name) parts.push(`<div class="embed-provider">${link(value.provider.url, 'embed-provider-name', escapeHtml(value.provider.name))}</div>`);
  if (value.author?.name) {
    const icon = value.author.icon_url ? `<img class="embed-author-icon" alt="" src="${escapeHtml(media(value.author.icon_url))}">` : '';
    parts.push(`<div class="embed-author">${icon}${link(value.author.url, 'embed-author-name', escapeHtml(value.author.name))}</div>`);
  }
  if (value.title) parts.push(`<div class="embed-title">${link(value.url, 'embed-title-text', inline(value.title, names))}</div>`);
  if (value.description) parts.push(`<div class="embed-description markup">${markdown(value.description, names)}</div>`);
  if (value.fields?.length) {
    const columns = fieldColumns(value.fields);
    const fields = value.fields
      .map(
        (field, i) =>
          `<div class="embed-field" style="grid-column: ${columns[i]}"><div class="embed-field-name">${inline(field.name, names)}</div><div class="embed-field-value markup">${markdown(field.value, names)}</div></div>`,
      )
      .join('');
    parts.push(`<div class="embed-fields">${fields}</div>`);
  }
  if (value.image?.url) {
    const size = fit(value.image.width, value.image.height, 400, 300);
    parts.push(
      `<div class="embed-image" style="max-width: ${size.width}px; aspect-ratio: ${size.width} / ${size.height}"><img alt="" src="${escapeHtml(media(value.image.url))}"></div>`,
    );
  }
  if (value.thumbnail?.url) {
    const size = fit(value.thumbnail.width, value.thumbnail.height, 80, 80);
    parts.push(
      `<div class="embed-thumbnail"><img alt="" src="${escapeHtml(media(value.thumbnail.url))}" style="width: ${size.width}px; height: ${size.height}px"></div>`,
    );
  }
  if (value.footer?.text || value.timestamp) {
    const icon = value.footer?.icon_url ? `<img class="embed-footer-icon" alt="" src="${escapeHtml(media(value.footer.icon_url))}">` : '';
    const text = [value.footer?.text && escapeHtml(value.footer.text), value.timestamp && footerTime(value.timestamp, names)].filter(Boolean);
    parts.push(`<div class="embed-footer">${icon}<span class="embed-footer-text">${text.join('<span class="embed-footer-separator">•</span>')}</span></div>`);
  }
  const color = value.color != null ? ` style="--embed-color: #${value.color.toString(16).padStart(6, '0')}"` : '';
  const thumbnail = value.thumbnail?.url ? ' has-thumbnail' : '';
  return `<article class="embed"${color}><div class="embed-grid${thumbnail}">${parts.join('')}</div></article>`;
}
