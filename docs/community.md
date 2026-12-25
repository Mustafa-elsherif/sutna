# Community standards, and how they are enforced

Sutna carries real names inside a university, so what may be said in it is decided **before it is sent**, and not only
after someone was hurt by it. This page says what is stopped, what each person can decide for themselves, what happens
when someone keeps going, and what a machine cannot do.

## Every post has a name on it

There are no anonymous accounts, no anonymous posts and no secret groups. People come in with their university account.
Members see each other's names. **Moderators alone** can also see the university email and the official name behind an
account, so that a report leads to a person, and the audit log records that they looked.

## It cannot be sent

The same check runs twice. In the page it runs **while a person is typing**: the word is named, and the button to send
stays shut until it is gone, so nothing leaves the device. On the server it runs again, for whoever goes around the
page. It covers every field that others read: posts, comments, stories, replies, messages, polls, group and event
details, headlines, skills. [`manners.ts`](../packages/core/src/manners.ts)

| Stopped | How it is recognised |
| --- | --- |
| Obscene words, in Arabic, English and Arabic written in Latin letters | Wherever they stand, after undoing how they are disguised: stretched or spaced letters, marks between letters, digits for letters (*7omar*, *sh1t*, *f\*ck*), look-alike letters |
| Insults and slurs | When they are **thrown at someone**. *انت كلب* is stopped, a lost dog at the gate is not. *You are stupid* is stopped, *this bug is stupid* is not |
| Threats, wishing harm, sexual requests | Sentences, not single words: *هضربك*, *I will expose you*, *go kill yourself* |
| Phone numbers, national ID numbers, email addresses in public | Patterns. They are allowed in a private message |
| Offensive emoji, walls of emoji, shouting | A list, and limits |
| Explicit or revealing images | An open model ([NSFWJS](https://github.com/infinitered/nsfwjs)) looks at each picture **on the person's own device** before it is sent, and again on the university's server. No picture is sent to anyone else |
| Stickers, animated images, very small images | By their transparency, frames and size |

There is no sticker, GIF or meme picker, no voice note and no video: only what can be checked can be sent.

**How well it does.** Four lists of sentences it had never seen were tried on it, one after the other: it stopped 128 of
172 rude ones, and wrongly stopped 7 of 170 ordinary ones. The third list was blackmail and threats, where it was weakest.
What each list showed was then taught to it, and almost all of them are now among the 643 sentences it is
[tested on](../packages/core/test/manners.sentences.ts) at every change. Expect it to miss some: roughly one new insult in
four. Every one of those can be reported, and the lists are meant to grow.

## No one can insist

- **One message.** Someone you do not follow can send you one message, in words, with no link and no photo. They cannot
  send another until you answer or accept. If you decline, they are not told.
- **No piling on.** Six comments in ten minutes on one person who has not answered, and the seventh is refused. So is the
  same text a third time within an hour, and a post that calls more than eight people.
- The database keeps these rules, not the page.

## What each person decides

| | |
| --- | --- |
| Private account | Only followers you approve see your posts and stories. You can remove a follower at any time |
| Who may message you first, comment, and mention you | Everyone, only people you follow, or no one |
| Words you do not want | Your own list. A comment that holds one is refused under your posts. No one else can see the list |
| Your posts | Remove any comment, or close the comments |
| Mute | Their posts, stories and notifications disappear for you. They are not told |
| Block | Neither of you sees the other anywhere |
| Stories | Everyone, followers, or a list of close friends that no one else can see. Only you see who viewed them |

## When someone keeps going

1. **Three refusals in ten minutes** pause that person's writing for fifteen minutes. This is automatic.
2. **The number of refusals** is shown to moderators beside the account. What was written is not kept anywhere.
3. **Three different people reporting** a post, a comment or a story take it out of sight until a moderator has looked at
   it. If the moderator keeps it, later reports cannot hide it again.
4. **A moderator** may stop someone's writing for 1, 7 or 30 days, or suspend the account. Each needs a written reason.
5. **Everything a moderator does** is a line in an audit log in which every entry is tied to the one before it. Moderators
   have no power over each other or over the administration.

## What this cannot do

- A list of words is not judgement. A clever insult will pass, and now and then a clean sentence will be stopped.
- The image model makes mistakes both ways. Of the 45 ordinary photographs collected for the demo it refused one, a
  blurred wooden chessboard, which was left out. It was **not** measured here against explicit pictures; its makers
  publish their own figures. Treat it as a sieve in front of moderators.
- Private messages go through the word check too, but nobody reads them. A moderator sees one only if someone in the
  conversation reports it.
