import BaseFarmer from "../../lib/BaseFarmer.js";
import { createContext } from "./context.js";
import auto from "../../autos/blockmunchers-auto.js";

export default class BlockMunchersFarmer extends BaseFarmer {
  static id = "blockmunchers";
  static title = "Block Munchers";
  static emoji = "🧱";
  static host = "blockmunchers.xyz";
  static domains = ["blockmunchers.xyz"];
  static telegramLink =
    "https://t.me/BlockMunchersApp/app?startapp=i_a6ff1ab8f9016905332f3789";
  static path = "/";
  static interval = "20 */4 * * *";
  static apiDelay = 500;
  static published = false;

  /** Coins are paid out as native TON, so the Auto has no jetton */
  static auto = auto;

  /** The modules the farmer works through */
  ctx = createContext(this.core);

  /* --------------------------------------------------------------------- */
  /* Process                                                               */
  /* --------------------------------------------------------------------- */

  /** Process Farmer */
  async process() {
    const { state, account, mining, tasks, combo, miners } = this.ctx;

    await state.load();

    if (state.isPlayable()) {
      await this.connectAccountAutoWallet();
    }

    const reason = state.unplayableReason();

    if (reason) {
      this.logger.warn(reason);
      await this.storeAutoSnapshot();
      return;
    }

    account.logInfo();

    /* Playing readies tasks and quests, so they come after it */
    await this.executeTask("Collect", () => mining.collect());
    await this.executeTask("Combo", () => combo.play());
    await this.executeTask("Miners", () => miners.buyMiners());
    await this.executeTask("Tasks", () => tasks.completeTasks());
    await this.executeTask("Quests", () => tasks.claimQuests());
    await this.executeTask("Withdraw", () => this.withdraw());

    await this.storeAutoSnapshot();
  }

  /* --------------------------------------------------------------------- */
  /* Host hooks                                                            */
  /* --------------------------------------------------------------------- */

  /** Load data, including the address withdrawals go to */
  async load() {
    await super.load();
    await this.ctx.wallet.load();
  }

  /** Get Referral Link */
  getReferralLink() {
    return this.ctx.session.getReferralLink();
  }

  /** Get Referrals Count */
  getReferralsCount() {
    return this.ctx.session.getReferralsCount();
  }

  createTools() {
    return this.ctx.tools.create();
  }
}
