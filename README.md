<div align="center">

<img src="apps/web/public/icons/icon.svg" width="84" alt="">

# Sutna · صوتنا

**The private social network of a university: classes, clubs, events, questions and memories, for its members only.**

Made for [SU Tech, ElSewedy University of Technology](https://sut.edu.eg), by one of its students.

[**Open the demo**](https://mustafa-elsherif.github.io/sutna/?lang=en) · [Android demo](docs/phones.md#try-the-demo-on-a-phone) · [بالعربي](README.ar.md) · [Run it](deploy/README.md)

[![checks](https://github.com/Mustafa-elsherif/sutna/actions/workflows/checks.yml/badge.svg)](https://github.com/Mustafa-elsherif/sutna/actions/workflows/checks.yml)
[![security](https://github.com/Mustafa-elsherif/sutna/actions/workflows/security.yml/badge.svg)](https://github.com/Mustafa-elsherif/sutna/actions/workflows/security.yml)
[![MIT](https://img.shields.io/badge/licence-MIT-58286e)](LICENSE)

<img src="docs/pictures/phones.webp" alt="Three phones: the feed, a class book, and a booking in a professor's office hours">

</div>

The systems a university has know your grades, your attendance and your assignments. None of them knows that the robotics
club finally made the arm hold a cup, that someone found a calculator on table 9, or what the class of 2028 looked like
on its first day. That lives in thirty WhatsApp groups and is gone in a year.

Sutna is where it stays. You come in with your university account, and so does everyone else: students, professors,
teaching assistants, staff, and graduates after them. Nobody else can.

> **The demo is all of Sutna, inside your browser.** It is not a video and not a mock-up: the same code and a real Postgres
> run in the page, with a university of invented people. Come in as a student, then as her professor, then as a moderator.
> Nothing you do leaves your device, and closing the page erases it.

## What is in it

| | |
| --- | --- |
| **The day** | The home page opens with today: what is on, whose turn it is, who is driving, which letter has opened, and what happened on this day last year |
| **Posts** | To the whole university, a school, a program, a class or a group. Photos, polls with secret votes, six ways to react, comments that name people. In the order they were written, and with an end |
| **Questions without a name** | For those too shy to ask. Nobody sees who asked, moderators included. It takes two of them, and it is written down |
| **Groups** | Clubs, courses, teams and friends: open, by request, or hidden. The university can mark one as official |
| **Office hours** | A professor puts up an hour, cut into turns. Students take one instead of queueing at the door, and only the two know who took it |
| **Events** | Seats, a waiting list that moves by itself, a pass with a code, and a door that reads it |
| **Rides** | Who drives to campus from your side of the city, with free seats. The meeting place is told only to those who ride |
| **Teams, and lost and found** | Say whom your team lacks. Say what you found, and keep one detail to yourself |
| **The class book** | Each class keeps its photos, month by month, for as long as there is a university |
| **Letters to the future** | A class writes to itself and seals the letter until a day. The database keeps it shut: not even its writer can read it back |
| **Your page** | Projects, skills, and recommendations from professors with their names on them. Something to show when you look for work |
| **Messages** | One to one or in groups, live, with photos and answers |
| **Your card** | A code that a colleague's phone reads to find you |
| **Moderation** | Reports, members, restrictions with a reason, and an audit log that cannot be rewritten unseen |

Arabic and English, light and dark, on a phone or a wide screen, with a keyboard or a screen reader. Search finds *محمد
مصطفى* when you type *Mohamed Mostafa*, and the other way round.

<img src="docs/pictures/wide.webp" alt="Sutna on a wide screen, in English">

## A respectful place

Real names, inside a university. So what is written is checked **before** it is published, in Arabic and in English:

- Insults, sexual words and slurs are refused, however they are spelled. So are phone numbers and ID numbers in public.
- Explicit images are screened by a model on the university's own server. Stickers and animated images are not accepted.
- Three refusals pause a person's writing. Three reports hide a post until a moderator has looked at it.
- Moderators may restrict or suspend, always with a reason, and every act of theirs is logged.

What is refused, how, and what a machine cannot do: [docs/community.md](docs/community.md).

## What it does not do

No ads. No algorithm that decides what you see. No counting of how long you stayed. No tracking of who opened whose page.
It does not repeat what the university's own systems do: there are no grades here, no attendance and no assignments.

## Safe

- Signing in happens at Microsoft, with the university's own accounts. **Sutna never sees a password.**
- **The database decides who sees what**, on every query, with row-level security. The server works as a role that owns nothing.
- Every photo is drawn again from its pixels, so where it was taken is lost on the way.
- The university email is shown to nobody, moderators included.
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

Every change is checked: the types, 94 tests of the core on three Postgres versions, 16 of the server, every page in both
languages and both looks in Chrome, Firefox and WebKit against WCAG 2.2 AA, the container with its copy put back, and
the Android app. The iPhone app is built whenever it changes.

## Where it stands

Sutna is a student's project. **It is not an official service of the university**, and will not say that it is until the
university decides so. The university's logo is its own, and is used here to show what this would look like.

The code is [MIT](LICENSE), so that whoever comes after can carry it on. The photographs in the demo are from Wikimedia
Commons, each under its own licence: [CREDITS.md](CREDITS.md). Typeface: [Rubik](https://fonts.google.com/specimen/Rubik).
Icons: [Phosphor](https://phosphoricons.com).

Made by [Mustafa ElSherif](https://github.com/Mustafa-elsherif).
