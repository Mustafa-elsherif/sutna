<div align="center">

<img src="apps/web/public/icons/icon.svg" width="84" alt="">

# Sutna · صوتنا

**The social network of one university. Photos, stories, groups and messages, with real names and no room for abuse.**

Made for [SU Tech, ElSewedy University of Technology](https://sut.edu.eg), by one of its students.

[**Open the demo**](https://mustafa-elsherif.github.io/sutna/?lang=en) · [Android demo](docs/phones.md#try-the-demo-on-a-phone) · [بالعربي](README.ar.md) · [Run it](deploy/README.md)

[![checks](https://github.com/Mustafa-elsherif/sutna/actions/workflows/checks.yml/badge.svg)](https://github.com/Mustafa-elsherif/sutna/actions/workflows/checks.yml)
[![security](https://github.com/Mustafa-elsherif/sutna/actions/workflows/security.yml/badge.svg)](https://github.com/Mustafa-elsherif/sutna/actions/workflows/security.yml)
[![MIT](https://img.shields.io/badge/licence-MIT-58286e)](LICENSE)

<img src="docs/pictures/phones.webp" alt="Three phones: the feed with stories, Explore, and a profile">

</div>

Everything that happens at a university happens somewhere else: in thirty WhatsApp groups, on Instagram among
strangers, on pages that nobody moderates. Sutna is one place for it, open only to those who belong. You come in with
your university account, and so does everyone else: students, professors, teaching assistants, staff, and graduates after
them. Nobody else can.

> **The demo is all of Sutna, inside your browser.** It is not a video and not a mock-up: the same code and a real Postgres
> run in the page, with a university of invented people. Come in as a student, then as her professor, then as a moderator.
> Nothing you do leaves your device, and closing the page erases it.

## What is in it

![How it works. Writing: Checked word by word in Arabic, English and Latin letters (Cannot be sent). Photo: Looked at on the phone (Never leaves it). Server: Checks the words once more. Row-level security: The database itself decides who may read. Feed: In the order it was shared, and with an end.](docs/diagrams/how-it-works.webp)

![How often is the filter right?. On sentences that it had never seen.](docs/diagrams/results.webp)

| | |
| --- | --- |
| **Feed** | Photos and posts from people you follow and groups you are in, in the order they were shared, and with an end |
| **Stories** | A photo or a few words that disappear after 24 hours, for everyone, followers or close friends. Replies, likes, who viewed them, and highlights that stay on your profile |
| **Explore** | Photos from across the university, trending tags, and a search that finds people in Arabic or English |
| **Posts** | Up to ten photos, polls with secret votes, questions with an accepted answer, six reactions, mentions, tags, saved posts. For the whole university, a school, a program, a class or followers |
| **Profile** | Your photos, posts, projects, skills, and recommendations from professors with their names on them. Up to three pinned posts. Public or private |
| **Messages** | One to one or in groups, live: photos, replies, likes, read receipts you can turn off, and posts passed on from the feed |
| **Groups** | Clubs, courses, classes, teams and offices. Open, or by request. The university can mark one as official |
| **Events** | What is on, and which of your friends are going |
| **Class books** | Each class keeps its photos, month by month, for as long as there is a university |
| **Moderation** | Reports, members with their university identity, restrictions with a reason, numbers, and an audit log that cannot be rewritten unseen |

Arabic and English, light and dark, on a phone or a wide screen, with a keyboard or a screen reader. Search finds *محمد
مصطفى* when you type *Mohamed Mostafa*, and the other way round.

<img src="docs/pictures/wide.webp" alt="Sutna on a wide screen, in English">

## Abuse cannot be sent

Most networks clean up after someone was hurt. Here the check comes first:

- **While you type.** Insults, threats, sexual words and slurs, in Arabic, English and *3arabizi*, are recognised as they
  are written, and the send button stays shut until they are gone. The server checks again. It knows a lost dog from an
  insult.
- **Before a photo leaves the phone.** An open model looks at it on the device. If it is indecent, it is not sent to anyone.
- **Nobody can insist.** Someone you do not follow can send you one text message, and no more until you accept.
- **Your rules.** A private account, who may message, comment and mention you, and your own list of words that no comment may
  hold.
- **Real names.** No anonymous posts and no secret groups. Moderators, and only they, see the university email behind an
  account.

What is stopped, how well, and what a machine cannot do: [docs/community.md](docs/community.md).

## What it does not do

No ads. No counting of how long you stayed. No tracking of who opened whose page. The feed is not ranked; Explore is, by
[one line that anyone can read](docs/architecture.md#decisions-worth-knowing). And it does not repeat what the
university's own systems do: no grades, no attendance, no bookings.

## Safe

- Signing in happens at Microsoft, with the university's own accounts. **Sutna never sees a password.**
- **The database decides who sees what**, on every query, with row-level security. The server works as a role that owns nothing.
- Every photo is drawn again from its pixels, so where it was taken is lost on the way.
- The university email is shown to no member. Moderators can see it, and it is written down that they did.
- A person can take everything that is kept about them in one file, and can leave with all of it.

What is promised, where in the code each promise is kept, and what is *not* promised: [SECURITY.md](SECURITY.md).
What is kept, about whom and for how long: [docs/privacy.md](docs/privacy.md).

## Run it

```sh
git clone https://github.com/Mustafa-elsherif/sutna && cd sutna
npm ci && npm run build
SUTNA_DEMO=true SUTNA_DEMO_LANGUAGE=en npm start    # http://localhost:8080, invented people, no database to install
```

Node 22.18 or newer. For the university's own machine, with Postgres, https, nightly copies and the real sign-in, read
[deploy/README.md](deploy/README.md): it is one file of settings and one command.

## How it is built

TypeScript from end to end. Postgres 18 with its policies and functions, a small [Hono](https://hono.dev) server, a React page
that sends 135 kB before the first post, and the same page inside [Capacitor](https://capacitorjs.com) for Android and iPhone.

| | |
| --- | --- |
| [`packages/core`](packages/core) | All that Sutna is: the database and its policies, the routes, the invented university |
| [`apps/server`](apps/server) | What a machine adds: http, Postgres, pictures, push, Microsoft |
| [`apps/web`](apps/web) | The page |
| [`apps/mobile`](apps/mobile) | The apps for phones |
| [`deploy`](deploy) | Everything on one machine |

Why it is this way: [docs/architecture.md](docs/architecture.md). How to work on it: [CONTRIBUTING.md](CONTRIBUTING.md).

Every change is checked: the types, 97 tests of the core on three Postgres versions, 16 of the server, every page in both
languages and both looks in Chrome, Firefox and WebKit against WCAG 2.2 AA, the container with its copy put back, and
the Android app. The iPhone app is built whenever it changes.

## Where it stands

Sutna is a student's project. **It is not an official service of the university**, and will not say that it is until the
university decides so. The university's logo is its own, and is used here to show what this would look like.

The code is [MIT](LICENSE), so that whoever comes after can carry it on. The photographs in the demo are from Wikimedia
Commons, each under its own licence: [CREDITS.md](CREDITS.md). Typeface: [Rubik](https://fonts.google.com/specimen/Rubik).
Icons: [Phosphor](https://phosphoricons.com).

Made by [Mustafa ElSherif](https://github.com/Mustafa-elsherif).
