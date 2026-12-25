/** What travels between the server and the page. */

export type Role = "student" | "assistant" | "professor" | "staff" | "graduate";
export type Audience = "everyone" | "school" | "program" | "class" | "followers" | "room";
export type PostKind = "post" | "question" | "notice";
export type CheerKind = "like" | "love" | "bravo" | "laugh" | "sad" | "idea";
export type Tint = "purple" | "coral" | "teal";
export type RoomKind = "course" | "club" | "class" | "project" | "interest" | "office";
export type Door = "open" | "ask";
export type StoryTint = Tint | "night" | "sand";
/** Whom one lets message, comment and mention. */
export type Whom = "everyone" | "followed" | "nobody";
export type NoticeKind =
  | "cheer"
  | "remark"
  | "reply"
  | "remark-cheer"
  | "mention"
  | "answer"
  | "follow"
  | "follow-ask"
  | "follow-yes"
  | "story-love"
  | "thanks"
  | "room-asked"
  | "room-in"
  | "room-invited"
  | "room-post"
  | "event-new"
  | "event-off"
  | "moment-love"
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
  private: boolean;
  may_message: Whom;
  may_remark: Whom;
  may_mention: Whom;
  receipts: boolean;
  /** Words that no comment under one's posts may hold. */
  unwelcome: string[];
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
  private: boolean;
  /** Whether what they post is for the one asking. */
  open: boolean;
  /** I have asked to follow, and they have not answered. */
  asked: boolean;
  asks_me: boolean;
  muted: boolean;
  close: boolean;
  takes_messages: boolean;
  story: "new" | "seen" | null;
  highlights: { id: string; title: string; cover: Partial<Picture> & { tint: string } }[];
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
  author: Card;
  mine: boolean;
  room: { id: string; name: string; tint: Tint; official: boolean } | null;
  kind: PostKind;
  words: string;
  audience: Audience;
  audience_is: string | null;
  pictures: Picture[];
  poll: Poll | null;
  answer: string | null;
  /** Whether the one asking may not comment: it was closed, or is not for them. */
  closed: boolean;
  pinned: boolean;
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
  author: Card;
  mine: boolean;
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
  going: number;
  off: boolean;
  tint: Tint;
  cover: Picture | null;
  host: Card;
  room: { id: string; name: string; tint: Tint; official: boolean } | null;
  mine: boolean;
  my_state: "going" | "interested" | null;
  faces: Card[];
}

/** A picture or a few words that go by themselves after a day. */
export interface Story {
  id: string;
  at: string;
  author: Card;
  mine: boolean;
  picture: Picture | null;
  words: string;
  tint: StoryTint;
  audience: "everyone" | "followers" | "close";
  ends_at: string;
  seen: boolean;
  loved: boolean;
  /** Told only to the one whose story it is. */
  views: number | null;
  loves: number | null;
}

/** Somebody whose stories are open now. */
export interface Teller {
  who: Card;
  mine: boolean;
  fresh: boolean;
  close: boolean;
  items: Story[];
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

export interface ChatCard {
  id: string;
  title: string | null;
  people: Card[];
  last: { words: string; at: string; mine: boolean; picture: boolean; post: boolean } | null;
  unread: number;
  known: boolean;
  hushed: boolean;
  open: boolean;
  /** I have written once, and they have not answered yet. */
  waits: boolean;
}

export interface Message {
  id: string;
  chat: string;
  author: Card | null;
  mine: boolean;
  words: string;
  picture: Picture | null;
  at: string;
  /** A post that was passed on, or nothing when the reader may not open it. */
  post: { id: string; author: Card; words: string; picture: Picture | null } | null;
  story: { id: string; words: string; tint: StoryTint; picture: Picture | null } | null;
  answers: { id: string; mine: boolean; words: string; picture: boolean } | null;
  hearts: number;
  hearted: boolean;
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
  words: string;
  seen: boolean;
}

/** Who somebody is in the university's own directory. Only moderators are told. */
export interface Identity {
  email: string;
  listed_as: string;
  /** How many of their posts, comments and stories were removed after a report. */
  removed: number;
  /** How many times in thirty days something of theirs was refused before it was sent. */
  refused: number;
}

/** One of the members, as a moderator sees them. */
export interface Watched {
  card: Card;
  moderator: boolean;
  admin: boolean;
  state: "active" | "suspended";
  restricted_until: string | null;
  identity: Identity;
  joined_at: string;
  seen_at: string | null;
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
  about: (Card & Identity) | null;
}

export interface Day {
  events: CampusEvent[];
  before: Moment[];
}

export interface Page<T> {
  items: T[];
  /** Give this back as `before` for the next page. */
  next: string | null;
}

export interface Counts {
  notices: number;
  /** Those waiting to follow a private account. */
  asks: number;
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
