/**
 * The actions of /react and /interact, each named like its category on nekos.best, which has their GIFs. Each is a subcommand, so
 * typing its name finds it, and Discord allows 25 subcommands in a command. The texts are under `actions` in the messages files.
 */

/** Actions on your own, like blushing, with their command descriptions. */
export const REACTIONS = {
  angry: 'Be angry',
  blush: 'Blush',
  bored: 'Be bored',
  clap: 'Clap',
  confused: 'Be confused',
  cry: 'Cry',
  dance: 'Dance',
  facepalm: 'Facepalm',
  happy: 'Be happy',
  laugh: 'Laugh',
  lurk: 'Lurk',
  nod: 'Nod',
  nope: 'Say nope',
  pout: 'Pout',
  shocked: 'Be shocked',
  shrug: 'Shrug',
  sip: 'Take a sip',
  sleep: 'Fall asleep',
  smile: 'Smile',
  smug: 'Look smug',
  tableflip: 'Flip a table',
  think: 'Think',
  thumbsup: 'Give a thumbs up',
  wave: 'Wave',
  wink: 'Wink',
} as const;

/** Actions on someone else, like hugging them, with their command descriptions. */
export const INTERACTIONS = {
  bite: 'Bite someone',
  blowkiss: 'Blow someone a kiss',
  bonk: 'Bonk someone',
  carry: 'Carry someone',
  cuddle: 'Cuddle someone',
  feed: 'Feed someone',
  handhold: "Hold someone's hand",
  handshake: "Shake someone's hand",
  highfive: 'High-five someone',
  hug: 'Hug someone',
  kick: 'Kick someone',
  kiss: 'Kiss someone',
  lappillow: 'Let someone rest on your lap',
  pat: 'Pat someone',
  peck: 'Give someone a peck',
  poke: 'Poke someone',
  punch: 'Punch someone',
  slap: 'Slap someone',
  tickle: 'Tickle someone',
  yeet: 'Yeet someone',
} as const;

export type Reaction = keyof typeof REACTIONS;
export type Interaction = keyof typeof INTERACTIONS;

export const isReaction = (name: string): name is Reaction => Object.hasOwn(REACTIONS, name);
export const isInteraction = (name: string): name is Interaction => Object.hasOwn(INTERACTIONS, name);
