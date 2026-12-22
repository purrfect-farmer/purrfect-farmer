import FarmerModule from "../../lib/farmer/FarmerModule.js";

/** The account as the drop last returned it */
export default class BlockMunchersState extends FarmerModule {
  /** The account's state */
  data = null;

  /** Whether the drop lets the account play, once checked */
  allowed = null;

  /** How far the server's clock is ahead of the local one, in milliseconds */
  clockOffset = 0;

  /** Check the account's access and re-read its state */
  async load() {
    this.allowed = await this.ctx.access.open();

    if (this.allowed) {
      await this.ctx.api.fetchState();
    }

    return this.data;
  }

  /** Keep the state a reply carried */
  apply(data) {
    if (!data?.["inv"]) return;

    this.data = data;
    this.clockOffset = data["now"] ? data["now"] - Date.now() : 0;
  }

  /** Read the account once, for entry points that run without a full pass */
  async ensureLoaded() {
    if (this.allowed === null) {
      await this.load();
    }

    return this.data;
  }

  /** Whether the account can be played right now */
  isPlayable() {
    return Boolean(this.allowed && this.data);
  }

  /** Why the account cannot be played, or null when it can */
  unplayableReason() {
    if (this.isPlayable()) return null;

    return this.allowed
      ? "The account could not be read."
      : "Block Munchers needs its bot started before the account can play.";
  }

  /** The server's clock */
  now() {
    return Date.now() + this.clockOffset;
  }

  /** A number of the state, or 0 when the drop sent none */
  number(name) {
    return Number(this.data?.[name]) || 0;
  }

  /** Every coin the account holds */
  coins() {
    return Math.max(0, this.number("coins"));
  }

  /** The coins that came from mining and referrals, held within the balance */
  earnedCoins() {
    return Math.min(this.coins(), Math.max(0, this.number("earned")));
  }

  /** The coins that can only be spent in the game */
  bonusCoins() {
    return this.coins() - this.earnedCoins();
  }

  /** The coins a withdrawal can draw from, none while a refund is under review */
  withdrawableCoins() {
    return this.data?.["packReview"] ? 0 : this.earnedCoins();
  }

  /** The miners the account holds, by code */
  miners() {
    return this.data?.["inv"] || {};
  }
}
