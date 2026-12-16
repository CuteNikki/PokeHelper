'use client';

import type { ServerAnswer } from 'bot/api';
import { Hash } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select';

/** The value of the option for no channel, as a select's options can't have an empty one. */
const NONE = 'none';

interface ChannelSelectProps {
  id: string;
  server: ServerAnswer;
  value: string | null;
  /** What picking no channel does, as an option. Without it, one has to be picked. */
  none?: string;
  disabled?: boolean;
  className?: string;
  onChange: (channelId: string | null) => void;
}

/** One of the server's channels that messages are posted in, by their categories. */
export function ChannelSelect({ id, server, value, none, disabled, className, onChange }: ChannelSelectProps) {
  const t = useTranslations('pickers');
  // Ones the bot can't even see aren't worth listing
  const channels = server.channels.filter((channel) => channel.isText && channel.canView);
  /** The channels by their category, in Discord's order, which keeps them together. */
  const groups = Map.groupBy(channels, (channel) => channel.categoryId);
  // One that was deleted isn't there, so a new one has to be picked
  const shown = value === null && none ? NONE : (channels.find((channel) => channel.id === value)?.id ?? '');

  return (
    <Select value={shown} disabled={disabled} onValueChange={(picked) => onChange(picked === NONE ? null : picked)}>
      <SelectTrigger id={id} className={className}>
        <SelectValue placeholder={t('pickChannel')} />
      </SelectTrigger>
      {/* Under the field and scrolling, as a server's channels would fill the screen */}
      <SelectContent position='popper' align='end' className='max-h-80'>
        {none && (
          <SelectGroup>
            <SelectItem value={NONE}>{none}</SelectItem>
          </SelectGroup>
        )}
        {[...groups].map(([categoryId, list], index) => (
          <SelectGroup key={categoryId ?? ''}>
            {(index > 0 || none) && <SelectSeparator />}
            {categoryId && <SelectLabel className='uppercase'>{server.categories.find((category) => category.id === categoryId)?.name}</SelectLabel>}
            {list.map((channel) => (
              <SelectItem key={channel.id} value={channel.id} disabled={!channel.canPost}>
                <Hash />
                <span className='truncate'>{channel.name}</span>
                {!channel.canPost && <span className='text-xs'>{t('noAccess')}</span>}
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}
