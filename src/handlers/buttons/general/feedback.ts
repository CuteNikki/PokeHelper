import { Button } from 'classes/base/button';

import { askForFeedbackReply } from 'utility/feedback/interactions';
import { FEEDBACK_ID } from 'utility/feedback/messages';

/** Answering a bug report or feature request, on the DMs about it. */
export default new Button({
  customId: FEEDBACK_ID.prefix,
  includesCustomId: true,
  execute: askForFeedbackReply,
});
