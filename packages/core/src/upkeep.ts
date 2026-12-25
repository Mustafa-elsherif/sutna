import { asOwner } from "./db.ts";
import type { Host } from "./host.ts";

/** Once a day: forget what is no longer needed, move those who finished to the graduates, delete the
 * files of pictures that nothing shows. */
export async function daily(host: Host): Promise<{ pictures: number; graduates: number }> {
  const graduates = await asOwner(
    host.db,
    (sql) =>
      sql`update people set role = 'graduate' where role = 'student' and class_of is not null and make_date(class_of, 10, 1) <= current_date returning id`,
  );
  await asOwner(host.db, (sql) => sql`select app.sweep()`);
  const loose = await asOwner(host.db, (sql) => sql<{ id: string }>`select app.loose_pictures() as id`);
  await host.pictures.drop(loose.map((p) => p.id));
  return { pictures: loose.length, graduates: graduates.length };
}
