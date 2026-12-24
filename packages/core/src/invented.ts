/** The pictures of the demo's invented people have ids of their own, and files named by the last two
 * digits. This gives those digits, and nothing for the picture of a real person. */
export const inventedPicture = (id: string): string | undefined =>
  /^00000000-0000-7000-8000-0000000002([0-9a-f]{2})$/.exec(id)?.[1];
