import FarmerModule from "../../lib/farmer/FarmerModule.js";
import createAutoWalletTools from "../../lib/farmer/autoWalletTools.js";
import { promptWalletVersion } from "../../lib/farmer/prompts.js";
import { keyPairFromPhraseOrSecretKey } from "../../lib/ton/wallet.js";

/** The interactive tools the farmer offers */
export default class FrostivalTools extends FarmerModule {
  create() {
    const { wallet, seal, mining, game, tasks, withdrawal, flow } = this.ctx;

    return [
      {
        name: "Wallet",
        list: [
          ...createAutoWalletTools({
            connect: () => this.connectWalletInteractive(),
            prompts: this.ctx.connectPrompts,
          }),
          this.tool("refresh-holding", "search", "Refresh Holding", () =>
            wallet.refreshHolding(),
          ),
        ],
      },
      {
        name: "Frost Seal",
        list: [
          this.tool("seal-status", "search", "Seal Status", () =>
            seal.logStatus(),
          ),
          this.tool("mint-seal", "key", "Mint Seal", () =>
            seal.mintInteractive(),
          ),
        ],
      },
      {
        name: "Rewards",
        list: [
          this.tool("run-factory", "check", "Run Factory", () => mining.run()),
          this.tool("play-free", "check", "Play Free Energy", () =>
            game.play(),
          ),
          this.tool("complete-tasks", "check", "Complete Tasks", () =>
            tasks.completeTasks(),
          ),
        ],
      },
      {
        name: "Withdrawal",
        list: [
          this.tool("withdrawal-status", "history", "Withdrawal Status", () =>
            withdrawal.logStatus(),
          ),
          this.tool("withdraw", "withdraw", "Withdraw", () =>
            flow.withdrawInteractive(),
          ),
        ],
      },
    ];
  }

  /** A tool that runs once the account is known to be playable */
  tool(id, icon, title, action) {
    return {
      id,
      icon,
      title,
      action: () => this.whenPlayable(action),
      dispatch: false,
    };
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

  /** Link a wallet from its phrase or secret key, which signs the TON proof */
  async connectWalletInteractive() {
    this.logger.warn("Frostival links one wallet per account, for good.");

    /* Wallet */
    const input = await this.core.prompt(
      "Enter your TON Wallet Phrase / Secret Key (hex):",
    );
    const value = (input || "").trim();

    if (!value) {
      this.logger.warn("Nothing provided.");
      return;
    }

    const version = await promptWalletVersion(this.core);

    if (!version) {
      this.logger.warn("No wallet version selected.");
      return;
    }

    /* Link */
    await this.whenPlayable(async () => {
      const keyPair = await keyPairFromPhraseOrSecretKey(value);
      const { status } = await this.ctx.wallet.connectSignedWallet(
        keyPair,
        version,
      );

      if (status) {
        await this.ctx.walletVersion.remember(version);
      }
    });
  }
}
