import auto from "../../autos/frostival-auto.js";

/** The drop's backend, which the mini app talks to for everything */
export const API_URL = "https://server.frostival.online/api";

/** The domain a TON proof is signed for, as the page's TonConnect manifest names it */
export const TON_PROOF_DOMAIN = "frostival.fun";

/** The mini app's direct link, which invite codes are appended to */
export const MINI_APP_LINK = "https://t.me/FrostivalBot/snow";

/** The FSTVL jetton the drop pays out and mines against */
export const FSTVL_TOKEN = auto.token;

/** The drop's withdrawal minimum, used until the live one has been read */
export const MINIMUM_WITHDRAWAL = auto.minWithdrawal;

/** The decimals of an in-app FSTVL amount */
export const FSTVL_DECIMALS = 6;

/** The error codes the backend answers with */
export const ERROR_CODE = Object.freeze({
  MAINTENANCE: "maintenance",
  AGE_UNCONFIRMED: "age_unconfirmed",
});

/** The status a call is refused with once its session has ended */
export const UNAUTHORIZED_STATUS = 401;

/** What stands between the account and mining */
export const MINING_BLOCKER = Object.freeze({
  NO_WALLET: "no_wallet",
  NO_SEAL: "no_seal",
  NO_TOKEN: "no_token",
  NO_HOLDING: "no_holding",
  NO_ICE: "no_ice",
});

/** What stands between the account and a withdrawal */
export const WITHDRAWAL_BLOCKER = Object.freeze({
  CLOSED: "closed",
  NO_WALLET: "no_wallet",
  NO_PASS: "no_pass",
  OPEN_REQUEST: "open_request",
  COOLDOWN: "cooldown",
});

/** The Frost Seal's status, which opens mining once active */
export const SEAL_STATUS = Object.freeze({
  NONE: "none",
  AWAITING: "awaiting",
  ACTIVE: "active",
  DESTROYED: "destroyed",
  REVOKED: "revoked",
});

/** TON kept aside for the wallet's own fees when paying for the seal */
export const SEAL_GAS_TON = 0.05;

/** The most TON an order may ask on top of the seal's listed price */
export const SEAL_PRICE_TOLERANCE_TON = 0.1;

/** The TON mainnet id a seal order must name */
export const TON_MAINNET = "-239";

/** How the drop is polled after paying for the seal */
export const SEAL_CHECK_FIRST_SECONDS = 10;
export const SEAL_CHECK_SECONDS = 5;
export const SEAL_CHECK_ATTEMPTS = 24;

/** How long a sent seal payment is only polled before it may be paid again */
export const SEAL_SENT_WINDOW_MINUTES = 20;

/** The storage key for when the seal payment was last sent */
export const SEAL_SENT_AT_KEY = "sealSentAt";

/** A task's kind on the board */
export const TASK_KIND = Object.freeze({
  CHANNEL: "telegram_channel",
  GROUP: "telegram_group",
  BOOST: "chat_boost",
  STORY: "story_share",
  INVITE: "invite_friends",
  WALLET: "wallet_connect",
  LINK: "visit_link",
  PASS_TIER: "reach_pass_tier",
});

/** The status of a finished task, which reopens at its reset time */
export const TASK_DONE = "done";

/** The slot bets the page offers, used when the live ones cannot be read */
export const SLOT_BETS = Object.freeze([1, 2, 3, 5, 10, 15, 20, 25, 50]);

/** How many pulls the free energy is spread over, which reaches more milestones than a few large bets */
export const SLOT_SPREAD = 20;

/** The most pulls or rides in one round, and rounds in one pass */
export const MAX_PLAYS = 200;
export const MAX_ROUNDS = 10;

/** How long the reels or the wheel take to settle, in seconds */
export const PLAY_SECONDS = 2;

/** The boxes by tier, each with its balance field */
export const BOX_FIELDS = Object.freeze({
  tag: "boxTag",
  ribbon: "boxRibbon",
  frost: "boxFrost",
  gilded: "boxGilded",
});

/** The most boxes one request opens */
export const MAX_BOXES = 50;

/** The ribbons one Tag box is made from */
export const RIBBONS_PER_BOX = 60;

/** The free track of the Frost Pass */
export const FREE_TRACK = "free";

/** A withdrawal's status in the account */
export const PAYOUT_STATUS = Object.freeze({
  OWED: "owed",
  PENDING: "pending",
  APPROVED: "approved",
  SENDING: "sending",
  REVIEW: "review",
  SENT: "sent",
  FAILED: "failed",
  DECLINED: "declined",
  CANCELLED: "cancelled",
  REFUNDED: "refunded",
});

export const PENDING_PAYOUT_STATUSES = [
  PAYOUT_STATUS.OWED,
  PAYOUT_STATUS.PENDING,
  PAYOUT_STATUS.APPROVED,
  PAYOUT_STATUS.SENDING,
  PAYOUT_STATUS.REVIEW,
];

export const APPROVED_PAYOUT_STATUSES = [PAYOUT_STATUS.SENT];

export const FLAGGED_PAYOUT_STATUSES = [
  PAYOUT_STATUS.FAILED,
  PAYOUT_STATUS.DECLINED,
  PAYOUT_STATUS.CANCELLED,
  PAYOUT_STATUS.REFUNDED,
];
