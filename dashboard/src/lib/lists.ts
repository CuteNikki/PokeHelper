/** The list without the entry if it has it, or with it at the end. */
export const toggled = <T extends string>(list: T[], entry: T) => (list.includes(entry) ? list.filter((other) => other !== entry) : [...list, entry]);
