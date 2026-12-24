import type { Picture } from "@sutna/core/types";
import { type CSSProperties, useEffect, useState } from "react";
import { reach } from "../lib/api.ts";

/** Where a picture is, or null while the phone app is still fetching it. */
export function usePicture(id: string | null, size: "large" | "small"): string | null {
  const found = id ? reach().picture(id, size) : null;
  const [late, setLate] = useState<{ id: string; url: string } | null>(null);
  const waits = typeof found === "object" && found !== null;
  useEffect(() => {
    if (!waits || !id) return;
    let here = true;
    found.then((url) => here && setLate({ id, url })).catch(() => {});
    return () => {
      here = false;
    };
    // The same id gives the same promise.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies, react-hooks/exhaustive-deps
  }, [id, waits]);
  if (typeof found === "string") return found;
  return late?.id === id ? late.url : null;
}

/** A picture in the place kept for it, over its own colour until it comes. */
export function Photo({
  of,
  sizes = "100vw",
  eager = false,
  className = "",
  ratio,
}: {
  of: Picture;
  sizes?: string;
  eager?: boolean;
  className?: string;
  ratio?: string;
}) {
  const small = usePicture(of.id, "small");
  const large = usePicture(of.id, "large");
  const style = { "--tint": of.tint, aspectRatio: ratio ?? `${of.width} / ${of.height}` } as CSSProperties;
  return (
    <img
      className={`photo ${className}`}
      style={style}
      src={large ?? small ?? undefined}
      srcSet={small && large ? `${small} ${Math.min(480, of.width)}w, ${large} ${of.width}w` : undefined}
      sizes={sizes}
      width={of.width}
      height={of.height}
      alt={of.words}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      draggable={false}
    />
  );
}
