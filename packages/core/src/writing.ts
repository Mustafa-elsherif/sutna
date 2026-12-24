import type { Sql } from "./db.ts";

const MENTION = /@\[([^\]\n]{1,100})\]\(([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\)/g;
const TAG = /(?<![\p{L}\p{N}_/#&])#([\p{L}\p{N}_]{2,50})/gu;

/** A mention is kept as @[name](id). The name is written again from the database, so that nobody
 * can put one person's name over another's page. */
export async function settleMentions(sql: Sql, words: string): Promise<{ words: string; people: string[] }> {
  const ids = [...new Set([...words.matchAll(MENTION)].map((m) => m[2] as string))].slice(0, 20);
  if (ids.length === 0) return { words, people: [] };
  const rows = await sql<{ id: string; name: string }>`select id, name from people where id = any(${ids}::uuid[])`;
  const names = new Map(rows.map((r) => [r.id, r.name.replaceAll(/[\]\n]/g, "")]));
  return {
    words: words.replaceAll(MENTION, (_, typed: string, id: string) =>
      names.has(id) ? `@[${names.get(id)}](${id})` : `@${typed}`,
    ),
    people: [...names.keys()],
  };
}

export const tagsIn = (words: string): string[] => [...new Set([...words.matchAll(TAG)].map((m) => m[1] as string))].slice(0, 12);

/** The words as they read, for a notice or a list. */
export const readable = (words: string, many = 140): string => {
  const flat = words.replaceAll(MENTION, "@$1").replaceAll(/\s+/g, " ").trim();
  return flat.length > many ? `${flat.slice(0, many - 1).trimEnd()}…` : flat;
};
