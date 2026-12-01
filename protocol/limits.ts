/** Maximum event identifier length. */
export const EVENT_ID = 200;
/** Maximum event subject length. */
export const EVENT_SUBJECT = 100;
/** Maximum event summary length. */
export const EVENT_SUMMARY = 200;
/** Maximum event detail length. */
export const EVENT_DETAIL = 4000;
/** Maximum event link length. */
export const EVENT_LINK = 500;
/** Maximum question title length. */
export const ASK_TITLE = 200;
/** Maximum question text length. */
export const ASK_TEXT = 4000;
/** Maximum question context length. */
export const ASK_ABOUT = 4000;
/** Maximum question key length. */
export const ASK_KEY = 100;
/** Maximum number of options in a question. */
export const ASK_OPTIONS = 5;
/** Exact option count in the first question schema branch. */
export const ASK_OPTIONS_TWO = 2;
/** Exact option count in the second question schema branch. */
export const ASK_OPTIONS_THREE = 3;
/** Exact option count in the third question schema branch. */
export const ASK_OPTIONS_FOUR = 4;
/** Maximum question option length. */
export const ASK_OPTION_TEXT = 200;
/** Maximum number of questions in a receipt. */
export const ASK_COUNT = 5;
/** Maximum notice title length. */
export const NOTICE_TITLE = 200;
/** Maximum notice text length. */
export const NOTICE_TEXT = 4000;
/** Maximum notice key length. */
export const NOTICE_KEY = 100;
/** Maximum number of notices in a receipt. */
export const NOTICE_COUNT = 10;
/** Maximum resolution reason length. */
export const RESOLVE_REASON = 1000;
/** Maximum number of resolutions in a receipt. */
export const RESOLVE_COUNT = 50;
/** Maximum follow-up key length. */
export const LATER_KEY = 100;
/** Maximum follow-up context length. */
export const LATER_ABOUT = 4000;
/** Maximum number of follow-ups in a receipt. */
export const LATER_COUNT = 10;
/** Maximum number of events in a receipt. */
export const EVENT_COUNT = 100;
/** Maximum run summary length. */
export const RESULT_SUMMARY = 500;
/** Maximum run error length. */
export const RESULT_ERROR = 500;
/** Maximum agent session identifier length. */
export const SESSION = 500;
/** Maximum session link length. */
export const SESSION_LINK = 500;
/** Maximum answer text length. */
export const ANSWER_TEXT = 4000;
/** Maximum answer author length. */
export const ANSWER_BY = 500;
/** Maximum answer reference length. */
export const ANSWER_REF = 500;
/** Maximum delivery reference length. */
export const DELIVERY_REF = 500;
/** Maximum delivery error length. */
export const DELIVERY_ERROR = 300;
/** Maximum source message length. */
export const TELL_SOURCE_TEXT = 20000;
/** Maximum worker message length. */
export const TELL_WORKER_TEXT = 20000;
/** Maximum worker task title length. */
export const WORKER_TASK = 200;
/** Maximum job token length. */
export const JOB_TOKEN = 100;
/** Maximum pause reason length. */
export const PAUSE_REASON = 500;
/** Maximum claim identifier length on the worker endpoint. */
export const WORKER_CLAIM = 200;
/** Maximum rule name length in protocol responses. */
export const RULE_NAME = 200;
/** Maximum rejected receipt field name length. */
export const REJECTED_FIELD = 500;
/** Maximum rejected receipt reason length. */
export const REJECTED_REASON = 1000;
/** Maximum fact type length. */
export const FACT_TYPE = 100;
/** Maximum fact table name length. */
export const FACT_TABLE = 100;
/** Maximum fact key length. */
export const FACT_KEY = 500;
/** Maximum protocol error message length. */
export const HUB_ERROR = 4000;
/** Maximum title copied from a delivery issue into an owner question. */
export const DELIVERY_ASK_TITLE = 100;
/** Maximum issue text copied into a delivery owner question. */
export const DELIVERY_ASK_TEXT = 1500;
/** Maximum review findings text copied into a delivery notice. */
export const DELIVERY_NOTICE_TEXT = 1500;

/** Schema pointer to the authoritative maximum for each bounded field. */
export const SCHEMA_LIMITS = {
  "/$defs/event/properties/id/maxLength": EVENT_ID,
  "/$defs/event/properties/subject/maxLength": EVENT_SUBJECT,
  "/$defs/event/properties/summary/maxLength": EVENT_SUMMARY,
  "/$defs/event/properties/detail/maxLength": EVENT_DETAIL,
  "/$defs/event/properties/link/maxLength": EVENT_LINK,
  "/$defs/ask/properties/title/maxLength": ASK_TITLE,
  "/$defs/ask/properties/text/maxLength": ASK_TEXT,
  "/$defs/ask/properties/options/items/maxLength": ASK_OPTION_TEXT,
  "/$defs/ask/properties/options/maxItems": ASK_OPTIONS,
  "/$defs/ask/properties/about/maxLength": ASK_ABOUT,
  "/$defs/ask/properties/key/maxLength": ASK_KEY,
  "/$defs/ask/oneOf/0/properties/options/maxItems": ASK_OPTIONS_TWO,
  "/$defs/ask/oneOf/1/properties/options/maxItems": ASK_OPTIONS_THREE,
  "/$defs/ask/oneOf/2/properties/options/maxItems": ASK_OPTIONS_FOUR,
  "/$defs/ask/oneOf/3/properties/options/maxItems": ASK_OPTIONS,
  "/$defs/notice/properties/title/maxLength": NOTICE_TITLE,
  "/$defs/notice/properties/text/maxLength": NOTICE_TEXT,
  "/$defs/notice/properties/key/maxLength": NOTICE_KEY,
  "/$defs/resolve/properties/reason/maxLength": RESOLVE_REASON,
  "/$defs/later/oneOf/0/properties/key/maxLength": LATER_KEY,
  "/$defs/later/oneOf/1/properties/key/maxLength": LATER_KEY,
  "/$defs/later/oneOf/1/properties/about/maxLength": LATER_ABOUT,
  "/$defs/result/properties/summary/maxLength": RESULT_SUMMARY,
  "/$defs/result/properties/error/maxLength": RESULT_ERROR,
  "/$defs/result/properties/session/maxLength": SESSION,
  "/$defs/result/properties/ask/maxItems": ASK_COUNT,
  "/$defs/result/properties/notice/maxItems": NOTICE_COUNT,
  "/$defs/result/properties/resolve/maxItems": RESOLVE_COUNT,
  "/$defs/result/properties/later/maxItems": LATER_COUNT,
  "/$defs/result/properties/events/maxItems": EVENT_COUNT,
  "/$defs/started/properties/session/maxLength": SESSION,
  "/$defs/started/properties/link/maxLength": SESSION_LINK,
  "/$defs/answer/properties/text/maxLength": ANSWER_TEXT,
  "/$defs/answer/properties/by/maxLength": ANSWER_BY,
  "/$defs/answer/properties/ref/maxLength": ANSWER_REF,
  "/$defs/delivered/properties/ref/maxLength": DELIVERY_REF,
  "/$defs/failed/properties/error/maxLength": DELIVERY_ERROR,
  "/$defs/tell-source/properties/text/maxLength": TELL_SOURCE_TEXT,
  "/$defs/tell-worker/properties/text/maxLength": TELL_WORKER_TEXT,
  "/$defs/tell-worker/properties/task/maxLength": WORKER_TASK,
  "/$defs/ask-worker/properties/task/maxLength": WORKER_TASK,
  "/$defs/job/properties/token/maxLength": JOB_TOKEN,
  "/$defs/card/oneOf/0/properties/options/maxItems": ASK_OPTIONS,
  "/$defs/eventAck/properties/routed/items/maxLength": RULE_NAME,
  "/$defs/eventAck/properties/paused/items/maxLength": RULE_NAME,
  "/$defs/eventOutcome/properties/routed/items/maxLength": RULE_NAME,
  "/$defs/eventOutcome/properties/paused/items/maxLength": RULE_NAME,
  "/$defs/eventOutcome/properties/runs/items/properties/rule/maxLength": RULE_NAME,
  "/$defs/receiptAck/properties/rejected/items/properties/what/maxLength": REJECTED_FIELD,
  "/$defs/receiptAck/properties/rejected/items/properties/reason/maxLength": REJECTED_REASON,
  "/$defs/fact/properties/type/maxLength": FACT_TYPE,
  "/$defs/fact/properties/changes/items/properties/table/maxLength": FACT_TABLE,
  "/$defs/fact/properties/changes/items/properties/key/maxLength": FACT_KEY,
  "/$defs/error/properties/error/maxLength": HUB_ERROR,
} as const;
