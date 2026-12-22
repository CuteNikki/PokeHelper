import { Button } from 'classes/base/button';

import { handleMemberButton } from 'utility/modmail/interactions';
import { MODMAIL_ID } from 'utility/modmail/view';

/** Modmail's buttons in members' DMs. The staff's two have files of their own, which win, as they match in full. */
export default new Button({
  customId: MODMAIL_ID.prefix,
  includesCustomId: true,
  execute: handleMemberButton,
});
