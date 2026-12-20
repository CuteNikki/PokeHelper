/** What a tag's name can't have: anything but letters, numbers, - and _, like Discord's command names. */
const NOT_IN_NAME = /[^\p{L}\p{N}_-]/gu;

/** A tag's name as it's typed, the way the bot keeps it: lowercase, spaces as -, without what a name can't have. */
export const asTagName = (text: string) => text.toLowerCase().replace(/\s+/g, '-').replace(NOT_IN_NAME, '');
