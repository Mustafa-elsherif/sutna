/** What to call somebody: the first of their names that is not a title. */
export const firstName = (name: string): string => name.split(/\s+/).find((w) => !/^\p{L}{1,4}\.$/u.test(w)) ?? name;
