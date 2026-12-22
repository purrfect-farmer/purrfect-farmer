import AutoModule from "../../lib/farmer/AutoModule.js";

/** The account as the Auto system drives it */
export default class FrostivalAuto extends AutoModule {
  /** Re-read the account, then claim and restart the factory so the summary reflects current balances */
  async refreshState() {
    await this.ctx.state.load();

    if (!this.ctx.state.isPlayable()) return;

    await this.ctx.mining.run();
  }

  /** Mint the Frost Seal from the wallet's phrase, linking the wallet first when the account has none */
  async verifyWallet({ phrase, version, apiKey }) {
    try {
      await this.ctx.state.ensureLoaded();

      /* Wallet */
      if (!this.ctx.wallet.getConnectedWalletAddress()) {
        const connected = await this.connectWallet({ phrase, version });

        if (!connected.status) return connected;
      }

      const signer = await this.ctx.wallet.createSigner({
        phrase,
        version,
        apiKey,
      });

      if (!signer) {
        return {
          status: false,
          message: "The phrase does not match the linked wallet",
        };
      }

      /* Seal */
      const { status, skipped, message } = await this.ctx.seal.pay(signer);

      return { status, skipped, message, summary: this.summary() };
    } catch (error) {
      return { status: false, message: error.message || "Unknown error" };
    }
  }

  /** Normalized account snapshot, with the factory's shift as the mining clock */
  summary() {
    const { state } = this.ctx;
    const { holding, window: shift } = state.mining();
    const address = this.ctx.wallet.getConnectedWalletAddress();
    const toSeconds = (time) => Math.floor((Number(time) || Date.now()) / 1000);

    return {
      level: Number(holding?.["level"]) || 0,
      holding: address ? state.holding().toNumber() : null,
      balance: state.balance().toNumber(),
      minWithdrawal: this.ctx.withdrawal.getMinimumWithdrawal(),
      verified: state.isSealActive(),
      mining: {
        startedAt: toSeconds(shift?.["startedAt"]),
        freezesAt: toSeconds(shift?.["stopsAt"] || shift?.["endsAt"]),
        frozen: !shift?.["running"],
      },
      wallet: address
        ? { address, version: this.ctx.walletVersion.current }
        : null,
      banned: false,
      banReason: null,
    };
  }
}
