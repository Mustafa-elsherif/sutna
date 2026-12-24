// Take the icons that the app uses out of Phosphor (MIT) and write them as one small file.
import { readFileSync, writeFileSync } from "node:fs";

const USED = `
house users-three plus compass images-square magnifying-glass chat-circle chat-circle-dots bell bell-slash bell-ringing
heart hands-clapping thumbs-up smiley smiley-sad lightbulb share-network paper-plane-tilt bookmark-simple dots-three
caret-left caret-right caret-down x check checks camera image chart-bar-horizontal question handshake binoculars package
megaphone-simple calendar-dots calendar-plus ticket qr-code scan car-profile map-pin clock envelope-simple envelope-simple-open
lock-simple eye-slash globe-simple graduation-cap student chalkboard-teacher pencil-simple trash flag prohibit shield-check
sign-out gear-six moon sun circle-half translate download-simple device-mobile link-simple funnel hash user-plus user-check
users user-circle buildings book-open info warning-circle copy seal-check key hand-waving hourglass-medium arrow-bend-up-left
arrow-clockwise identification-card briefcase door sliders-horizontal note-pencil list-checks steering-wheel gender-female star
push-pin soccer-ball wrench armchair fingerprint scroll arrow-up arrow-left arrow-right wifi-slash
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
