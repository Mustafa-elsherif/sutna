/** What travels between the server and the page. */

export type Role = "student" | "assistant" | "professor" | "staff" | "graduate";
export type Audience = "everyone" | "school" | "program" | "class" | "followers" | "room";
export type PostKind = "post" | "question" | "team" | "lost" | "found" | "notice";
export type CheerKind = "like" | "love" | "bravo" | "laugh" | "sad" | "idea";
export type Tint = "purple" | "coral" | "teal";
export type RoomKind = "course" | "club" | "class" | "project" | "interest" | "office";
export type Door = "open" | "ask" | "hidden";
export type NoticeKind =
  | "cheer"
  | "remark"
  | "reply"
  | "remark-cheer"
  | "mention"
  | "answer"
  | "follow"
  | "thanks"
  | "room-asked"
  | "room-in"
  | "room-invited"
  | "room-post"
  | "event-new"
  | "event-in"
  | "event-off"
  | "ride-asked"
  | "ride-in"
  | "ride-no"
  | "ride-off"
  | "hours-taken"
  | "hours-off"
  | "moment-love"
  | "letter-open"
  | "removed";

export interface Card {
  id: string;
  name: string;
  role: Role;
  program: string | null;
  class_of: number | null;
  photo: string | null;
}

export interface Picture {
  id: string;
  width: number;
  height: number;
  tint: string;
  words: string;
}

export interface Project {
  id: string;
  title: string;
  about: string;
  link: string | null;
  picture: Picture | null;
  year: number;
  mates: Card[];
}

export interface Thanks {
  id: string;
  giver: Card;
  words: string;
  skill: string | null;
  at: string;
}

export interface Me extends Card {
  email: string;
  listed_as: string;
  school: string | null;
  headline: string;
  about: string;
  skills: string[];
  links: string[];
  cover: string | null;
  language: "ar" | "en";
  quiet: string[];
  moderator: boolean;
  admin: boolean;
  state: "new" | "active" | "suspended" | "left";
}

export interface Person extends Card {
  /** The directory's name for them, when they chose to be called something else. */
  listed_as: string;
  school: string | null;
  headline: string;
  about: string;
  skills: string[];
  links: string[];
  cover: Picture | null;
  joined_at: string;
  followers: number;
  following: number;
  posts: number;
  i_follow: boolean;
  follows_me: boolean;
  projects: Project[];
  thanks: Thanks[];
  rooms: RoomCard[];
}

export interface Poll {
  choices: { place: number; words: string; votes: number }[];
  ends_at: string;
  mine: number | null;
  /** Votes are told only to those who have voted, or when it is over. */
  told: boolean;
}

export interface Post {
  id: string;
  at: string;
  author: Card | null;
  /** True for one's own posts, asked with a name or without. */
  mine: boolean;
  room: { id: string; name: string; tint: Tint; official: boolean } | null;
  kind: PostKind;
  words: string;
  audience: Audience;
  audience_is: string | null;
  details: { seats?: number; skills?: string[]; until?: string; place?: string };
  pictures: Picture[];
  poll: Poll | null;
  settled: boolean;
  answer: string | null;
  cheers: number;
  kinds: CheerKind[];
  my_cheer: CheerKind | null;
  remarks: number;
  saved: boolean;
  changed: boolean;
}

export interface Remark {
  id: string;
  at: string;
  parent: string | null;
  author: Card | null;
  mine: boolean;
  /** The one who asked, answering in their own hidden question. */
  asker: boolean;
  words: string;
  cheers: number;
  cheered: boolean;
  changed: boolean;
}

export interface RoomCard {
  id: string;
  name: string;
  kind: RoomKind;
  tint: Tint;
  official: boolean;
  members: number;
  cover: string | null;
}

export interface Room extends RoomCard {
  about: string;
  door: Door;
  only_leads: boolean;
  closed: boolean;
  part: "member" | "lead" | "owner" | null;
  state: "in" | "asked" | "invited" | null;
  can_write: boolean;
  leads: Card[];
  asking: number;
  new_posts: number;
}

export interface Member extends Card {
  part: "member" | "lead" | "owner";
  state: "in" | "asked" | "invited";
}

export interface CampusEvent {
  id: string;
  title: string;
  about: string;
  place: string;
  starts_at: string;
  ends_at: string;
  seats: number | null;
  going: number;
  off: boolean;
  tint: Tint;
  cover: Picture | null;
  host: Card;
  room: { id: string; name: string; tint: Tint; official: boolean } | null;
  mine: boolean;
  my_state: "going" | "waiting" | "maybe" | null;
  came: boolean;
  faces: Card[];
}

export interface Ride {
  id: string;
  driver: Card;
  mine: boolean;
  way: "to" | "from";
  area: string;
  spot: string;
  leaves_at: string;
  seats: number;
  taken: number;
  for_women: boolean;
  words: string;
  off: boolean;
  my_state: "asked" | "in" | "no" | null;
  riders: (Card & { state: "asked" | "in" | "no"; words: string })[];
}

/** Office hours of someone who teaches or works here, cut into equal turns. */
export interface Hours {
  id: string;
  owner: Card;
  mine: boolean;
  place: string;
  words: string;
  starts_at: string;
  ends_at: string;
  minutes: number;
  off: boolean;
  /** Which turn is mine, counted from 0. */
  my_turn: number | null;
  /** `by` is told only to the one who keeps the hours. */
  turns: { at: string; taken: boolean; by: (Card & { words: string }) | null }[];
}

export interface Moment {
  id: string;
  class_of: number;
  taken_on: string;
  words: string;
  picture: Picture;
  adder: Card | null;
  mine: boolean;
  event: { id: string; title: string } | null;
  loves: number;
  loved: boolean;
}

export interface Letter {
  id: string;
  class_of: number;
  title: string;
  opens_on: string;
  tint: Tint;
  author: Card | null;
  mine: boolean;
  open: boolean;
  words?: string;
  picture?: Picture | null;
}

export interface ChatCard {
  id: string;
  title: string | null;
  people: Card[];
  last: { words: string; at: string; mine: boolean; picture: boolean } | null;
  unread: number;
  known: boolean;
  hushed: boolean;
  open: boolean;
}

export interface Message {
  id: string;
  chat: string;
  author: Card | null;
  mine: boolean;
  words: string;
  picture: Picture | null;
  at: string;
}

export interface Notice {
  id: string;
  at: string;
  kind: NoticeKind;
  actor: Card | null;
  /** How many others did the same, folded into this one. */
  others: number;
  post: string | null;
  remark: string | null;
  room: string | null;
  event: string | null;
  ride: string | null;
  words: string;
  seen: boolean;
}

/** One of the members, as a moderator sees them. */
export interface Watched {
  card: Card;
  moderator: boolean;
  admin: boolean;
  state: "active" | "suspended";
  restricted_until: string | null;
  /** How many of their posts were removed after a report. */
  removed: number;
}

export interface Report {
  id: string;
  at: string;
  kind: string;
  target: string;
  reason: string;
  words: string;
  copy: string;
  count: number;
  /** Three people reported it, so that nobody sees it until it is judged. */
  held: boolean;
  hidden: boolean;
  opening: { asked_by: Card; reason: string; opened: boolean; by_me: boolean } | null;
}

export interface Day {
  events: CampusEvent[];
  rides: { to: number; from: number };
  /** Hours that I keep, or have a turn in. */
  hours: Hours[];
  letters: Letter[];
  before: Moment[];
}

export interface Page<T> {
  items: T[];
  /** Give this back as `before` for the next page. */
  next: string | null;
}

export interface Counts {
  notices: number;
  chats: number;
  requests: number;
}

/** What the live line carries: that something happened and where, and never a word of it. */
export type LiveEvent =
  | { kind: "message"; chat: string }
  | { kind: "unsaid"; chat: string; id: string }
  | { kind: "typing"; chat: string; person: string }
  | { kind: "read"; chat: string; person: string; at: string }
  | { kind: "notice" }
  | { kind: "counts" };

export interface Session {
  here: boolean;
  demo: boolean;
}
