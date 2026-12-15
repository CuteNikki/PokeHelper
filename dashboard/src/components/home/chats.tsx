import { Hand } from 'lucide-react';

import { Chat, type ChatMessage } from '@/components/home/chat';
import { Box, BoxTitle, Mention } from '@/components/home/discord';

/** The bot's messages in here say what it really says. */

const GENERAL: ChatMessage[] = [
  {
    from: 'bot',
    content: (
      <Box bar='border-l-[#57f287]' className='flex gap-3'>
        <div className='min-w-0 flex-1'>
          <BoxTitle>A wild Mira appeared!</BoxTitle>
          <p className='mt-1'>
            Welcome to <strong>Pallet Town</strong>, <Mention>Mira</Mention>! You&apos;re trainer <strong>#1,284</strong> here, have a look around and say hi.
          </p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- Small already */}
        <img src='/pictures/mira.webp' alt='' className='size-16 shrink-0' />
      </Box>
    ),
  },
  { from: 'professor', content: <p>Hey Mira, welcome! Which game are you playing?</p> },
  { from: 'mira', content: <p>Scarlet! Still looking for a shiny Eevee</p> },
  {
    from: 'bot',
    content: (
      <Box>
        <BoxTitle>Level up! 🎉</BoxTitle>
        <p className='mt-1'>
          <Mention>Professor</Mention> just reached <strong>level 27</strong>!
        </p>
      </Box>
    ),
  },
  { from: 'mira', content: <p>Oh, I want that too</p> },
];

export function GeneralChat() {
  return (
    <Chat
      channel='general'
      label='A chat where the bot welcomes someone new and congratulates a member on a new level'
      messages={GENERAL}
      start={2}
      className='h-104 lg:h-[clamp(20rem,100svh-21rem,28rem)]'
    />
  );
}

const COUNTING: ChatMessage[] = [
  { from: 'professor', content: <p>148</p> },
  { from: 'mira', content: <p>149</p> },
  { from: 'professor', content: <p>15 * 10</p> },
  { from: 'mira', content: <p>152</p> },
  {
    from: 'bot',
    content: (
      <p>
        Wrong number! That costs a life, but the count stays at <strong>150</strong>.
        <br />
        ❤️❤️🖤 <strong>2</strong> lives left.
      </p>
    ),
  },
  { from: 'professor', content: <p>151</p> },
];

export function CountingChat() {
  return <Chat channel='counting' label='People count together, and a wrong number costs a life' messages={COUNTING} start={3} className='h-80' />;
}

const TICKET: ChatMessage[] = [
  {
    from: 'bot',
    content: (
      <Box>
        <BoxTitle>Thanks for reaching out, Mira!</BoxTitle>
        <p className='mt-2 font-bold'>What do you need help with?</p>
        <p className='mt-1 border-l-4 border-discord-grey pl-3'>My shiny Eevee trade went through, but it never showed up in my box.</p>
      </Box>
    ),
  },
  {
    from: 'bot',
    content: (
      <p>
        <Hand className='mr-1 inline size-4 align-text-bottom' />
        <Mention>Professor</Mention> is on it and will help you from here.
      </p>
    ),
  },
  { from: 'professor', content: <p>Boxes can take a moment to sync. Could you restart the game and check Box 1?</p> },
  { from: 'mira', content: <p>It&apos;s there now! Thank you so much</p> },
];

export function TicketChat() {
  return <Chat channel='support-0042' label='A ticket in which the team helps a member' messages={TICKET} start={2} className='h-80' />;
}
