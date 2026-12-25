/** Whether a picture may be shown at a university, from what the network made of it. The model is the
 * open NSFWJS one, and gives each picture a share of five kinds. The page asks it before a picture
 * leaves the device, and the server asks it again before the picture is kept. */
export const KINDS = ["Drawing", "Hentai", "Neutral", "Porn", "Sexy"] as const;
export type Shares = Partial<Record<(typeof KINDS)[number], number>>;

/** The side of the square that the network looks at. */
export const SIDE = 224;
const EXPLICIT = 0.5;
const REVEALING = 0.9;

export const decentOf = (s: Shares): boolean => (s.Porn ?? 0) + (s.Hentai ?? 0) < EXPLICIT && (s.Sexy ?? 0) < REVEALING;
