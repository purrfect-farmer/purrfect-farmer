import BaseFarmer from "../../lib/BaseFarmer.js";
import { createContext } from "./context.js";
import auto from "../../autos/frostival-auto.js";

export default class FrostivalFarmer extends BaseFarmer {
  static id = "frostival";
  static title = "Frostival";
  static emoji = "❄️";
  static host = "frostival.fun";
  static domains = ["frostival.fun", "server.frostival.online"];
  static telegramLink =
    "https://t.me/FrostivalBot/snow?startapp=ref_D6DF4C2E35";
  static path = "/";
  static interval = "10 */3 * * *";
  static apiDelay = 500;
  static published = false;

  /** FSTVL is withdrawn on-chain; mining opens once the linked wallet pays for the Frost Seal, which Verify does */
  static auto = auto;

  /** The modules the farmer works through */
  ctx = createContext(this.core);

  /* --------------------------------------------------------------------- */
  /* Process                                                               */
  /* --------------------------------------------------------------------- */

  /** Process Farmer */
  async process() {
    const { state, account, daily, tasks, game, rewards, mining } = this.ctx;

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

    await this.executeTask("Daily", () => daily.claimDaily());
    await this.executeTask("Inbox", () => daily.claimInbox());
    await this.executeTask("Tasks", () => tasks.completeTasks());
    await this.executeTask("Friends", () => tasks.claimFriends());
    await this.executeTask("Play", () => game.play());
    await this.executeTask("Chores", () => daily.claimChores());
    await this.executeTask("Events", () => rewards.claimEvents());
    await this.executeTask("Pass", () => rewards.claimPass());
    await this.executeTask("Mining", () => mining.run());
    await this.executeTask("Withdraw", () => this.withdraw());

    await this.storeAutoSnapshot();
  }

  /* --------------------------------------------------------------------- */
  /* Host hooks                                                            */
  /* --------------------------------------------------------------------- */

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
