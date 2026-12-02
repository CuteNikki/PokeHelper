import { Button } from 'classes/base/button';

import { WELCOME_CUSTOM_ID } from 'settings/welcome';

import { handleWelcomePlaceholders } from 'utility/welcome/preview';

/** Placeholders under the welcome settings: every placeholder with what it says for whoever pressed it. */
export default new Button({
  customId: WELCOME_CUSTOM_ID.placeholders,
  permissions: ['ManageGuild'],
  execute: handleWelcomePlaceholders,
});
