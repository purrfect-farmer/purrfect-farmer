import FarmerModule from "../../lib/farmer/FarmerModule.js";
import { SECTION } from "./constants.js";

/** The referral link and count */
export default class BlockMunchersSession extends FarmerModule {
  /** The friends page, or an empty object when the account cannot play */
  async fetchFriends() {
    await this.ctx.state.ensureLoaded();

    if (!this.ctx.state.isPlayable()) return {};

    const view = await this.ctx.api.fetchSection(SECTION.FRIENDS);

    return view["friends"] || {};
  }

  /** Get Referral Link */
  async getReferralLink() {
    const friends = await this.fetchFriends();

    return friends["url"] || this.core.drop.telegramLink;
  }

  /** Get Referrals Count */
  async getReferralsCount() {
    const friends = await this.fetchFriends();

    return Number(friends["total"]) || 0;
  }
}
