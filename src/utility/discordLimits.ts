/** Limits Discord sets on messages and interactions, which the bot keeps to so they aren't refused. */
export const DiscordLimits = {
  /** Choices an autocomplete can suggest. */
  autocompleteChoices: 25,
  /** Options in a select, and how many can be picked in one. */
  selectOptions: 25,
  /** Characters in the name of a select option or autocomplete choice, and in an option's description. */
  optionLabelLength: 100,
  /** Characters in a button's label. */
  buttonLabelLength: 80,
  /** Characters in the text a select shows before something is picked. */
  selectPlaceholderLength: 150,
  /** Buttons in one row. */
  buttonsPerRow: 5,
  /** Characters in a popup field's label. */
  modalLabelLength: 45,
  /** Characters in a popup's title. */
  modalTitleLength: 45,
  /** Characters in the custom ID of a button, select or popup. */
  customIdLength: 100,
  /** Characters of text in all of a Components V2 message's text displays together. */
  messageTextLength: 4000,
  /** Characters in an image's description, which screen readers read out. */
  mediaDescriptionLength: 1024,
  /** Messages fetched at once, and deleted at once in bulk. */
  messagesPerRequest: 100,
  /** Members fetched at once by their IDs. */
  membersPerRequest: 100,
  /** People who reacted, fetched at once. */
  reactionUsersPerRequest: 100,
  /** Different emoji reacted to a message. */
  reactionsPerMessage: 20,
  /** Channels on a server, categories among them, but not threads. */
  channelsPerServer: 500,
  /** Channels in one category. */
  channelsPerCategory: 50,
  /** Audit log entries fetched at once. */
  auditLogEntriesPerRequest: 100,
  /** Bytes of all files in a message together, on servers without boosts and in DMs. */
  uploadSize: 10 * 1024 * 1024,
} as const;
