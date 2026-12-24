# How Sutna is built

Three ideas hold it together.

**The database decides who sees what.** Every table has row-level security, and the server speaks to Postgres as a role
that owns nothing (`sutna_app`), with the person who asks set for one transaction. A route that forgets a condition shows
an empty list, not somebody's letter. What needs more than one person may see, such as counting the free seats, is a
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
| `packages/core/src/demo` | The invented university: 27 people, their rooms, posts, rides, office hours and letters |
| `apps/server` | What a machine adds: http, Postgres connections, pictures through sharp, web push, settings |
| `apps/web` | The page, and the worker that holds the demo |
| `apps/mobile` | The Android and iPhone projects around the page |
| `deploy` | One machine with everything on it, and its nightly copy |

## Decisions worth knowing

**Names are found in both alphabets.** People here write *Mostafa*, *Mustafa* and *مصطفى* for one name. Each name is kept
also as its consonants (`app.sound`), folded so that both alphabets give the same letters: ق and k, ج and g or j,
ش and sh. A search in either finds the other. On 272 pairs of Egyptian names, 270 match
([`names.txt`](../packages/core/test/names.txt)); the two that do not are written down there.

**A question without a name leaves no trace of it.** The post has no author. Who asked is in `hidden_authors`, which the
app's role cannot select from. The owner of a picture is not readable either, because a picture in such a question would
give its writer away. Notices reach the writer through a function that does not say who that is.

**Letters to the future are sealed by the database.** The words of a letter are in their own table, whose policy compares
`opens_on` with today. Before that day not even its writer reads it back.

**Seats, turns and queues hold when many reach at once.** Joining an event locks it, counts, and answers *going* or
*waiting*. A test sends twenty people at five seats. A turn in office hours is a primary key, so two cannot hold it.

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
