'use client';

import type { ServerAnswer, TicketTypeAnswer, TicketTypeSettings } from 'bot/api';
import { Hash, MessagesSquare } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { useTimeZone } from '@/components/local-time';
import { emojiImage, markdown } from '@/lib/discord/markdown';
import { namesOf } from '@/lib/discord/names';
import { fillPlaceholders, type MessageData } from '@/lib/placeholders';
import { ticketName } from '@/lib/tickets';

/** The answers to a type's questions, as they are in a ticket. */
export function TicketAnswers({ data, questions }: { data: MessageData; questions: string[] }) {
  const t = useTranslations('ticketsPage.preview');
  const names = namesOf(data, useLocale(), useTimeZone());
  const text = questions.map((question) => `**${question.trim()}**\n> ${t('answer')}`).join('\n\n');
  // Made by the bot's own markdown code, which escapes what it's given
  return <div className='markup text-display' dangerouslySetInnerHTML={{ __html: markdown(text, names) }} />;
}

/** The buttons every ticket has. */
export function TicketButtons({ data, example }: { data: MessageData; example: TicketTypeAnswer['example'] }) {
  const names = namesOf(data, useLocale(), useTimeZone());
  const button = (color: string, { label, emoji }: { label: string; emoji: string }) => (
    <span className={`button ${color}`}>
      <span className='contents' dangerouslySetInnerHTML={{ __html: emojiImage(emoji, names) }} />
      <span className='label'>{label}</span>
    </span>
  );
  return (
    <div className='action-row'>
      {button('danger', example.close)}
      {button('secondary', example.claim)}
    </div>
  );
}

interface TicketPlaceProps {
  data: MessageData;
  settings: TicketTypeSettings;
  defaults: TicketTypeAnswer['defaults'];
  example: TicketTypeAnswer['example'];
}

/** What a ticket is called, as if whoever looks at it had opened it. */
export function TicketPlace({ data, settings, defaults, example }: TicketPlaceProps) {
  const t = useTranslations('ticketsPage.preview');
  // Without the backslashes that keep a name from being read as formatting, as names of channels have none
  const user = fillPlaceholders('{user.username}', data).replaceAll(/\\(.)/g, '$1');
  const name = ticketName(settings.nameFormat?.trim() || defaults.nameFormat, { number: example.number, type: settings.name.trim(), user }, settings.mode);
  const PlaceIcon = settings.mode === 'thread' ? MessagesSquare : Hash;
  return (
    <p className='flex min-w-0 items-center gap-1.5 text-sm font-medium'>
      <PlaceIcon role='img' aria-label={t(settings.mode)} className='size-4 shrink-0 text-muted-foreground' />
      <span className='truncate'>{name}</span>
    </p>
  );
}

/** The type's staff roles that are still there. */
export const staffOf = (server: ServerAnswer, { staffRoleIds }: TicketTypeSettings) => server.roles.filter((role) => staffRoleIds.includes(role.id));
