import { asOwner } from "./db.ts";
import type { Host } from "./host.ts";
import { deliver } from "./notify.ts";

/** Once a day: forget what is no longer needed, move those who finished to the graduates, delete the
 * files of pictures that nothing shows, and tell a class that a letter has opened. */
export async function daily(host: Host): Promise<{ pictures: number; letters: number; graduates: number }> {
  const graduates = await asOwner(
    host.db,
    (sql) =>
      sql`update people set role = 'graduate' where role = 'student' and class_of is not null and make_date(class_of, 10, 1) <= current_date returning id`,
  );
  await asOwner(host.db, (sql) => sql`select app.sweep()`);
  const loose = await asOwner(host.db, (sql) => sql<{ id: string }>`select app.loose_pictures() as id`);
  await host.pictures.drop(loose.map((p) => p.id));
  const told = await asOwner(
    host.db,
    (sql) => sql<{ id: string }>`
      insert into notices (person, kind, words)
      select p.id, 'letter-open', l.title from letters l
      join people p on p.state = 'active' and (p.class_of = l.class_of or p.id = l.author) and not 'letter-open' = any (p.quiet)
      where l.opens_on = current_date and l.removed_at is null
        and not exists (select from notices n where n.person = p.id and n.kind = 'letter-open' and n.words = l.title)
      returning id`,
  );
  await deliver(
    host,
    told.map((n) => n.id),
  );
  return { pictures: loose.length, letters: told.length, graduates: graduates.length };
}
