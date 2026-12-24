import { addressOf, download } from "./share.ts";

const stamp = (at: string) => new Date(at).toISOString().replaceAll(/[-:]|\.\d{3}/g, "");
const clean = (s: string) => s.replaceAll(/([\\;,])/g, "\\$1").replaceAll("\n", "\\n");
/** Lines in a calendar file are at most 75 bytes long, and go on after a space (RFC 5545). */
const fold = (line: string): string => {
  const bytes = new TextEncoder();
  let out = "";
  let row = "";
  for (const c of line) {
    if (bytes.encode(row + c).length > 73) {
      out += `${row}\r\n `;
      row = "";
    }
    row += c;
  }
  return out + row;
};

/** Something with a time and a place, and where to read about it here. */
export interface Entry {
  id: string;
  title: string;
  about: string;
  place: string;
  starts_at: string;
  ends_at: string;
  path: string;
}

export const calendarFile = (e: Entry): string =>
  [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Sutna//Events//AR",
    "BEGIN:VEVENT",
    `UID:${e.id}@sutna`,
    `DTSTAMP:${stamp(new Date().toISOString())}`,
    `DTSTART:${stamp(e.starts_at)}`,
    `DTEND:${stamp(e.ends_at)}`,
    `SUMMARY:${clean(e.title)}`,
    `LOCATION:${clean(e.place)}`,
    `DESCRIPTION:${clean(e.about)}`,
    `URL:${addressOf(e.path)}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:-PT1H",
    `DESCRIPTION:${clean(e.title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");

export const addToCalendar = (e: Entry): void => download("sutna-event.ics", "text/calendar;charset=utf-8", calendarFile(e));
