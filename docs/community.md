# Community standards, and how they are enforced

Sutna carries real names inside a university, so what may be written in it is decided before it is published and not
only after someone was hurt by it. This page says what is refused, what happens next, and what a machine cannot do.

## Before anything is published

Every field that other people will read goes through the same check: posts, comments, poll options, messages, group and
event details, rides, office hours, letters, headlines, skills. [`manners.ts`](../packages/core/src/manners.ts)

| Refused | How it is recognised |
| --- | --- |
| Insults, sexual words, slurs, in Arabic and English | Whole words, after undoing the ways they are disguised: stretched or spaced letters, marks between letters, digits for letters (*7omar*, *1d10t*), Arabic typed in Latin letters, prefixes and suffixes |
| Phone numbers, national ID numbers, email addresses in public | Patterns. They are allowed in a private message |
| Offensive emoji, and walls of emoji | A list, and a limit |
| Shouting | Long runs of capitals or of `!` and `?` |
| Explicit or revealing images | An open model (NSFWJS) looks at each picture **on the university's own server**. No picture is sent to anyone |
| Stickers, animated images, very small images | By their transparency, frames and size |

There is no sticker, GIF or meme picker anywhere in the app. The writer is told what to change, in plain words, and
nothing is rewritten behind their back.

## When someone keeps going

1. **Three refusals in ten minutes** pause that person's writing for fifteen minutes. This is automatic.
2. **Three different people reporting** a post or a comment take it out of sight until a moderator has looked at it. If the
   moderator keeps it, later reports cannot hide it again.
3. **A moderator** may stop someone's writing for 1, 7 or 30 days, or suspend the account. Each needs a written reason.
4. **Everything a moderator does** is a line in an audit log in which every entry is tied to the one before it. Moderators have no
   power over each other or over the administration.

## Anonymous questions

A question may be asked without a name, and no one is shown who asked, moderators included. If it holds a real threat, one
moderator requests the identity and a second one approves. Both names and the reason are logged.

## What this cannot do

- A list of words is not judgement. Some insults will pass, and now and then a clean sentence will be refused.
- The image model was checked against the 36 photographs of the demo and flagged none of them. It was **not** measured here
  against explicit pictures; its makers publish their own figures. Treat it as a filter in front of moderators.
- The demo on the web runs wholly inside the browser and does not carry the image model. The server version does.
- Private messages go through the word check too, but nobody reads them. A moderator sees one only if someone in the
  conversation reports it.
