import type { Picture } from "@sutna/core/types";
import { type ReactNode, useRef, useState } from "react";
import { tellTrouble } from "../lib/api.ts";
import { say } from "../lib/say.ts";
import { sendPicture } from "../lib/shrink.ts";
import { Icon } from "./icon.tsx";
import { Photo } from "./picture.tsx";

/** Choose pictures. They are sent at once, while one is still writing. */
export function usePictures(first: Picture[] = [], most = 10) {
  const [pictures, setPictures] = useState(first);
  const [busy, setBusy] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const add = async (files: Iterable<File>) => {
    const room = [...files]
      .filter((f) => f.type.startsWith("image/") || /\.hei[cf]$/i.test(f.name))
      .slice(0, most - pictures.length);
    setBusy((n) => n + room.length);
    for (const file of room) {
      try {
        const made = await sendPicture(file);
        setPictures((p) => [...p, made].slice(-most));
      } catch (e) {
        tellTrouble(e);
      } finally {
        setBusy((n) => n - 1);
      }
    }
  };
  const field = (
    <input
      ref={input}
      type="file"
      accept="image/*"
      multiple={most > 1}
      hidden
      onChange={(e) => {
        void add([...(e.target.files ?? [])]);
        e.target.value = "";
      }}
    />
  );
  return { pictures, setPictures, busy: busy > 0, waiting: busy, add, choose: () => input.current?.click(), field };
}
export type Pictures = ReturnType<typeof usePictures>;

export function Chosen({ of }: { of: Pictures }) {
  if (of.pictures.length === 0 && !of.busy) return null;
  return (
    <div className="chosen">
      {of.pictures.map((p) => (
        <div key={p.id}>
          <Photo of={p} ratio="1" sizes="120px" />
          <button
            type="button"
            className="round little"
            onClick={() => of.setPictures((all) => all.filter((x) => x.id !== p.id))}
            aria-label={say("شيل الصورة", "Remove the picture")}
          >
            <Icon name="x" />
          </button>
        </div>
      ))}
      {Array.from({ length: of.waiting }, (_, i) => (
        <div className="bone" key={i} />
      ))}
    </div>
  );
}

export const PickButton = ({ of, children }: { of: Pictures; children?: ReactNode }) => (
  <>
    <button type="button" className={children ? "btn" : "round"} onClick={of.choose} aria-label={say("ضيف صور", "Add pictures")}>
      <Icon name="image" />
      {children}
    </button>
    {of.field}
  </>
);
