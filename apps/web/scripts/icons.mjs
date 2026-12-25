// Take the icons that the app uses out of Phosphor (MIT) and write them as one small file.
import { readFileSync, writeFileSync } from "node:fs";

const USED = `
arrow-bend-up-left arrow-clockwise arrow-left arrow-right bell bell-ringing bell-slash book-open bookmark-simple
briefcase buildings calendar-dots calendar-plus camera caret-down caret-left caret-right chart-bar-horizontal
chat-circle chat-circle-dots check checks circle-half clock compass copy device-mobile door dots-three download-simple
envelope-simple eye eye-slash fingerprint flag gear-six globe-simple graduation-cap hand-waving hands-clapping hash
heart hourglass-medium house identification-card image images-square info key lightbulb link-simple list-checks
lock-simple magnifying-glass map-pin megaphone-simple moon note-pencil paper-plane-tilt pause pencil-simple play plus
prohibit push-pin qr-code question scan scroll seal-check share-network shield-check sign-out sliders-horizontal
smiley smiley-sad soccer-ball squares-four star student sun thumbs-up translate trash user-check user-circle user-plus
users-three warning-circle wifi-slash wrench x
`
  .trim()
  .split(/\s+/);

const folder = new URL("../../../node_modules/@phosphor-icons/core/assets/", import.meta.url);
const path = (weight, file) => {
  const svg = readFileSync(new URL(`${weight}/${file}.svg`, folder), "utf8");
  return [...svg.matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]).join("");
};
const lines = USED.map(
  (name) =>
    `  ${JSON.stringify(name)}: [\n    ${JSON.stringify(path("regular", name))},\n    ${JSON.stringify(path("fill", `${name}-fill`))},\n  ],`,
);
writeFileSync(
  new URL("../src/ui/icons.ts", import.meta.url),
  `// Made by scripts/icons.mjs from Phosphor Icons, MIT licence, Copyright (c) 2023 Phosphor Icons.\n// Each is drawn twice: in outline, and filled for the place one is in.\nexport const ICONS = {\n${lines.join("\n")}\n} as const;\nexport type IconName = keyof typeof ICONS;\n`,
);
console.log(`${USED.length} icons`);
