import FarmerModule from "../../lib/farmer/FarmerModule.js";
import createAutoWalletTools from "../../lib/farmer/autoWalletTools.js";
import { formatReward } from "./format.js";

/** The interactive tools the farmer offers */
export default class BlockMunchersTools extends FarmerModule {
  create() {
    return [
      {
        name: "Wallet",
        list: createAutoWalletTools({
          connect: () => this.ctx.wallet.connectWalletInteractive(),
          disconnect: () => this.ctx.wallet.disconnectWalletInteractive(),
          prompts: this.ctx.connectPrompts,
        }),
      },
      {
        name: "Rewards",
        list: [
          {
            id: "collect-coins",
            icon: "check",
            title: "Collect Coins",
            action: () => this.whenPlayable(() => this.ctx.mining.collect()),
            dispatch: false,
          },
          {
            id: "complete-tasks",
            icon: "check",
            title: "Complete Tasks",
            action: () =>
              this.whenPlayable(() => this.ctx.tasks.completeTasks()),
            dispatch: false,
          },
          {
            id: "redeem-promo",
            icon: "check",
            title: "Redeem Promo Code",
            action: () => this.whenPlayable(() => this.redeemPromo()),
            dispatch: false,
          },
        ],
      },
      {
        name: "Withdrawal",
        list: [
          {
            id: "withdrawal-status",
            icon: "history",
            title: "Withdrawal Status",
            action: () =>
              this.whenPlayable(() => this.ctx.withdrawal.logStatus()),
            dispatch: false,
          },
          {
            id: "withdraw",
            icon: "withdraw",
            title: "Withdraw",
            action: () =>
              this.whenPlayable(() => this.ctx.flow.withdrawInteractive()),
            dispatch: false,
          },
        ],
      },
    ];
  }

  /** Run a tool once the account is known to be playable, explaining why not otherwise */
  async whenPlayable(action) {
    await this.ctx.state.ensureLoaded();

    const reason = this.ctx.state.unplayableReason();

    if (reason) {
      this.logger.warn(reason);
      return;
    }

    return action();
  }

  /** Redeem a promo code, prompting for it */
  async redeemPromo() {
    const input = await this.core.prompt("Enter the promo code:");
    const code = (input || "").trim();

    if (!code) {
      this.logger.warn("No code provided.");
      return;
    }

    const { result } = await this.ctx.api.redeemPromo(code);

    if (result["reward"]) {
      this.logger.success(`Redeemed for ${formatReward(result["reward"])}.`);
    } else {
      this.logger.warn("Code refused:", result["issue"] || "unknown reason");
    }
  }
}
