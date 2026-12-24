import { DAYS, languageNow, many, say } from "./say.ts";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const make = (options: Intl.DateTimeFormatOptions) => {
  const both = {
    ar: new Intl.DateTimeFormat("ar-EG-u-nu-latn", options),
    en: new Intl.DateTimeFormat("en-EG", options),
  };
  // The hour and its half of the day stay on one line.
  return (at: string | number | Date) => both[languageNow()].format(new Date(at)).replaceAll(" ", options.hour ? "\u00a0" : " ");
};

export const clock = make({ hour: "numeric", minute: "2-digit", hour12: true });
export const weekday = make({ weekday: "long" });
export const shortDay = make({ weekday: "short" });
export const dayMonth = make({ day: "numeric", month: "long" });
export const monthOnly = make({ month: "long" });
export const monthYear = make({ month: "long", year: "numeric" });
export const fullDate = make({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
export const dayNumber = make({ day: "numeric" });
export const shortMonth = make({ month: "short" });

const midnight = (at: Date) => new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime();
/** How many midnights lie between now and then: 0 today, 1 tomorrow, -1 yesterday. */
export const daysAway = (at: string | number | Date): number => Math.round((midnight(new Date(at)) - midnight(new Date())) / DAY);

/** How long ago, as one would say it. */
export function ago(at: string): string {
  const past = Date.now() - Date.parse(at);
  if (past < 60_000) return say("دلوقتي", "now");
  if (past < HOUR) return say(`من ${Math.floor(past / 60_000)} د`, `${Math.floor(past / 60_000)}m`);
  if (past < 12 * HOUR || daysAway(at) === 0) return say(`من ${Math.floor(past / HOUR)} س`, `${Math.floor(past / HOUR)}h`);
  const days = -daysAway(at);
  if (days === 1) return say("امبارح", "yesterday");
  if (days < 7) return weekday(at);
  return new Date(at).getFullYear() === new Date().getFullYear() ? dayMonth(at) : `${dayMonth(at)} ${new Date(at).getFullYear()}`;
}

/** When something will be: "النهارده 4:30 م", "الأحد 10:00 ص". */
export function coming(at: string): string {
  const days = daysAway(at);
  const day =
    days === 0
      ? say("النهارده", "Today")
      : days === 1
        ? say("بكرة", "Tomorrow")
        : days === -1
          ? say("امبارح", "Yesterday")
          : days > 1 && days < 7
            ? weekday(at)
            : `${weekday(at)} ${dayMonth(at)}`;
  return `${day} ${clock(at)}`;
}

export function until(day: string): string {
  const days = daysAway(`${day}T00:00`);
  if (days <= 0) return say("النهارده", "today");
  if (days < 60) return say(`باقي ${many(days, DAYS)}`, `${many(days, DAYS)} left`);
  const months = Math.round(days / 30.44);
  if (months < 24) return say(`باقي ${months} شهر`, `${months} months left`);
  const years = Math.round(days / 365.25);
  return say(`باقي ${years} ${years <= 10 ? "سنين" : "سنة"}`, `${years} years left`);
}

/** For <input type="datetime-local">, in the time of this place. */
export const forInput = (at: Date): string => new Date(at.getTime() - at.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
export const fromInput = (value: string): string => new Date(value).toISOString();
