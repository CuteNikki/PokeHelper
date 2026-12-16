'use client';

import type { RoleMenuAnswer, RoleMenuSettings } from 'bot/api';
import { cn } from 'cn';
import { useLocale, useTranslations } from 'next-intl';

import { toHex } from '@/components/editor/color-picker';
import { MessageFrame } from '@/components/editor/message-preview';
import { useTimeZone } from '@/components/local-time';
import { emojiImage, markdown } from '@/lib/discord/markdown';
import { namesOf } from '@/lib/discord/names';
import { namesToMentions } from '@/lib/mentions';
import type { MessageData } from '@/lib/placeholders';
import { roleMenuText } from '@/lib/role-menus';

/** As many buttons as Discord puts in a row. */
const ROW = 5;

interface MenuPreviewProps {
  data: MessageData;
  menu: RoleMenuAnswer;
  settings: RoleMenuSettings;
  /** Whether it gives out roles, which a posted menu says when it doesn't. */
  isOn: boolean;
}

/** A menu as Discord shows it: the message the bot posts, or the reactions it adds to someone's message. */
export function MenuPreview({ data, menu, settings, isOn }: MenuPreviewProps) {
  const t = useTranslations('roleMenusPage.preview');
  const names = namesOf(data, useLocale(), useTimeZone());
  // Made by the bot's own markdown code, which escapes what it's given
  const emojiHtml = (emoji: string) => ({ __html: emojiImage(emoji, names) });
  const { roles } = settings;

  if (menu.style === 'reactions') {
    // An emoji that's on several roles is one reaction
    const emojis = [...new Set(roles.map(({ emoji }) => emoji))];
    return (
      <div className='discord-view overflow-hidden rounded-xl border p-4'>
        {/* The page doesn't know what the message says, only that it's there */}
        <div aria-hidden className='mb-3 grid gap-2 *:h-3 *:rounded-full *:bg-current *:opacity-15'>
          <span className='w-4/5' />
          <span className='w-3/5' />
        </div>
        {emojis.length > 0 ? (
          <div className='reactions'>
            {emojis.map((emoji) => (
              <span key={emoji} className='reaction'>
                <span className='contents' dangerouslySetInnerHTML={emojiHtml(emoji)} />
                <span className='reaction-count'>1</span>
              </span>
            ))}
          </div>
        ) : (
          <p className='markup text-(--text-muted)'>{t('noReactions')}</p>
        )}
      </div>
    );
  }

  const text = markdown(namesToMentions(roleMenuText(settings, menu.defaults, isOn), data.server), names);
  const rows = Array.from({ length: Math.ceil(roles.length / ROW) }, (_, index) => roles.slice(index * ROW, (index + 1) * ROW));
  return (
    <MessageFrame bot={data.bot} time={data.now}>
      <div className='components'>
        <div className='accent container' style={{ '--accent': toHex(menu.defaults.color) } as React.CSSProperties}>
          <div className='markup text-display' dangerouslySetInnerHTML={{ __html: text }} />
          {rows.map((row) => (
            <div key={row[0].roleId} className='action-row'>
              {row.map(({ roleId, emoji }) => (
                <span key={roleId} className={cn('button secondary', !isOn && 'disabled')} dangerouslySetInnerHTML={emojiHtml(emoji)} />
              ))}
            </div>
          ))}
          {roles.length === 0 && <p className='markup text-(--text-muted)'>{t('none')}</p>}
        </div>
      </div>
    </MessageFrame>
  );
}
