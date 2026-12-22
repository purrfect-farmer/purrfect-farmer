import auto from "../../autos/blockmunchers-auto.js";

/** Whether miners are bought with withdrawable coins too, not only with bonus coins */
export const REINVEST_ENABLED = false;

/** The drop's backend, which the mini app talks to for everything */
export const API_URL = "https://blockmunchers.xyz/api";

/** The bot whose chat the drop wants opened before it lets an account play */
export const BOT_LINK = "https://t.me/BlockMunchersApp";

/** The start parameter that opens the bot's chat without an invite */
export const DEFAULT_START_PARAM = "dm";

/** An invite code as the drop hands it out */
export const INVITE_PATTERN = /^i_[a-f0-9]{24}$/;

/** How long the bot takes to register a start, in seconds, and how often it is checked */
export const ACCESS_CHECK_SECONDS = 4;
export const ACCESS_CHECK_ATTEMPTS = 3;

/** The in-game balance */
export const COIN_CURRENCY = auto.currency;

/** The coins one dollar is worth */
export const COINS_PER_USD = 10_000;

/** The hashes one coin is mined from */
export const HASH_PER_COIN = 100_000;

/** How much faster a boost mines */
export const BOOST_FACTOR = 5;

/** The actions the backend answers */
export const ACTION = Object.freeze({
  ACCESS: "account.access",
  STATE: "state",
  COLLECT: "collect",
  BUY: "buy",
  EVENTS: "events.state",
  CLAIM_TASK: "events.claim",
  CLAIM_QUEST: "events.quest",
  OPEN_LINK: "events.link",
  COMBO: "events.combo",
  PROMO: "events.promo",
  WALLET_METHODS: "wallet.methods",
  WALLET_HISTORY: "wallet.history",
  WALLET_QUOTE: "wallet.quote",
  WALLET_WITHDRAW: "wallet.withdraw",
});

/** The sections of the events page */
export const SECTION = Object.freeze({
  TASKS: "tasks",
  QUESTS: "quests",
  COMBO: "combo",
  PROMO: "promo",
  FRIENDS: "friends",
});

/** The error codes the farmer acts on */
export const ERROR_CODE = Object.freeze({
  NETWORK: "NETWORK_ERROR",
  SERVER: "SERVER_ERROR",
  DEPOSIT_REQUIRED: "WITHDRAWAL_PAYIN_REQUIRED",
});

/** The status a call is refused with once its session has ended */
export const UNAUTHORIZED_STATUS = 401;

/** A task's kind on the board */
export const TASK_KIND = Object.freeze({
  LINK: "link",
  SUBSCRIPTION: "subscription",
  GAME: "game",
});

/** The extra seconds waited after a link task's timer */
export const LINK_MARGIN_SECONDS = 2;

/** The most rounds of quest claims in one pass, as each claim can ready the next tier */
export const MAX_QUEST_ROUNDS = 10;

/** The miners in one combo */
export const COMBO_SIZE = 3;

/** The miners on sale: price in coins, and the days one takes to mine its price */
export const MINERS = Object.freeze({
  jor: { name: "Chompy", price: 2_000, days: 150 },
  fin: { name: "Piranha", price: 20_000, days: 100 },
  bur: { name: "Digger", price: 100_000, days: 80 },
  raccoon: { name: "Bandit", price: 500_000, days: 70 },
  shark: { name: "Byte Shark", price: 1_000_000, days: 65 },
  king: { name: "King Crunch", price: 2_500_000, days: 60 },
  titan: { name: "Titan", price: 10_000_000, days: 50 },
});

/** The most miners one purchase takes */
export const MAX_PURCHASE = 1000;

/** The parts of a whole a discount rate is counted in */
export const RATE_SCALE = 1_000_000;

/** Mining storage in minutes: the free part and its ceiling */
export const STORAGE_BASE_MINUTES = 8 * 60;
export const STORAGE_LIMIT_MINUTES = 120 * 60;

/** The storage each Stash mutant adds, in minutes by the miner it came from */
export const STASH_MINUTES = Object.freeze({
  jor: 5,
  fin: 30,
  bur: 60,
  raccoon: 90,
  shark: 150,
  king: 270,
  titan: 360,
});

/** The storage each paid pack adds, in hours */
export const PACK_HOURS = Object.freeze({
  9: 1,
  29: 2,
  99: 3,
  499: 4,
  1490: 6,
});

/** The storage key for the address withdrawals are sent to */
export const PAYOUT_ADDRESS_KEY = "payoutAddress";

/** The payout method that sends native TON */
export const TON_METHOD = "ton";

/** The wallet history's type for a deposit; every other row is a withdrawal */
export const DEPOSIT_TYPE = "deposit";

/** The deposits an account needs before it may withdraw, in dollars */
export const REQUIRED_DEPOSIT_USD = 2;

/** The drop's withdrawal minimum, used until the live one has been read */
export const MINIMUM_WITHDRAWAL = auto.minWithdrawal;

/** A withdrawal's status in the account */
export const WITHDRAWAL_STATUS = Object.freeze({
  PENDING: "pending",
  CREATING: "creating",
  REVIEW: "review",
  PENDING_APPROVAL: "pending_approval",
  APPROVED: "approved",
  PAID: "paid",
  FAILED: "failed",
  REJECTED: "rejected",
  CANCELLED: "cancelled",
  EXPIRED: "expired",
  REFUNDED: "refunded",
});

export const PENDING_WITHDRAWAL_STATUSES = [
  WITHDRAWAL_STATUS.PENDING,
  WITHDRAWAL_STATUS.CREATING,
  WITHDRAWAL_STATUS.REVIEW,
  WITHDRAWAL_STATUS.PENDING_APPROVAL,
  WITHDRAWAL_STATUS.APPROVED,
];

export const APPROVED_WITHDRAWAL_STATUSES = [WITHDRAWAL_STATUS.PAID];

export const FLAGGED_WITHDRAWAL_STATUSES = [
  WITHDRAWAL_STATUS.FAILED,
  WITHDRAWAL_STATUS.REJECTED,
  WITHDRAWAL_STATUS.CANCELLED,
  WITHDRAWAL_STATUS.EXPIRED,
  WITHDRAWAL_STATUS.REFUNDED,
];
