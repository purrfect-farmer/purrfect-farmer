import AutoModule from "../../lib/farmer/AutoModule.js";

/** The account as the Auto system drives it */
export default class BlockMunchersAuto extends AutoModule {
  /** Re-read the account and collect its coins so the summary reflects current balances */
  async refreshState() {
    await this.ctx.state.load();

    if (!this.ctx.state.isPlayable()) return;

    await this.ctx.mining.collect();
  }

  /** Normalized account snapshot, with the storage filling up as the mining clock */
  summary() {
    const { state, mining, wallet, withdrawal, walletVersion } = this.ctx;
    const address = wallet.getConnectedWalletAddress();

    return {
      level: 0,
      holding: null,
      balance: state.withdrawableCoins(),
      minWithdrawal: withdrawal.getMinimumWithdrawal(),
      verified: true,
      mining: state.data ? this.miningClock(mining.clock()) : undefined,
      wallet: address ? { address, version: walletVersion.current } : null,
      banned: false,
      banReason: null,
    };
  }

  /** The mining clock on local time, in seconds */
  miningClock({ startedAt, fullAt }) {
    const { state } = this.ctx;

    return {
      startedAt: Math.floor((startedAt - state.clockOffset) / 1000),
      freezesAt: Math.floor((fullAt - state.clockOffset) / 1000),
      frozen: state.now() >= fullAt,
    };
  }
}
