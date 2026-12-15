import { Hand } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Chat, type ChatMessage } from '@/components/home/chat';
import { Box, BoxTitle, RICH } from '@/components/home/discord';

/** The bot's messages in here say what it really says, in both languages. */

export function GeneralChat() {
  const t = useTranslations('demos.general');
  const messages: ChatMessage[] = [
    {
      from: 'bot',
      content: (
        <Box bar='border-l-[#57f287]' className='flex gap-3'>
          <div className='min-w-0 flex-1'>
            <BoxTitle>{t('title')}</BoxTitle>
            <p className='mt-1'>{t.rich('welcome', RICH)}</p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- Small already */}
          <img src='/pictures/mira.webp' alt='' className='size-16 shrink-0' />
        </Box>
      ),
    },
    { from: 'professor', content: <p>{t('hello')}</p> },
    { from: 'mira', content: <p>{t('answer')}</p> },
    {
      from: 'bot',
      content: (
        <Box>
          <BoxTitle>{t('levelUp')}</BoxTitle>
          <p className='mt-1'>{t.rich('level', RICH)}</p>
        </Box>
      ),
    },
    { from: 'mira', content: <p>{t('envy')}</p> },
  ];
  return <Chat channel='general' label={t('label')} messages={messages} start={2} className='h-104 lg:h-[clamp(20rem,100svh-21rem,28rem)]' />;
}

export function CountingChat() {
  const t = useTranslations('demos.counting');
  const messages: ChatMessage[] = [
    { from: 'professor', content: <p>148</p> },
    { from: 'mira', content: <p>149</p> },
    { from: 'professor', content: <p>15 * 10</p> },
    { from: 'mira', content: <p>152</p> },
    {
      from: 'bot',
      content: (
        <p>
          {t.rich('wrong', RICH)}
          <br />
          ❤️❤️🖤 {t.rich('lives', RICH)}
        </p>
      ),
    },
    { from: 'professor', content: <p>151</p> },
  ];
  return <Chat channel={t('channel')} label={t('label')} messages={messages} start={3} className='h-80' />;
}

export function TicketChat() {
  const t = useTranslations('demos.ticket');
  const messages: ChatMessage[] = [
    {
      from: 'bot',
      content: (
        <Box>
          <BoxTitle>{t('title')}</BoxTitle>
          <p className='mt-2 font-bold'>{t('question')}</p>
          <p className='mt-1 border-l-4 border-discord-grey pl-3'>{t('problem')}</p>
        </Box>
      ),
    },
    {
      from: 'bot',
      content: (
        <p>
          <Hand className='mr-1 inline size-4 align-text-bottom' />
          {t.rich('claimed', RICH)}
        </p>
      ),
    },
    { from: 'professor', content: <p>{t('advice')}</p> },
    { from: 'mira', content: <p>{t('thanks')}</p> },
  ];
  return <Chat channel='support-0042' label={t('label')} messages={messages} start={2} className='h-80' />;
}
