import FarmerModule from "../../lib/farmer/FarmerModule.js";
import { formatAmount, logCurrentUser } from "../../lib/farmer/format.js";
import { FSTVL_TOKEN } from "./constants.js";

/** What the account looks like, as logged before a pass */
export default class FrostivalAccount extends FarmerModule {
  /** Log what the account looks like before the pass starts */
  logInfo() {
    const { state, wallet, seal } = this.ctx;
    const mining = state.mining();
    const address = wallet.getConnectedWalletAddress();
    const status = (good) => ({
      valueStyle: good ? this.logger.c.greenBright : this.logger.c.yellowBright,
    });

    /* Balances */
    this.logger.newline();
    logCurrentUser(this.logger, this.core.telegramUser());
    this.logger.keyValue(
      "Balance",
      `${formatAmount(state.balance())} ${FSTVL_TOKEN}`,
    );
    this.logger.keyValue("Ice", state.amount("ice"));
    this.logger.keyValue("Frost", state.amount("frost"));

    /* Factory */
    this.logger.keyValue(
      "Daily Mining",
      `${formatAmount(mining["speed"]?.["daily"])} ${FSTVL_TOKEN}`,
    );
    this.logger.keyValue(
      "Factory",
      mining["window"]?.["running"] ? "Running" : "Stopped",
      status(mining["window"]?.["running"]),
    );
    this.logger.keyValue(
      "Frost Seal",
      seal.describe(),
      status(state.isSealActive()),
    );

    /* Wallet */
    this.logger.newline();
    this.logger.keyValue("Wallet", address || "Not connected", status(address));
    this.logger.keyValue(
      `On-chain ${FSTVL_TOKEN}`,
      formatAmount(state.holding()),
    );
  }
}
