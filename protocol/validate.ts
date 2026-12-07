// The protocol's own checks, with no state behind them: the hub applies them at its door, and a worker applies them to
// an Agent's receipt before handing it in, while the Agent can still be asked to write it again.
import { InputError } from "../kernel/errors.ts";
import {
  ASK_ABOUT,
  ASK_COUNT,
  ASK_KEY,
  ASK_OPTION_TEXT,
  ASK_OPTIONS,
  ASK_TEXT,
  ASK_TITLE,
  EVENT_COUNT,
  EVENT_DETAIL,
  EVENT_ID,
  EVENT_LINK,
  EVENT_SUBJECT,
  EVENT_SUMMARY,
  LATER_ABOUT,
  LATER_COUNT,
  LATER_KEY,
  NOTICE_COUNT,
  NOTICE_KEY,
  NOTICE_TEXT,
  NOTICE_TITLE,
  RESOLVE_COUNT,
  RESOLVE_REASON,
  RESULT_ERROR,
  RESULT_SUMMARY,
  SESSION,
} from "./limits.ts";

export const EVENT_TYPE = /^[a-z][a-z0-9_.-]{0,63}$/;
/** What the protocol allows a card answer to carry: the schema says so, and the hub keeps it. */
export { ANSWER_TEXT, ANSWER_BY, ANSWER_REF, DELIVERY_REF } from "./limits.ts";
export type Later = { key: string; at?: string; about?: string; cancel?: boolean };
export type Ask = { title: string; text: string; options: string[]; recommend?: number; about?: string; key?: string };
export type Notice = { title: string; text: string; key?: string; fyi?: boolean };
export type Usage = { input?: number; output?: number; cached?: number; cost?: number };

/** Missing figures stay missing: zero is a price or token count that was actually reported. */
export function addUsage(total: Usage | undefined, more: Usage | undefined): Usage | undefined {
  if (!more) return total;
  const result = { ...total };
  for (const field of Object.keys(more) as (keyof Usage)[])
    if (more[field] !== undefined) result[field] = (result[field] ?? 0) + more[field];
  return result;
}
export type Result = {
  outcome: "done" | "nothing" | "failed" | "cancelled";
  summary?: string;
  error?: string;
  /** A failed round's agent can't work again before this time, such as a subscription's usage limit resetting then. */
  limitedUntil?: string;
  session?: string;
  usage?: Usage;
  ask?: Ask[];
  notice?: Notice[];
  resolve?: { card: number; reason: string }[];
  later?: Later[];
  events?: EventInput[];
};
export type Rejected = { card?: number; what?: string; reason: string };

export type EventInput = {
  id: string;
  type: string;
  subject: string;
  summary: string;
  detail: string;
  link: string;
  hops: number;
};

const LIMITS = {
  id: EVENT_ID,
  subject: EVENT_SUBJECT,
  summary: EVENT_SUMMARY,
  detail: EVENT_DETAIL,
  link: EVENT_LINK,
} as const;
const FIELDS = ["id", "type", "subject", "summary", "detail", "link", "hops"];

export function parseEvent(input: unknown): EventInput {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new InputError("事件要是一个 JSON 对象");
  }
  const given = input as Record<string, unknown>;
  for (const name of Object.keys(given)) if (!FIELDS.includes(name)) throw new InputError(`不认识的字段：${name}`);
  const field = (name: keyof typeof LIMITS | "type", required = false) => {
    const value = given[name] ?? "";
    if (typeof value !== "string") throw new InputError(`${name} 要是文字`);
    if (required && !value) throw new InputError(`缺少 ${name}`);
    if (name !== "type" && [...value].length > LIMITS[name]) throw new InputError(`${name} 最多 ${LIMITS[name]} 个字`);
    return value;
  };
  const hops = given.hops === undefined ? 0 : given.hops;
  if (!Number.isSafeInteger(hops) || (hops as number) < 0) throw new InputError("hops 要是非负整数");
  const event = {
    id: field("id", true),
    type: field("type", true),
    subject: field("subject"),
    summary: field("summary"),
    detail: field("detail"),
    link: field("link"),
    hops: hops as number,
  };
  // Half a Unicode character is stored and looked up as different bytes, so the same id would never be recognised again.
  if (!event.id.isWellFormed()) throw new InputError("id 里有不完整的字符");
  if (!EVENT_TYPE.test(event.type)) throw new InputError("type 只能用小写字母、数字和 . _ -，以字母开头");
  // The subject and link go into the Agent's prompt, so neither may carry words: a subject is an identifier, a link a
  // web address in plain ASCII (anything else percent-encoded).
  if (!/^[A-Za-z0-9#._:\/@-]*$/.test(event.subject)) throw new InputError("subject 只能用字母、数字和 # . _ : / @ -");
  if (event.link && !/^https?:\/\/[\x21-\x7e]+$/.test(event.link)) {
    throw new InputError("link 要是网址，非 ASCII 的字要先编码");
  }
  return event;
}

type Item = Record<string, unknown>;

const text = (value: unknown, limit: number) =>
  typeof value === "string" && value.trim() !== "" && [...value].length <= limit;
const optional = (value: unknown, limit: number) =>
  value === undefined || (typeof value === "string" && [...value].length <= limit);
const only = (item: object, names: string[]) => Object.keys(item).every((name) => names.includes(name));
const isItem = (value: unknown) => typeof value === "object" && value !== null && !Array.isArray(value);
const items = (value: unknown, limit: number): value is Item[] =>
  value === undefined || (Array.isArray(value) && value.length <= limit && value.every(isItem));
/** A list of at most `limit` objects that each pass, or no list at all. */
const listOf = (value: unknown, limit: number, valid: (item: Item) => boolean) =>
  items(value, limit) && (value === undefined || value.every(valid));

export function dateTime(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const parts = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.exec(value);
  if (!parts || !Number.isFinite(Date.parse(value))) return false;
  const [year, month, day, hour, minute, second] = parts.slice(1).map(Number);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysIn = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return month >= 1 && month <= 12 && day >= 1 && day <= daysIn[month - 1] && hour < 24 && minute < 60 && second < 60;
}

const validAsk = (ask: Item) =>
  only(ask, ["title", "text", "options", "recommend", "about", "key"]) &&
  text(ask.title, ASK_TITLE) &&
  text(ask.text, ASK_TEXT) &&
  optional(ask.about, ASK_ABOUT) &&
  optional(ask.key, ASK_KEY) &&
  Array.isArray(ask.options) &&
  ask.options.length >= 2 &&
  ask.options.length <= ASK_OPTIONS &&
  ask.options.every((option) => text(option, ASK_OPTION_TEXT)) &&
  (ask.recommend === undefined ||
    (Number.isInteger(ask.recommend) &&
      (ask.recommend as number) >= 0 &&
      (ask.recommend as number) < ask.options.length));

/** A question as a receipt asks it, here asked by a task elsewhere. */
export const isAsk = (value: unknown) => isItem(value) && validAsk(value as Item);

const validNotice = (notice: Item) =>
  only(notice, ["title", "text", "key", "fyi"]) &&
  text(notice.title, NOTICE_TITLE) &&
  text(notice.text, NOTICE_TEXT) &&
  optional(notice.key, NOTICE_KEY) &&
  (notice.fyi === undefined || typeof notice.fyi === "boolean");

const validResolve = (item: Item) =>
  only(item, ["card", "reason"]) &&
  Number.isSafeInteger(item.card) &&
  (item.card as number) > 0 &&
  text(item.reason, RESOLVE_REASON);

const validLater = (later: Item) =>
  only(later, ["key", "at", "about", "cancel"]) &&
  text(later.key, LATER_KEY) &&
  (later.cancel === true
    ? later.at === undefined
    : dateTime(later.at) && text(later.about, LATER_ABOUT) && later.cancel === undefined);

const validUsage = (usage: unknown) =>
  usage === undefined ||
  (isItem(usage) &&
    Object.values(usage as Item).every((count) => typeof count === "number" && Number.isFinite(count) && count >= 0));

export function parseResult(input: unknown): Result {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new InputError("结果要是一个 JSON 对象");
  }
  const result = { ...input } as Item;
  if (
    !only(result, [
      "outcome",
      "summary",
      "error",
      "limitedUntil",
      "session",
      "usage",
      "ask",
      "notice",
      "resolve",
      "later",
      "events",
    ])
  ) {
    throw new InputError("结果里有不认识的字段");
  }
  if (!["done", "nothing", "failed", "cancelled"].includes(result.outcome as string)) {
    throw new InputError("outcome 只能是 done、nothing、failed、cancelled");
  }
  if (
    !optional(result.summary, RESULT_SUMMARY) ||
    !optional(result.error, RESULT_ERROR) ||
    !optional(result.session, SESSION)
  ) {
    throw new InputError(`summary、error、session 最多 ${RESULT_SUMMARY} 字`);
  }
  if (result.limitedUntil !== undefined && (result.outcome !== "failed" || !dateTime(result.limitedUntil))) {
    throw new InputError("limitedUntil 只能跟 failed 一起交，要是带时区的 ISO 时间");
  }
  if (!validUsage(result.usage)) throw new InputError("usage 要是对象，里面要是有限的非负数字");
  if (!listOf(result.ask, ASK_COUNT, validAsk)) {
    throw new InputError(
      `ask 每一项要有 title、text 和 2 到 ${ASK_OPTIONS} 个 options，recommend 是其中一个的序号，最多 ${ASK_COUNT} 项`,
    );
  }
  if (!listOf(result.notice, NOTICE_COUNT, validNotice)) {
    throw new InputError(`notice 每一项要有 title 和 text，最多 ${NOTICE_COUNT} 项`);
  }
  if (!listOf(result.resolve, RESOLVE_COUNT, validResolve)) {
    throw new InputError(`resolve 每一项要有卡片编号和 ${RESOLVE_REASON} 字以内的核实依据，最多 ${RESOLVE_COUNT} 项`);
  }
  if (!listOf(result.later, LATER_COUNT, validLater)) {
    throw new InputError(`later 每一项要有 key，以及带时区的 at 和 about，或者 cancel: true，最多 ${LATER_COUNT} 项`);
  }
  if (result.events !== undefined) {
    if (!items(result.events, EVENT_COUNT)) throw new InputError(`events 最多 ${EVENT_COUNT} 项`);
    result.events = result.events.map(parseEvent);
  }
  return result as Result;
}
