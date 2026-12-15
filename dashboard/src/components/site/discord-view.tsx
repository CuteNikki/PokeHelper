import { cn } from 'cn';
import { useLocale } from 'next-intl';

import { discordView, type DiscordViewName } from '@/lib/discord-messages';

/** Messages as Discord shows them, in its theme to match the site's. The HTML is made from the bot's own messages, not by anyone else. */
export function DiscordHtml({ html, className }: { html: string; className?: string }) {
  return <div className={cn('chat', className)} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** The bot's real messages, in the page's language, with what they show for those who can't see it. */
export function DiscordView({ name, label, className }: { name: DiscordViewName; label?: string; className?: string }) {
  const html = discordView(useLocale(), name);
  return (
    <div role={label ? 'group' : undefined} aria-label={label} className={cn('discord-view', className)}>
      <DiscordHtml html={html} />
    </div>
  );
}
