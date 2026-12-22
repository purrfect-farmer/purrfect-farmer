import Decimal from "decimal.js";
import FarmerModule from "../../lib/farmer/FarmerModule.js";
import { ERROR_CODE, FSTVL_DECIMALS } from "./constants.js";

/** The account as the drop last returned it */
export default class FrostivalState extends FarmerModule {
  /** The account, its balances and its pass */
  data = null;

  /** The Frost Seal, with its price */
  sealData = null;

  /** Whether the drop is down for maintenance */
  maintenance = false;

  /** Re-read the account and its seal, reading a maintenance refusal as that state */
  async load() {
    try {
      this.data = await this.ctx.api.fetchMe();
      this.sealData = await this.ctx.api.fetchSeal();
      this.maintenance = false;
    } catch (error) {
      if (error.code !== ERROR_CODE.MAINTENANCE) throw error;

      this.data = null;
      this.maintenance = true;
    }

    return this.data;
  }

  /** Read the account once, for entry points that run without a full pass */
  async ensureLoaded() {
    if (!this.data && !this.maintenance) {
      await this.load();
    }

    return this.data;
  }

  /** Keep the balances an action replied with */
  applyBalances(balances) {
    if (balances && this.data?.["user"]) {
      this.data["user"]["bal"] = { ...this.balances(), ...balances };
    }
  }

  /** Keep the mining state an action replied with */
  applyMining(mining) {
    if (mining && this.data) this.data["mining"] = mining;
  }

  /** Keep the seal an action replied with */
  applySeal(seal) {
    if (seal) this.sealData = seal;
  }

  /** Whether the account can be played right now */
  isPlayable() {
    return Boolean(this.data?.["user"]) && !this.maintenance;
  }

  /** Why the account cannot be played, or null when it can */
  unplayableReason() {
    if (this.maintenance) return "Frostival is under maintenance.";
    if (!this.data?.["user"]) return "The account could not be read.";

    return null;
  }

  /** The account itself */
  user() {
    return this.data?.["user"] || {};
  }

  /** Every in-app balance */
  balances() {
    return this.user()["bal"] || {};
  }

  /** One in-app balance */
  amount(field) {
    return Number(this.balances()[field]) || 0;
  }

  /** The mined FSTVL, which withdrawals draw from */
  balance() {
    return new Decimal(this.amount("frstMicro")).div(10 ** FSTVL_DECIMALS);
  }

  /** The Frost Seal */
  seal() {
    return this.sealData || {};
  }

  /** Whether the Frost Seal is active */
  isSealActive() {
    return Boolean(this.seal()["active"]);
  }

  /** The factory's mining state */
  mining() {
    return this.data?.["mining"] || {};
  }

  /** The FSTVL the linked wallet holds, as the drop last sampled it */
  holding() {
    return new Decimal(this.mining()["holding"]?.["onchain"] || 0);
  }
}
