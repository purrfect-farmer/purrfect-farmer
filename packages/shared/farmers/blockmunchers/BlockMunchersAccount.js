import FarmerModule from "../../lib/farmer/FarmerModule.js";
import { logCurrentUser } from "../../lib/farmer/format.js";
import { COIN_CURRENCY, COINS_PER_USD } from "./constants.js";

/** What the account looks like, as logged before a pass */
export default class BlockMunchersAccount extends FarmerModule {
  /** Log what the account looks like before the pass starts */
  logInfo() {
    const { state, wallet } = this.ctx;
    const address = wallet.getConnectedWalletAddress();
    const dollars = (state.coins() / COINS_PER_USD).toFixed(4);
    const miners = Object.values(state.miners()).reduce(
      (total, count) => total + count,
      0,
    );

    /* Balances */
    this.logger.newline();
    logCurrentUser(this.logger, this.core.telegramUser());
    this.logger.keyValue(
      "Balance",
      `${state.coins()} ${COIN_CURRENCY} ($${dollars})`,
      { valueStyle: this.logger.c.greenBright },
    );
    this.logger.keyValue(
      "Withdrawable",
      `${state.withdrawableCoins()} ${COIN_CURRENCY}`,
    );
    this.logger.keyValue("Crystals", state.number("gems"));

    /* Farm */
    this.logger.keyValue("Miners", miners);
    this.logger.keyValue("Speed", `${state.number("speed").toFixed(2)} H/s`);

    /* Wallet */
    this.logger.newline();
    this.logger.keyValue("Wallet", address || "Not connected", {
      valueStyle: address
        ? this.logger.c.greenBright
        : this.logger.c.yellowBright,
    });
  }
}
