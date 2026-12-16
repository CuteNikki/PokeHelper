'use client';

import type { ServerAnswer, ServerChannel } from 'bot/api';
import { Hash } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { type SearchGroup, SearchSelect } from '@/components/search-select';

/** The value of the option for no channel, which can't be empty, as that's one that was deleted. */
const NONE = 'none';

/** The kinds that role menus and custom messages can be posted in. */
export const POST_CHANNELS: ServerChannel['kind'][] = ['text', 'announcement'];

interface ChannelSelectProps {
  id: string;
  server: ServerAnswer;
  /** Undefined while nothing was picked yet, which no channel isn't. */
  value: string | null | undefined;
  /** What picking no channel does, as an option. Without it, one has to be picked. */
  none?: string;
  /** The kinds of channels it can be, or all that messages can be posted in. */
  kinds?: ServerChannel['kind'][];
  /** Channels the bot can post in, but is missing something else it needs there. */
  blocked?: string[];
  disabled?: boolean;
  className?: string;
  onChange: (channelId: string | null) => void;
}

/** One of the server's channels that messages are posted in, by their categories. */
export function ChannelSelect({ id, server, value, none, kinds, blocked, disabled, className, onChange }: ChannelSelectProps) {
  const t = useTranslations('pickers');
  // Ones the bot can't even see aren't worth listing
  const channels = server.channels.filter((channel) => channel.isText && channel.canView && (kinds?.includes(channel.kind) ?? true));
  const canUse = (channel: ServerChannel) => channel.canPost && !blocked?.includes(channel.id);
  /** The channels by their category, in Discord's order, which keeps them together. */
  const groups = [...Map.groupBy(channels, (channel) => channel.categoryId)].map(([categoryId, list]): SearchGroup => ({
    id: categoryId ?? '',
    title: server.categories.find((category) => category.id === categoryId)?.name,
    options: list.map((channel) => ({
      value: channel.id,
      name: channel.name,
      disabled: !canUse(channel),
      label: (
        <>
          <Hash />
          <span className='truncate'>{channel.name}</span>
          {!canUse(channel) && <span className='shrink-0 text-xs'>{t('noAccess')}</span>}
        </>
      ),
    })),
  }));
  if (none) groups.unshift({ id: NONE, options: [{ value: NONE, name: none }] });

  return (
    <SearchSelect
      id={id}
      value={value ?? (none && value === null ? NONE : '')}
      groups={groups}
      placeholder={t('pickChannel')}
      searchLabel={t('searchTextChannel')}
      disabled={disabled}
      className={className}
      onChange={(picked) => onChange(picked === NONE ? null : picked)}
    />
  );
}
