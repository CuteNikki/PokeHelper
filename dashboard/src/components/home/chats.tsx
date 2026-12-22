import { useLocale, useTranslations } from 'next-intl';

import { Chat } from '@/components/home/chat';
import { DiscordWindow } from '@/components/home/discord';
import { DiscordView } from '@/components/site/discord-view';
import { discordView, type DiscordViewName } from '@/lib/discord-messages';

/** Chats from the bot's real messages, in the page's language. */

/** How many messages are there from the beginning, and how tall it is, where it's not as usual. */
interface Shape {
  start?: number;
  className?: string;
}

const useMessages = (names: DiscordViewName[]) => {
  const locale = useLocale();
  return names.map((name) => discordView(locale, name));
};

export function GeneralChat({ start = 1, className = 'h-104 lg:h-[clamp(20rem,100svh-21rem,28rem)]' }: Shape) {
  const t = useTranslations('demos');
  const messages = useMessages(['welcome', 'chat-professor', 'level-up', 'chat-mira']);
  return <Chat channel={t('channels.general')} label={t('general')} messages={messages} start={start} className={className} />;
}

export function CountingChat({ start = 3, className = 'h-80' }: Shape) {
  const t = useTranslations('demos');
  const messages = useMessages(['counting-1', 'counting-2', 'counting-3', 'counting-4', 'counting-wrong']);
  return <Chat channel={t('channels.counting')} label={t('counting')} messages={messages} start={start} className={className} />;
}

export function TicketChat({ start = 1, className = 'h-112' }: Shape) {
  const t = useTranslations('demos');
  const messages = useMessages(['ticket', 'ticket-claim', 'ticket-advice', 'ticket-thanks']);
  return <Chat channel={t('channels.ticket')} label={t('ticket')} messages={messages} start={start} className={className} />;
}

export function RoleChat({ start = 1, className = 'h-104' }: Shape) {
  const t = useTranslations('demos');
  const messages = useMessages(['role-menu', 'role-menu-picked']);
  return <Chat channel={t('channels.roles')} label={t('roles')} messages={messages} start={start} className={className} />;
}

/** A rank card, as the bot answers `/rank`. */
export function RankChat() {
  const t = useTranslations('demos');
  return (
    <DiscordWindow channel={t('channels.general')} className='shadow-xl shadow-primary/10 dark:shadow-black/40'>
      <DiscordView name='rank' label={t('rank')} />
    </DiscordWindow>
  );
}
