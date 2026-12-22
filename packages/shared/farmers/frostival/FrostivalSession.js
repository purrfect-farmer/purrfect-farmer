import FarmerModule from "../../lib/farmer/FarmerModule.js";
import { MINI_APP_LINK } from "./constants.js";

/** The referral link and count */
export default class FrostivalSession extends FarmerModule {
  /** Get Referral Link */
  async getReferralLink() {
    const invite = await this.ctx.api.fetchInvite();

    return invite["link"] || MINI_APP_LINK;
  }

  /** Get Referrals Count */
  async getReferralsCount() {
    const invite = await this.ctx.api.fetchInvite();

    return Number(invite["invited"]) || 0;
  }
}
