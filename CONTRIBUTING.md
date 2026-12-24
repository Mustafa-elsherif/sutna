# Working on Sutna

```sh
npm ci
npm run demo -w apps/web && npm run preview -w apps/web -- --mode demo --outDir dist-demo     # the demo, on http://localhost:4173
npm run build && SUTNA_DEMO=true npm start                                                   # the server with invented people, on http://localhost:8080
npm run check                                                                                # types, linter, tests
npm run test:browsers -w apps/web                                                            # needs both builds above
```

Node 22.18 or newer is enough for everything but the phone apps, whose tools want 24. There is no build step on the server:
Node runs the TypeScript as it is.

Three habits keep this code in one piece:

1. **Who may see something is decided in the database.** A new table comes with its policies, in the same migration, and with a
   test in which the wrong person tries, both through the route and with SQL.
2. **Every sentence is written twice, side by side**: `say("المجموعات", "Rooms")`. The Arabic is what people here would say,
   not a translation.
3. **A window, a list and a button already exist** in `apps/web/src/ui`. If a page needs something new, it goes there.

A migration that has been released is never edited. Add another.

Say in the message of a commit what changes for whoever uses it: `feat(web): take a turn in someone's office hours`.
