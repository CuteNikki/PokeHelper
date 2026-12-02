import { Button } from 'classes/base/button';

import { WELCOME_CUSTOM_ID } from 'settings/welcome';

import { handleWelcomePreview } from 'utility/welcome/preview';

/** Preview under the welcome settings, with the kind of message after it. */
export default new Button({
  customId: WELCOME_CUSTOM_ID.preview,
  includesCustomId: true,
  permissions: ['ManageGuild'],
  execute: handleWelcomePreview,
});
