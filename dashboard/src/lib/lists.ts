/** The list without the entry if it has it, or with it at the end. */
export const toggled = (list: string[], entry: string) => (list.includes(entry) ? list.filter((other) => other !== entry) : [...list, entry]);
