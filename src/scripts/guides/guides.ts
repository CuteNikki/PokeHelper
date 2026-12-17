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
      await d.click(d.button('editor.examples'));
      await d.click(d.frame.getByRole('menuitem', { name: d.t('editor.example.steps.name') }));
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
      await d.type(d.language === 'de' ? ' Viel Spaß!' : ' Have fun!');
      await d.look(d.region('editor.preview.title'), 1.4);
      await d.say({ en: 'The preview shows it the way Discord will', de: 'Die Vorschau zeigt sie so, wie Discord es tut' });
      await d.click(d.button('common.save'));
      await d.say({ en: 'Save, and it greets the next one who joins', de: 'Speichern, und sie begrüßt, wer als Nächstes kommt' });
    },
  },
];
