import type { Director } from './director';

/**
 * The guides, one for each feature that's set up in the dashboard: where it starts, what's in the database before it does, and its steps.
 * Captions say what's done in a few words, in the docs' own voice.
 */
export interface Guide {
  /** The docs page it's on, which is also its file name. */
  name: string;
  /** The dashboard page it starts on: after the server's address, like `/welcome`, or one's own, like `/me/reminders`. */
  path: string;
  /** SQL run on the emptied database first, for what the guide needs to be there already. */
  seed?: string[];
  play: (director: Director) => Promise<void>;
}

export const GUIDES: Guide[] = [
  {
    name: 'welcome',
    path: '/welcome',
    play: async (d) => {
      await d.say({ en: 'Greet everyone who joins', de: 'Begrüße alle, die neu dazukommen' });
      await d.look(d.region('welcomePage.general'));
      await d.say({ en: 'Pick where the message goes', de: 'Wähl, wo die Nachricht hinkommt' });
      await d.pick(d.combobox('welcomePage.channel'), d.name('welcome'));
      await d.look(d.region('editor.message'), 1.4);
      await d.say({ en: 'Start from an example', de: 'Fang mit einem Beispiel an' });
      await d.example('editor.example.steps.name');
      await d.say({ en: 'Click a part to change it', de: 'Klick auf einen Teil, um ihn zu ändern' });
      const parts = d.frame.getByRole('list', { name: d.t('editor.list.label') });
      // By what it shows, as its handle's name starts with the part's name too in German, but shows only an icon
      await d.click(
        parts
          .getByRole('button')
          .filter({ hasText: new RegExp(`^${d.t('editor.types.text')}`) })
          .first(),
      );
      await d.click(parts.getByRole('textbox', { name: d.t('editor.text.field') }));
      await d.press('Control+End');
      await d.type(d.in({ en: ' Have fun!', de: ' Viel Spaß!' }));
      await d.look(d.region('editor.preview.title'), 1.4);
      await d.say({ en: 'The preview shows it the way Discord will', de: 'Die Vorschau zeigt sie so, wie Discord es tut' });
      await d.save();
      await d.say({ en: 'Save, and it greets the next one who joins', de: 'Speichern, und sie begrüßt, wer als Nächstes kommt' });
    },
  },
  {
    name: 'custom-messages',
    path: '/custom-messages',
    play: async (d) => {
      await d.say({ en: 'Post messages of your own, like rules', de: 'Poste eigene Nachrichten, wie Regeln' });
      await d.click(d.button('customMessagesPage.new.button'));
      const dialog = d.dialog();
      await d.look(dialog, 1.8);
      await d.click(d.textbox('customMessagesPage.name.label', dialog));
      await d.type(d.in({ en: 'Rules', de: 'Regeln' }));
      await d.say({ en: 'Name it and pick its channel', de: 'Gib ihr einen Namen und einen Kanal' });
      await d.pick(d.combobox('customMessagesPage.channel.label', dialog), d.name('rules'));
      await d.click(d.button('customMessagesPage.new.create'));
      await d.look(d.region('editor.message'), 1.4);
      await d.say({ en: 'Start from an example', de: 'Fang mit einem Beispiel an' });
      await d.example('customMessagesPage.examples.rules.name');
      await d.look(d.region('editor.preview.title'), 1.4);
      await d.say({ en: 'Make it your own, the preview follows', de: 'Pass sie an, die Vorschau zieht mit' });
      // Posting saves it too
      await d.click(d.button('customMessagesPage.post.draft'));
      await d.say({ en: 'Post it, and change it whenever you like', de: 'Poste sie und ändere sie, wann du willst' });
    },
  },
  {
    name: 'role-menus',
    path: '/role-menus',
    play: async (d) => {
      await d.say({ en: 'Let members pick their own roles', de: 'Lass Mitglieder ihre Rollen selbst wählen' });
      await d.click(d.button('roleMenusPage.new.button'));
      const dialog = d.dialog();
      await d.look(dialog, 1.6);
      await d.click(d.textbox('roleMenusPage.settings.name.label', dialog));
      await d.type(d.in({ en: 'Pings', de: 'Pings' }));
      await d.say({ en: 'Pick how they choose and where it goes', de: 'Wähl, wie sie wählen und wo es hinkommt' });
      await d.pick(d.combobox('roleMenusPage.settings.channelId.label', dialog), d.channel('general', 'general'));
      await d.click(d.button('roleMenusPage.new.create'));
      const roles = d.region('roleMenusPage.sections.roles');
      await d.look(roles, 1.4);
      await d.say({ en: 'Add the roles it gives', de: 'Füg die Rollen hinzu, die es gibt' });
      await d.add(roles.getByRole('button', { name: d.t('pickers.addRole'), exact: true }), d.name('ping'));
      await d.look(d.region('editor.preview.title'), 1.4);
      await d.say({ en: 'Each role gets a button', de: 'Jede Rolle bekommt einen Knopf' });
      await d.save();
      await d.say({ en: 'Save, and the menu is posted', de: 'Speichern, und das Menü wird gepostet' });
    },
  },
  {
    name: 'role-tools',
    path: '/role-tools',
    play: async (d) => {
      await d.say({ en: 'Give a role to many members at once', de: 'Gib vielen Mitgliedern auf einmal eine Rolle' });
      await d.look(d.region('roleToolsPage.many.title'), 1.5);
      await d.say({ en: 'Pick the role and who gets it', de: 'Wähl die Rolle und wer sie bekommt' });
      await d.pick(d.combobox('roleToolsPage.role.label'), d.name('regular'));
      await d.pick(d.combobox('roleToolsPage.members.label'), d.t('roleToolsPage.targets.humans'));
      await d.click(d.button('roleToolsPage.give.button'));
      const question = d.frame.getByRole('alertdialog');
      await d.look(question, 1.6);
      await d.say({ en: 'It says how many that is first', de: 'Vorher steht da, wie viele das sind' });
      await d.click(question.getByRole('button', { name: d.t('roleToolsPage.give.button'), exact: true }));
      const progress = d.region('roleToolsPage.progress.title');
      await d.look(progress, 1.6);
      await d.say({ en: 'And shows how far it is', de: 'Und danach, wie weit es ist' });
      await progress.getByText(d.t('roleToolsPage.progress.give.done').replace('{role}', d.name('regular')), { exact: true }).waitFor();
      await d.wait(1000);
      await d.look(d.region('roleToolsPage.random.title'), 1.5);
      await d.say({ en: 'Or let chance pick someone', de: 'Oder lass den Zufall jemanden wählen' });
      await d.click(d.button('roleToolsPage.random.button'));
      await d.look(d.region('roleToolsPage.random.title'), 1.5);
      await d.say({ en: 'Only you see who it is', de: 'Nur du siehst, wer es ist' });
    },
  },
  {
    name: 'sticky-messages',
    path: '/sticky-messages',
    play: async (d) => {
      await d.say({ en: 'Keep a message at the bottom of a channel', de: 'Halte eine Nachricht unten im Kanal' });
      await d.click(d.button('stickyPage.add'));
      await d.look(d.frame.getByRole('region').nth(1), 1.4);
      await d.pick(d.combobox('stickyPage.sticky.channel.label'), d.name('rules'));
      await d.say({ en: 'Pick its channel and write it', de: 'Wähl den Kanal und schreib sie' });
      await d.click(d.textbox('stickyPage.sticky.text.label'));
      await d.type(d.in({ en: 'Read the rules before you post, please!', de: 'Lies bitte die Regeln, bevor du postest!' }));
      await d.save();
      await d.say({ en: 'It comes back below new messages', de: 'Sie kommt unter neuen Nachrichten wieder' });
    },
  },
  {
    name: 'temporary-voice',
    path: '/temporary-voice',
    play: async (d) => {
      await d.say({ en: 'Give everyone a voice channel of their own', de: 'Gib allen einen eigenen Sprachkanal' });
      await d.click(d.button('temporaryVoicePage.add'));
      await d.look(d.frame.getByRole('region').nth(1), 1.4);
      await d.say({ en: 'Pick the channel people join', de: 'Wähl den Kanal, dem man beitritt' });
      await d.pick(d.combobox('temporaryVoicePage.creator.channel.label'), d.name('joinToCreate'));
      await d.save();
      await d.say({ en: 'Joining it makes them a new one', de: 'Wer beitritt, bekommt einen neuen' });
    },
  },
  {
    name: 'stats-channels',
    path: '/stats-channels',
    play: async (d) => {
      await d.say({ en: "Show your server's numbers in its channel list", de: 'Zeig die Zahlen deines Servers in der Kanalliste' });
      await d.click(d.button('statsChannelsPage.add'));
      await d.look(d.frame.getByRole('region').nth(1), 1.4);
      await d.say({ en: 'Pick what it counts', de: 'Wähl, was er zählt' });
      await d.pick(d.combobox('statsChannelsPage.channel.kind.label'), d.t('statsChannelsPage.kinds.humans'));
      await d.say({ en: '{count} in its name is the number', de: '{count} im Namen ist die Zahl' });
      await d.save();
      await d.say({ en: 'The bot makes it and keeps it up to date', de: 'Der Bot erstellt ihn und hält ihn aktuell' });
    },
  },
  {
    name: 'tickets',
    path: '/tickets',
    play: async (d) => {
      await d.say({ en: 'Let members ask the team in private', de: 'Lass Mitglieder privat beim Team fragen' });
      await d.click(d.button('ticketsPage.new.panel.button'));
      const dialog = d.dialog();
      await d.look(dialog, 1.6);
      await d.click(d.textbox('ticketsPage.new.panel.name', dialog));
      await d.type(d.in({ en: 'Support', de: 'Support' }));
      await d.say({ en: 'A panel is the message they open tickets from', de: 'Ein Panel ist die Nachricht, über die man Tickets öffnet' });
      await d.pick(d.combobox('ticketsPage.settings.channelId.label', dialog), d.name('tickets'));
      await d.click(d.button('ticketsPage.new.create'));
      await d.look(d.region('ticketsPage.sections.types'), 1.4);
      await d.say({ en: 'Add a type for each kind of ticket', de: 'Füg für jede Art Ticket einen Typ hinzu' });
      await d.click(d.button('ticketsPage.new.type.button'));
      await d.click(d.textbox('ticketsPage.new.type.name', d.dialog()));
      await d.type(d.in({ en: 'Ask for help', de: 'Hilfe holen' }));
      await d.click(d.button('ticketsPage.new.create'));
      const staff = d.region('ticketsPage.sections.staff');
      await d.look(staff, 1.4);
      await d.say({ en: 'Pick who answers them', de: 'Wähl, wer sie beantwortet' });
      await d.add(staff.getByRole('button', { name: d.t('pickers.addRole'), exact: true }), d.name('moderator'));
      await d.save();
      await d.look(d.region('ticketsPage.sections.questions'), 1.4);
      await d.say({ en: 'Questions, closing and more are here too', de: 'Fragen, Schließen und mehr gibt es auch hier' });
    },
  },
  {
    name: 'leveling',
    path: '/leveling',
    play: async (d) => {
      await d.say({ en: 'Members earn XP by chatting', de: 'Mitglieder sammeln XP beim Schreiben' });
      await d.look(d.region('levelingPage.sections.general'), 1.6);
      await d.toggle('levelingPage.settings.enabled.label');
      const levelUps = d.region('levelingPage.sections.levelUps');
      await d.look(levelUps, 1.5);
      await d.say({ en: 'Pick where level ups are announced', de: 'Wähl, wo Level-ups angesagt werden' });
      await d.pick(d.combobox('levelingPage.settings.levelUpChannelId.label', levelUps), d.name('levelUps'));
      const rewards = d.region('levelingPage.sections.rewards');
      await d.look(rewards, 1.5);
      await d.say({ en: 'Give roles as rewards', de: 'Vergib Rollen als Belohnung' });
      await d.add(rewards.getByRole('button', { name: d.t('pickers.addRole'), exact: true }), d.name('regular'));
      await d.save();
      await d.say({ en: 'Save, and members start earning XP', de: 'Speichern, und Mitglieder sammeln XP' });
    },
  },
  {
    name: 'birthdays',
    path: '/birthdays',
    play: async (d) => {
      await d.say({ en: 'Wish members a happy birthday', de: 'Gratuliere Mitgliedern zum Geburtstag' });
      await d.look(d.region('birthdaysPage.general'), 1.6);
      await d.toggle('birthdaysPage.enabled.label');
      await d.say({ en: 'Pick where the wishes go', de: 'Wähl, wo die Glückwünsche hinkommen' });
      await d.pick(d.combobox('birthdaysPage.channel.label'), d.name('birthdays'));
      await d.look(d.region('editor.message'), 1.4);
      await d.say({ en: 'Start from an example', de: 'Fang mit einem Beispiel an' });
      await d.example('editor.example.party.name');
      await d.look(d.region('editor.preview.title'), 1.4);
      await d.say({ en: 'Members add their birthday with /birthday', de: 'Mitglieder tragen ihren Geburtstag mit /birthday ein' });
      await d.save();
    },
  },
  {
    name: 'giveaways',
    path: '/giveaways',
    play: async (d) => {
      await d.say({ en: 'Give something away', de: 'Verlose etwas' });
      await d.click(d.button('giveawaysPage.new.button'));
      const dialog = d.dialog();
      await d.look(dialog, 1.6);
      await d.click(d.textbox('giveawaysPage.settings.prize.label', dialog));
      await d.type(d.in({ en: 'A shiny plush', de: 'Ein glänzendes Plüschtier' }));
      await d.say({ en: 'What, where, how many and how long', de: 'Was, wo, wie viele und wie lange' });
      await d.pick(d.combobox('giveawaysPage.settings.channelId.label', dialog), d.channel('giveaways', 'giveaways'));
      await d.click(d.button('giveawaysPage.new.create'));
      await d.look(d.region('giveawaysPage.sections.rules'), 1.4);
      await d.say({ en: 'Choose who can enter, if you like', de: 'Leg fest, wer mitmachen darf, wenn du magst' });
      await d.look(d.region('editor.preview.title'), 1.4);
      await d.click(d.button('giveawaysPage.status.start'));
      await d.say({ en: 'Start it, and members enter with a click', de: 'Starte es, und Mitglieder machen mit einem Klick mit' });
    },
  },
  {
    name: 'starboard',
    path: '/starboard',
    play: async (d) => {
      await d.say({ en: 'Collect the best messages', de: 'Sammle die besten Nachrichten' });
      await d.look(d.region('starboardPage.general'), 1.6);
      await d.say({ en: 'Pick where they go', de: 'Wähl, wo sie hinkommen' });
      await d.pick(d.combobox('starboardPage.channel.label'), d.channel('starboard', 'starboard'));
      await d.look(d.region('starboardPage.stars'), 1.6);
      await d.say({ en: 'And how many stars they need', de: 'Und wie viele Sterne sie brauchen' });
      await d.click(d.textbox('starboardPage.threshold.label'));
      await d.press('Control+A');
      await d.type('5');
      await d.save();
      await d.say({ en: 'Messages with enough stars are shared there', de: 'Nachrichten mit genug Sternen landen dort' });
    },
  },
  {
    name: 'suggestions',
    path: '/suggestions',
    play: async (d) => {
      await d.say({ en: 'Collect ideas from members', de: 'Sammle Ideen von Mitgliedern' });
      await d.look(d.region('suggestionsPage.general'), 1.6);
      await d.say({ en: 'Pick where they are posted', de: 'Wähl, wo sie gepostet werden' });
      await d.pick(d.combobox('suggestionsPage.channel.label'), d.name('suggestions'));
      const answers = d.region('suggestionsPage.answers');
      await d.look(answers, 1.6);
      await d.say({ en: 'And who can answer them', de: 'Und wer sie beantworten darf' });
      await d.add(answers.getByRole('button', { name: d.t('pickers.addRole'), exact: true }), d.name('moderator'));
      await d.save();
      await d.say({ en: 'Members suggest with /suggest', de: 'Mitglieder schlagen mit /suggest vor' });
    },
  },
  {
    name: 'counting',
    path: '/counting',
    play: async (d) => {
      await d.say({ en: 'Count up together', de: 'Zählt gemeinsam hoch' });
      await d.look(d.region('countingPage.sections.general'), 1.6);
      await d.toggle('countingPage.settings.enabled.label');
      await d.say({ en: 'Pick a channel just for counting', de: 'Wähl einen Kanal nur zum Zählen' });
      await d.pick(d.combobox('countingPage.settings.channelId.label'), d.channel('counting', 'counting'));
      await d.look(d.region('countingPage.sections.rules'), 1.5);
      await d.say({ en: 'Set the rules, like math', de: 'Leg die Regeln fest, wie Rechnen' });
      await d.toggle('countingPage.settings.allowMath.label');
      await d.save();
      await d.say({ en: 'Save, and start at 1', de: 'Speichern, und los geht es bei 1' });
    },
  },
  {
    name: 'logs',
    path: '/logs',
    play: async (d) => {
      await d.say({ en: 'Keep track of what happens', de: 'Behalte im Blick, was passiert' });
      await d.look(d.region('logsPage.general'), 1.6);
      await d.say({ en: 'Pick a channel for the logs', de: 'Wähl einen Kanal für die Logs' });
      await d.pick(d.combobox('logsPage.defaultChannel.label'), d.channel('logs', 'logs'));
      await d.look(d.region('logsPage.groups.messages'), 1.4);
      await d.say({ en: 'Choose what is logged, and where', de: 'Wähl, was wohin geloggt wird' });
      await d.save();
    },
  },
  {
    name: 'reminders',
    path: '/me/reminders',
    play: async (d) => {
      await d.say({ en: 'Get reminded by DM', de: 'Lass dich per DM erinnern' });
      await d.click(d.button('me.reminders.new.button'));
      const dialog = d.dialog();
      await d.look(dialog, 1.6);
      await d.click(d.textbox('me.reminder.text.label', dialog));
      await d.type(d.in({ en: 'Feed the cat', de: 'Katze füttern' }));
      await d.say({ en: 'Say what and when', de: 'Sag, was und wann' });
      await d.click(d.button('me.reminders.new.create'));
      await d.look(d.region('me.reminders.sections.reminders'), 1.4);
      await d.say({ en: 'It comes right on time', de: 'Sie kommt pünktlich' });
    },
  },
  {
    name: 'tags',
    path: '/tags',
    play: async (d) => {
      await d.say({ en: 'Save answers you give often', de: 'Speicher Antworten, die du oft gibst' });
      await d.click(d.button('tagsPage.new.button'));
      const dialog = d.dialog();
      await d.look(dialog, 1.6);
      await d.click(d.textbox('tagsPage.name.label', dialog));
      await d.type(d.in({ en: 'rules', de: 'regeln' }));
      await d.click(d.textbox('tagsPage.new.textLabel', dialog));
      await d.type(d.in({ en: 'Be kind, and keep it on topic.', de: 'Sei nett und bleib beim Thema.' }));
      await d.click(d.button('tagsPage.new.create'));
      await d.look(d.region('editor.message'), 1.4);
      await d.say({ en: 'Add pictures and buttons like a message', de: 'Füg Bilder und Buttons hinzu wie bei einer Nachricht' });
      await d.look(d.region('editor.preview.title'), 1.4);
      await d.say({ en: 'Members post it with /tag', de: 'Mitglieder posten ihn mit /tag' });
    },
  },
  {
    name: 'friend-codes',
    path: '/me/friend-codes',
    play: async (d) => {
      await d.say({ en: 'Share your friend codes', de: 'Teile deine Freundescodes' });
      await d.look(d.region('me.friendCodes.sections.codes'), 1.6);
      await d.click(d.textbox('me.friendCodes.games.pokemonGo'));
      await d.type('1234 5678 9012');
      await d.save();
      await d.say({ en: 'Others find them with /friendcode', de: 'Andere finden sie mit /friendcode' });
    },
  },
  {
    name: 'bot-look',
    path: '/bot-look',
    play: async (d) => {
      await d.say({ en: 'Give the bot its own look here', de: 'Gib dem Bot hier ein eigenes Aussehen' });
      await d.look(d.region('botLookPage.texts'), 1.6);
      await d.click(d.textbox('botLookPage.nickname.label'));
      await d.type(d.in({ en: 'Lab Assistant', de: 'Laborassistent' }));
      await d.click(d.textbox('botLookPage.bio.label'));
      await d.type(d.in({ en: 'Helping out in the lab since day one.', de: 'Hilft seit dem ersten Tag im Labor.' }));
      await d.look(d.region('editor.preview.title'), 1.4);
      await d.say({ en: 'Members see it on its profile', de: 'Mitglieder sehen es in seinem Profil' });
      await d.save();
    },
  },
  {
    name: 'away',
    path: '/me/away',
    play: async (d) => {
      await d.say({ en: 'Let people know you are away', de: 'Sag Bescheid, dass du weg bist' });
      await d.look(d.region('me.away.sections.status'), 1.6);
      await d.toggle('me.away.away.label');
      await d.click(d.textbox('me.away.reason.label'));
      await d.type(d.in({ en: 'Sleeping', de: 'Am Schlafen' }));
      await d.save();
      await d.say({ en: 'Whoever mentions you is told why', de: 'Wer dich erwähnt, erfährt warum' });
    },
  },
];
