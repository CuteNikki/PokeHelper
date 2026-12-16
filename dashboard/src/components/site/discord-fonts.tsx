import { preload } from 'react-dom';

import { commonDiscordFonts, discordFontFaces } from '@/lib/discord-fonts';

/** Discord's font, for pages that show its messages. Nothing if its files aren't there. */
export function DiscordFonts() {
  if (!discordFontFaces) return null;
  for (const href of commonDiscordFonts) preload(href, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  return (
    <style href='discord-fonts' precedence='default'>
      {discordFontFaces}
    </style>
  );
}
