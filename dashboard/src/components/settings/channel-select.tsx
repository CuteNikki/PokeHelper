'use client';

import type { ServerAnswer, ServerChannel } from 'bot/api';
import { useTranslations } from 'next-intl';

import { type SearchGroup, SearchSelect } from '@/components/search-select';
import { CHANNEL_ICONS } from '@/components/settings/targets';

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
  /** Another choice besides the channels, below no channel, which is given back by its value, like turning something off. */
  extra?: { value: string; name: string };
  /** The kinds of channels it can be, or all that messages can be posted in. */
  kinds?: ServerChannel['kind'][];
  /** Whether it's for posting in, which the bot then has to be allowed to. */
  isForPosts?: boolean;
  /** Channels where the bot is missing something else it needs there. */
  blocked?: string[];
  /** Channels everyone can see, which can't be picked for something private. */
  seenByEveryone?: string[];
  disabled?: boolean;
  className?: string;
  onChange: (channelId: string | null) => void;
}

/** One of the server's channels that messages are posted in, by their categories. */
export function ChannelSelect({
  id,
  server,
  value,
  none,
  extra,
  kinds,
  isForPosts = true,
  blocked,
  seenByEveryone,
  disabled,
  className,
  onChange,
}: ChannelSelectProps) {
  const t = useTranslations('pickers');
  // Ones the bot can't even see aren't worth listing
  const channels = server.channels.filter((channel) => (channel.isText || !isForPosts) && channel.canView && (kinds?.includes(channel.kind) ?? true));
  const canUse = (channel: ServerChannel) => (channel.canPost || !isForPosts) && !blocked?.includes(channel.id);
  const isPublic = (channel: ServerChannel) => seenByEveryone?.includes(channel.id) ?? false;
  /** The channels by their category, in Discord's order, which keeps them together. */
  const groups = [...Map.groupBy(channels, (channel) => channel.categoryId)].map(([categoryId, list]): SearchGroup => ({
    id: categoryId ?? '',
    title: server.categories.find((category) => category.id === categoryId)?.name,
    options: list.map((channel) => {
      const Icon = CHANNEL_ICONS[channel.kind];
      return {
        value: channel.id,
        name: channel.name,
        disabled: !canUse(channel) || isPublic(channel),
        label: (
          <>
            <Icon />
            <span className='truncate'>{channel.name}</span>
            {(isPublic(channel) || !canUse(channel)) && <span className='shrink-0 text-xs'>{t(isPublic(channel) ? 'seenByEveryone' : 'noAccess')}</span>}
          </>
        ),
      };
    }),
  }));
  const own = [...(none ? [{ value: NONE, name: none }] : []), ...(extra ? [extra] : [])];
  if (own.length > 0) groups.unshift({ id: NONE, options: own });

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
