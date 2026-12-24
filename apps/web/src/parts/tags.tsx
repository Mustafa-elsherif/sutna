import { Link } from "wouter";
import { useAsk } from "../lib/api.ts";
import { say } from "../lib/say.ts";

export function LivelyTags({ card = false }: { card?: boolean }) {
  const { data } = useAsk<{ tag: string; people: number }[]>("/tags");
  if (!data || data.length === 0) return null;
  return (
    <section className={card ? "card" : "block"}>
      <h2 className={card ? "card-title" : ""}>{say("الناس بتتكلم عن", "People talk about")}</h2>
      <div className="chips">
        {data.map((t) => (
          <Link className="chip purple" key={t.tag} href={`/tag/${encodeURIComponent(t.tag)}`}>
            <bdi>#{t.tag}</bdi>
          </Link>
        ))}
      </div>
    </section>
  );
}
