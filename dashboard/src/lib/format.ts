/** A number with what it counts, like "1 member" or "1,284 members". */
export const countOf = (count: number, one: string, many = `${one}s`) => `${count.toLocaleString('en')} ${count === 1 ? one : many}`;

export const membersOf = ({ members }: { members: number }) => countOf(members, 'member');
