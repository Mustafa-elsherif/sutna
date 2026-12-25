# Security

## Telling us

Please do not open an issue for a hole that could hurt someone. Use **Security, Report a vulnerability** on this
repository. You will get an answer within three days. Whoever finds something real is thanked by name here, if they wish.

## What Sutna promises, and where each promise is kept

| Promise | How it is kept |
| --- | --- |
| Only people of the university come in | Microsoft Entra, one tenant, code flow with PKCE, state and nonce. The token's signature, issuer, audience, tenant and address are all checked. [`entra.ts`](packages/core/src/entra.ts) |
| Sutna never holds a password | Signing in happens at Microsoft. In the phone apps it happens in the phone's own browser, and what comes back is worth nothing without a secret that never left the app |
| A stolen database gives nobody's session | Only the SHA-256 of a session's key is kept. The key is in a `__Host-` cookie that no script can read, or in the phone's keychain |
| Nobody reads what they may not | Row-level security in Postgres decides, for every table, on every query. The server speaks as a role that owns nothing, so a forgotten `where` shows nothing. [`migrations`](packages/core/migrations) |
| A private account is private | One policy decides, and the feed, search, tags, Explore, stories and passed-on posts all go through it. Following goes through a request that only its owner answers |
| A member's university email is shown to no member | The app's role cannot read the column. Moderators ask a function that checks who they are, and the look is written down |
| Nobody can insist | One text message to a stranger until it is accepted, limits on comments to one person, and on the same text again. Kept by triggers in the database |
| Moderators cannot act in the dark | Each act is a line in a book where every line holds the hash of the one before. The desk shows whether the book is whole |
| Another site cannot act in your name | `SameSite=Lax`, and every change must come from our own origin |
| What someone wrote never runs | The page builds text as text. Its policy allows no inline script, no `eval`, and requires trusted types. [`site.ts`](apps/server/src/site.ts) |
| A picture tells only what it shows | Every picture is drawn again from its pixels. Where it was taken, and with what, is lost on the way. SVG is not taken |
| Offensive words and pictures are stopped before they are sent | The page checks what is typed and looks at each photo on the device; the server does both again. What was refused is not kept. What it can and cannot do: [`community.md`](docs/community.md) |
| Nobody can flood it | Limits for each person and each kind of thing, for each address at the door, and on the size of what is sent |

Each of these has tests, in [`packages/core/test`](packages/core/test), [`apps/server/test`](apps/server/test) and
[`apps/web/e2e`](apps/web/e2e). CodeQL and an audit of the packages run on every change and every week.

## What it does not promise

- **Messages are not end-to-end encrypted.** Whoever runs the server, or holds a copy of its database, could read them.
  The page says so to everyone.
- **A moderator with the server's own password can rewrite the book** from its first line. Keep the last hash somewhere
  else if that matters to you: the desk shows it.
- **An account that was taken over at Microsoft is taken over here.** Turn on the second step at Microsoft.
- **What someone can see, they can photograph.**

## Versions

The newest version on `main` is the one that is mended.
