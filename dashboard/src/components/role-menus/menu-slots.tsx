'use client';

import type { RoleMenuAnswer, RoleMenuSettings } from 'bot/api';
import { cn } from 'cn';
import { useLocale, useTranslations } from 'next-intl';

import { useTimeZone } from '@/components/local-time';
import { emojiImage, markdown } from '@/lib/discord/markdown';
import { namesOf } from '@/lib/discord/names';
import type { MessageData } from '@/lib/placeholders';

/** As many buttons as Discord puts in a row. */
const ROW = 5;

interface MenuSlotProps {
  data: MessageData;
  roles: RoleMenuSettings['roles'];
}

/** The names of things in Discord, for the bot's own markdown code, which escapes what it's given. */
const useNames = (data: MessageData) => namesOf(data, useLocale(), useTimeZone());

interface NoteProps {
  words: RoleMenuAnswer['words'];
  /** Whether the menu gives out roles, which a posted one says when it doesn't. */
  isOn: boolean;
}

function OffNote({ data, words, isOn }: NoteProps & { data: MessageData }) {
  const names = useNames(data);
  return isOn ? null : <div className='markup text-display' dangerouslySetInnerHTML={{ __html: markdown(`-# ${words.disabled}`, names) }} />;
}

/** Which emoji is which role, with the note that the menu is off where there are no buttons to have it. */
export function MenuRoles({ data, roles, note }: MenuSlotProps & { note?: NoteProps }) {
  const t = useTranslations('roleMenusPage.preview');
  const names = useNames(data);
  const lines = roles.map(({ roleId, emoji }) => `${emoji} <@&${roleId}>`).join('\n');
  return (
    <div className='grid grid-cols-1 gap-2'>
      {roles.length > 0 ? (
        <div className='markup text-display' dangerouslySetInnerHTML={{ __html: markdown(lines, names) }} />
      ) : (
        <p className='markup text-(--text-muted)'>{t('noList')}</p>
      )}
      {note && <OffNote data={data} {...note} />}
    </div>
  );
}

/** What roles are picked with. */
export function MenuButtons({ data, roles, words, isOn }: MenuSlotProps & NoteProps) {
  const t = useTranslations('roleMenusPage.preview');
  const names = useNames(data);
  const rows = Array.from({ length: Math.ceil(roles.length / ROW) }, (_, index) => roles.slice(index * ROW, (index + 1) * ROW));
  return (
    <div className='grid grid-cols-1 gap-2'>
      <OffNote data={data} words={words} isOn={isOn} />
      {roles.length === 0 && <p className='markup text-(--text-muted)'>{t('none')}</p>}
      {rows.map((row) => (
        <div key={row[0].roleId} className='action-row'>
          {row.map(({ roleId, emoji }) => (
            <span key={roleId} className={cn('button secondary', !isOn && 'disabled')} dangerouslySetInnerHTML={{ __html: emojiImage(emoji, names) }} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** The reactions the bot adds to a menu's message. */
export function MenuReactions({ data, roles }: MenuSlotProps) {
  const t = useTranslations('roleMenusPage.preview');
  const names = useNames(data);
  // An emoji that's on several roles is one reaction
  const emojis = [...new Set(roles.map(({ emoji }) => emoji))];
  if (emojis.length === 0) return <p className='markup text-(--text-muted)'>{t('noReactions')}</p>;
  return (
    <div className='reactions'>
      {emojis.map((emoji) => (
        <span key={emoji} className='reaction'>
          <span className='contents' dangerouslySetInnerHTML={{ __html: emojiImage(emoji, names) }} />
          <span className='reaction-count'>1</span>
        </span>
      ))}
    </div>
  );
}

/** Someone's message with the menu's reactions. */
export function OtherMessage(props: MenuSlotProps) {
  return (
    <div className='discord-view overflow-hidden rounded-xl border p-4'>
      {/* The page doesn't know what the message says, only that it's there */}
      <div aria-hidden className='mb-3 grid gap-2 *:h-3 *:rounded-full *:bg-current *:opacity-15'>
        <span className='w-4/5' />
        <span className='w-3/5' />
      </div>
      <MenuReactions {...props} />
    </div>
  );
}
