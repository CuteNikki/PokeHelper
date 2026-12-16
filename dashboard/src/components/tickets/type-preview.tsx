'use client';

import type { TicketTypeAnswer, TicketTypeSettings } from 'bot/api';
import { Hash, MessagesSquare } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { toHex } from '@/components/editor/color-picker';
import { MessageFrame } from '@/components/editor/message-preview';
import { useTimeZone } from '@/components/local-time';
import { emojiImage, markdown } from '@/lib/discord/markdown';
import { namesOf } from '@/lib/discord/names';
import { namesToMentions } from '@/lib/mentions';
import { fillPlaceholders, type MessageData } from '@/lib/placeholders';
import { ticketName } from '@/lib/tickets';

interface TypePreviewProps {
  data: MessageData;
  settings: TicketTypeSettings;
  defaults: TicketTypeAnswer['defaults'];
}

/** A ticket as it opens: what it's called, and its first message, as if whoever looks at it had opened it. */
export function TypePreview({ data, settings, defaults }: TypePreviewProps) {
  const t = useTranslations('ticketsPage.preview');
  const names = namesOf(data, useLocale(), useTimeZone());
  const { server } = data;

  // Without the backslashes that keep a name from being read as formatting, as names of channels have none
  const username = fillPlaceholders('{user.username}', data).replaceAll(/\\(.)/g, '$1');
  const name = ticketName(
    settings.nameFormat?.trim() || defaults.nameFormat,
    { number: defaults.number, type: settings.name.trim(), user: username },
    settings.mode,
  );
  const PlaceIcon = settings.mode === 'thread' ? MessagesSquare : Hash;

  const staff = settings.staffRoleIds.filter((id) => server.roles.some((role) => role.id === id));
  const mentions = [`<@${server.member.id}>`, ...staff.map((id) => `<@&${id}>`)].join(' ');
  const opening = fillPlaceholders(namesToMentions(settings.openingText ?? '', server), data).trim() || fillPlaceholders(defaults.openingText, data);
  const answers = settings.questions
    .filter((question) => question.trim())
    .map((question) => `**${question.trim()}**\n> ${t('answer')}`)
    .join('\n\n');
  const footer = `-# ${defaults.footer.replace('{type}', () => settings.name.trim())}`;

  // Made by the bot's own markdown code, which escapes what it's given
  const text = (content: string) => <div className='markup text-display' dangerouslySetInnerHTML={{ __html: markdown(content, names) }} />;
  const button = (color: string, { label, emoji }: { label: string; emoji: string }) => (
    <span className={`button ${color}`}>
      <span className='contents' dangerouslySetInnerHTML={{ __html: emojiImage(emoji, names) }} />
      <span className='label'>{label}</span>
    </span>
  );
  const separator = <div className='separator small divider' />;

  return (
    <div className='grid grid-cols-1 gap-2'>
      <p className='flex min-w-0 items-center gap-1.5 text-sm font-medium'>
        <PlaceIcon role='img' aria-label={t(settings.mode)} className='size-4 shrink-0 text-muted-foreground' />
        <span className='truncate'>{name}</span>
      </p>
      <MessageFrame bot={data.bot} time={data.now}>
        <div className='components'>
          <div className='accent container' style={{ '--accent': toHex(defaults.color) } as React.CSSProperties}>
            {text(mentions)}
            {text(opening)}
            {answers && (
              <>
                {separator}
                {text(answers)}
              </>
            )}
            {separator}
            {text(footer)}
            <div className='action-row'>
              {button('danger', defaults.close)}
              {button('secondary', defaults.claim)}
            </div>
          </div>
        </div>
      </MessageFrame>
    </div>
  );
}
