# Running Sutna

For the person at the university who will run it. One machine is enough: 2 cores, 4 GB of memory and 40 GB of
disk, with Docker and Docker Compose on it, and a name that points at it.

Until the university decides to run it, Sutna is a student's project and not a service of the university.

## Look at it first, with invented people

```sh
git clone https://github.com/Mustafa-elsherif/sutna && cd sutna
deploy/prepare.sh
printf 'SUTNA_HOST=localhost\nSUTNA_DEMO=true\n' > deploy/.env
docker compose -f deploy/compose.yaml up -d --build
```

Open <https://localhost>. The browser will warn about the certificate, because this one was made on your own
machine. `SUTNA_DEMO=true` lets anyone in as any of the invented people. The server refuses to start with it when a
real sign-in is set.

## Register it with Microsoft

Sutna asks Microsoft one thing: who is this person. It does not read mail, files, calendars or the directory.

In the [Microsoft Entra admin center](https://entra.microsoft.com), under **App registrations**, **New registration**:

| What it asks | What to give |
| --- | --- |
| Name | Sutna |
| Supported account types | Accounts in this organizational directory only |
| Redirect URI | Web, `https://<the name>/auth/back` |

Then:

1. **Overview**: copy the *Directory (tenant) ID* and the *Application (client) ID*.
2. **Certificates & secrets**, **New client secret**: copy its *Value*. It has an end date. Put a reminder in someone's
   calendar a month before it.
3. **API permissions**: `openid`, `profile` and `email`, all delegated. Nothing else is needed.
4. **App roles**: make these five, for *Users/Groups*, with exactly these values: `Sutna.student`, `Sutna.assistant`,
   `Sutna.professor`, `Sutna.staff`, `Sutna.admin`.
5. In **Enterprise applications**, **Sutna**, **Users and groups**: give each role to the group that already holds
   those people. To let in only them, turn on *Assignment required* under **Properties**.

Without step 5 people can still come in. Whoever has nine digits before the @ is taken for a student and the rest for
staff, and the first administrators are the addresses in `SUTNA_ADMINS`.

## Set it up

```sh
deploy/prepare.sh          # makes the database password and the places for the other secrets
nano deploy/.env           # the name of the site, the two ids from Microsoft, the addresses that belong to you
nano deploy/secrets/entra_secret                 # the value from step 2, and nothing else
npm ci && npm run push-keys -w apps/server       # for notifications: one goes in .env, one in secrets/push_private
docker compose -f deploy/compose.yaml up -d --build
```

The certificate comes from Let's Encrypt by itself, so ports 80 and 443 must be reachable. If the site is to live
only inside the university's network, put the university's own certificate in the `Caddyfile` with `tls`.

`docker compose -f deploy/compose.yaml ps` should say *healthy* for `sutna` and `db`. `/healthz` answers `well` while the
database answers.

## What is where

| Part | What it does | What it can reach |
| --- | --- | --- |
| `door` | Caddy: https, and nothing else is open to the outside | `sutna` |
| `sutna` | The server. Not root, no powers, and it writes only in `/data` | `db`, Microsoft, and the browsers' push services |
| `db` | Postgres 18 | nothing outside |
| `copies` | The nightly copy | `db` |

The page itself asks only this server, for everything: there are no trackers, no fonts from elsewhere and no analytics.

## Copies, and when something is lost

Every night at 2:45 the whole database goes into one file in `SUTNA_COPIES_AT`, and new pictures go beside it. The last
14 days are kept. **Put that folder on another disk, or copy it elsewhere**: a copy on a machine that burns burns with it.
The copies hold what people wrote to each other, so whoever can read them must be as trusted as whoever runs the server.

```sh
docker compose -f deploy/compose.yaml exec copies /copy.sh now       # one now, before anything risky
```

To put a copy back, on a new machine or this one:

```sh
c="docker compose -f deploy/compose.yaml"
$c up -d db copies && $c stop sutna
$c exec copies sh -c 'export PGPASSWORD="$(cat /run/secrets/database_password)"
  dropdb -h db -U sutna --if-exists --force sutna && createdb -h db -U sutna sutna
  pg_restore -h db -U sutna -d sutna --exit-on-error /copies/sutna-2027-01-15.dump'
docker run --rm -v sutna_pictures:/data -v "$PWD/deploy/copies/pictures:/from:ro" alpine sh -c 'cp -R /from/. /data/ && chown -R 1000:1000 /data'
$c up -d
```

A copy that was never put back is only a hope. The checks of this repository do it on every change; do it yourself once
a term.

## A new version

```sh
docker compose -f deploy/compose.yaml exec copies /copy.sh now
git pull && docker compose -f deploy/compose.yaml up -d --build
```

Changes to the database are made when the server starts, each in one transaction and only once. Two servers that start
together wait for each other.

## More people than one machine can take

Several servers can stand before one database: events pass between them through Postgres. Set the same `DATABASE_URL`
on each, and give them one shared folder at `/data`. The limits on how much one person may do are counted by each server
for itself.

## If the secret leaks, or someone has to be shut out

- The Microsoft secret: make a new one, put it in `secrets/entra_secret`, `up -d --force-recreate sutna`, delete the old one.
- One person: suspend them from the moderators' desk. Their sessions end at once. Taking away their university account
  keeps them from coming in again, but does not end a session that is open: do both.
- Everyone: `exec db psql -U sutna -c 'delete from sessions'` signs every device out.
