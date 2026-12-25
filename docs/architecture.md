# How Sutna is built

Three ideas hold it together.

**The database decides who sees what.** Every table has row-level security, and the server speaks to Postgres as a role
that owns nothing (`sutna_app`), with the person who asks set for one transaction. A route that forgets a condition shows
an empty list, not somebody's post. What needs more than one person may see, such as counting the views of a story, is a
small `security definer` function that gives back only the number.

**There is one Sutna, and it runs in two places.** `packages/core` is a function from a request to an answer. It knows
nothing of files, networks or processes: whoever runs it hands it a database, a place for pictures and a way to sign
in (`Host`, in [`host.ts`](../packages/core/src/host.ts)). The server gives it Postgres, a folder and Microsoft. The demo gives
it [PGlite](https://pglite.dev), which is Postgres compiled to WebAssembly, inside a worker of the page. So the demo is
not a copy that looks like Sutna. It is Sutna: the same routes, the same SQL, the same policies.

**The page asks again rather than being told.** When something happens, open pages get an event that says what kind and
where, never the words. The page then asks for them, and the first idea applies.

```mermaid
flowchart LR
  subgraph page["The page · apps/web"]
    ui["React"] --- cache["what has come so far"]
  end
  subgraph phone["Phones · apps/mobile"]
    same["the same page, inside Capacitor"]
  end
  page -- "https, cookie" --> server
  phone -- "https, token from the keychain" --> server
  subgraph machine["The university's machine · deploy"]
    door["Caddy"] --> server["apps/server"]
    server --- core["packages/core"]
    core -- "as sutna_app, for one person" --> db[("Postgres 18")]
    server --> pictures[("pictures")]
    copies["nightly copy"] --> db
  end
  server -- "code flow, PKCE" --> entra["Microsoft Entra"]
```

## The folders

| Folder | What is in it |
| --- | --- |
| `packages/core/migrations` | The database: tables, policies, and the functions that give each thing its shape. Read these first |
| `packages/core/src` | Routes, sign-in, limits, notices, the day's upkeep |
| `packages/core/src/demo` | The invented university: 27 people, their groups, posts, stories and messages |
| `apps/server` | What a machine adds: http, Postgres connections, pictures through sharp, web push, settings |
| `apps/web` | The page, and the worker that holds the demo |
| `apps/mobile` | The Android and iPhone projects around the page |
| `deploy` | One machine with everything on it, and its nightly copy |

## Decisions worth knowing

**Names are found in both alphabets.** People here write *Mostafa*, *Mustafa* and *مصطفى* for one name. Each name is kept
also as its consonants (`app.sound`), folded so that both alphabets give the same letters: ق and k, ج and g or j,
ش and sh. A search in either finds the other. On 272 pairs of Egyptian names, 270 match
([`names.txt`](../packages/core/test/names.txt)); the two that do not are written down there.

**What may not be said is stopped twice, by one file.** `manners.ts` has no dependencies. The page runs it on every
key and shuts the button; the server runs it on every field that others read. The same goes for pictures: the model
(4.3 MB, fetched when the first photo is chosen) runs in a worker of the page, and again beside sharp on the server.
What is refused is not logged. Only a count for the day is kept.

**A stranger's second message is refused by a trigger.** So are the comments that pile up on one person, the text that is
sent again and again, and the words that somebody does not want under their posts. They are in the database because
there is more than one way in: the page, the phone apps, and whoever writes a script.

**Private means the policy says so.** A post for everyone by a private account is visible through
`app.open_to_me(author)`, in the one policy that every list, search, tag and message passes through. A test reads all of
them as a stranger. A post that is passed on in a message is looked up as the person who reads it, so passing it on does
not show it to anyone who could not open it.

**Only Explore is ranked, and the formula is one line of SQL.** `(1 + reactions + 2 × comments) / (hours + 12)^1.2`, over
photos shared with everyone in thirty days. It uses nothing about the person who looks, apart from leaving out whom they
muted or blocked. The home page is in the order things were written.

**The moderators' record can be checked.** Each line of `book` carries the hash of the one before. Changing or removing one
breaks the chain at that line, and the desk says which. Its last mark can be written down elsewhere.

**Only the newest matter.** Ids are UUIDv7, so the order of ids is the order of time. Pages of posts go by id, and no
table needs an index on a date for that.

**Pictures are drawn again.** Whatever arrives is decoded, turned upright, and encoded as WebP in two sizes. Nothing of
the original file is kept, which removes the place, the phone's name and anything hidden in it.

## How it is checked

`npm run check` runs the types, the linter and the tests of the core and the server. The core's tests run on PGlite, and on
real Postgres 16 and 18 when `TEST_DATABASE_URL` is set. `npm run test:browsers -w apps/web` opens the demo and the real server
in Chrome, and with `EVERY_ENGINE=1` in Firefox and WebKit too. It walks every page in both languages and both looks,
and stops at anything that is wider than the screen or that breaks WCAG 2.2 AA.

## What would come next

- **The university's own role names and groups**, once its IT has made them: today a role is one of five.
- **Notifications in the phone apps.** Browsers have them. For the apps they need the university's accounts at Google and
  Apple.
- **A search that knows Arabic roots.** Posts are found through a full-text index over folded letters, so *أحمد* finds
  *احمد*, but *كتاب* does not find *كتب*.
