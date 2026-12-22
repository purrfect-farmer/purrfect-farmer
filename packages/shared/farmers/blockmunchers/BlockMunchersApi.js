import FarmerModule from "../../lib/farmer/FarmerModule.js";
import {
  ACTION,
  API_URL,
  ERROR_CODE,
  SECTION,
  UNAUTHORIZED_STATUS,
} from "./constants.js";

/** The drop's API: its transport and one method per action */
export default class BlockMunchersApi extends FarmerModule {
  /** The session key the drop's calls carry */
  #key = "";

  /** The sign-in in flight, shared by every call waiting on it */
  #signingIn = null;

  /* --------------------------------------------------------------------- */
  /* Transport                                                             */
  /* --------------------------------------------------------------------- */

  /** Post to the drop's API once, returning its body and throwing a refusal with its code */
  async post(path, data, key) {
    let response;

    /* A call without any answer is a network failure */
    try {
      response = await this.api.request({
        method: "post",
        url: `${API_URL}${path}`,
        data,
        headers: key ? { Authorization: `Bearer ${key}` } : undefined,
        signal: this.signal,
        validateStatus: () => true,
      });
    } catch (cause) {
      if (this.signal?.aborted) throw cause;

      throw Object.assign(new Error(cause.message, { cause }), {
        code: ERROR_CODE.NETWORK,
      });
    }

    const payload = response.data;
    const ok = response.status >= 200 && response.status < 300;

    /* A refusal keeps its code and status */
    if (!ok || !payload || typeof payload !== "object" || payload["error"]) {
      const code = payload?.["error"] || ERROR_CODE.SERVER;

      throw Object.assign(new Error(`${code} (${response.status})`), {
        code,
        status: response.status,
      });
    }

    return payload;
  }

  /** Trade `initData` for a session key, registering the account on first open */
  signIn() {
    return (this.#signingIn ??= this.post("/login", {
      initData: this.core.initData(),
      previous: this.#key,
    })
      .then((result) => {
        this.#key = result["key"];
      })
      .finally(() => {
        this.#signingIn = null;
      }));
  }

  /** Run one action, repeating it once under the same id after an ended session or a lost answer */
  async act(action, payload = {}, id = this.createId()) {
    const body = { action, payload, id, omitMarket: true };

    if (!this.#key) await this.signIn();

    let reply;

    try {
      reply = await this.post("/action", body, this.#key);
    } catch (error) {
      const expired = error.status === UNAUTHORIZED_STATUS;

      if (!expired && error.code !== ERROR_CODE.NETWORK) throw error;
      if (expired) await this.signIn();

      reply = await this.post("/action", body, this.#key);
    }

    /* Most replies carry the account's new state */
    this.ctx.state.apply(reply["state"]);

    return reply["result"] ?? {};
  }

  /** An action's id, which makes the drop replay its first answer on a repeat */
  createId() {
    return crypto.randomUUID().replaceAll("-", "");
  }

  /** Run an events action, returning its outcome and the page's section */
  async actOnEvents(action, section, payload = {}) {
    const reply = await this.act(action, { ...payload, section });

    return { result: reply["result"] || {}, view: reply["view"] || {} };
  }

  /* --------------------------------------------------------------------- */
  /* Account and mining                                                    */
  /* --------------------------------------------------------------------- */

  /** Whether the bot may message the account, which playing needs */
  fetchAccess() {
    return this.act(ACTION.ACCESS, { locale: true });
  }

  /** Re-read the account's state */
  fetchState() {
    return this.act(ACTION.STATE, { light: true });
  }

  /** Collect the mined coins */
  collect() {
    return this.act(ACTION.COLLECT);
  }

  /** Buy `count` miners at the `unit` price shown for them */
  buyMiner(code, count, unit) {
    return this.act(ACTION.BUY, { code, n: count, unit });
  }

  /* --------------------------------------------------------------------- */
  /* Events                                                                */
  /* --------------------------------------------------------------------- */

  /** One section of the events page */
  fetchSection(section) {
    return this.actOnEvents(ACTION.EVENTS, section).then(({ view }) => view);
  }

  /** Claim a task */
  claimTask({ id, period }) {
    return this.actOnEvents(ACTION.CLAIM_TASK, SECTION.TASKS, { id, period });
  }

  /** Claim a season quest */
  claimQuest({ id, period }) {
    return this.actOnEvents(ACTION.CLAIM_QUEST, SECTION.QUESTS, { id, period });
  }

  /** Mark a link task as opened, which starts its timer */
  openLink({ id, period, telegramLaunch }) {
    return this.actOnEvents(ACTION.OPEN_LINK, SECTION.TASKS, {
      id,
      period,
      ...(telegramLaunch ? { telegramTicket: telegramLaunch["ticket"] } : {}),
    });
  }

  /** Play the day's combo */
  playCombo(cards, day) {
    return this.actOnEvents(ACTION.COMBO, SECTION.COMBO, { cards, day });
  }

  /** Redeem a promo code */
  redeemPromo(code) {
    return this.actOnEvents(ACTION.PROMO, SECTION.PROMO, { code });
  }

  /* --------------------------------------------------------------------- */
  /* Withdrawals                                                           */
  /* --------------------------------------------------------------------- */

  /** The payout methods with their limits and fees */
  fetchWithdrawalMethods() {
    return this.act(ACTION.WALLET_METHODS).then(
      (result) => result["withdrawals"] || [],
    );
  }

  /** The account's deposits and withdrawals */
  fetchHistory() {
    return this.act(ACTION.WALLET_HISTORY).then((result) =>
      Array.isArray(result) ? result : [],
    );
  }

  /** Price a withdrawal, which holds for a short while */
  quoteWithdrawal({ method, coins, address }) {
    return this.act(ACTION.WALLET_QUOTE, { method, coins, address });
  }

  /** Confirm a quoted withdrawal */
  confirmWithdrawal(quoteId) {
    const key = this.createId();

    return this.act(ACTION.WALLET_WITHDRAW, { quoteId, key }, key);
  }
}
