import FarmerModule from "../../lib/farmer/FarmerModule.js";
import { logCurrentUser } from "../../lib/farmer/format.js";
import {
  COIN_CURRENCY,
  DEPOSIT_TYPE,
  ERROR_CODE,
  MINIMUM_WITHDRAWAL,
  REQUIRED_DEPOSIT_USD,
  TON_METHOD,
} from "./constants.js";

/** Coin withdrawals, paid as TON to the account's wallet */
export default class BlockMunchersWithdrawal extends FarmerModule {
  /** The TON payout method with its limits, or null when the drop has it off */
  method = null;

  /** Read the live TON payout method */
  async loadMethod() {
    const methods = await this.ctx.api.fetchWithdrawalMethods();

    this.method = methods.find((item) => item["method"] === TON_METHOD) || null;

    return this.method;
  }

  /** The fewest coins one withdrawal takes */
  getMinimumWithdrawal() {
    return Number(this.method?.["minCoins"]) || MINIMUM_WITHDRAWAL;
  }

  /** The account's withdrawals */
  async getWithdrawals() {
    const history = await this.ctx.api.fetchHistory();

    return history.filter((row) => row["type"] !== DEPOSIT_TYPE);
  }

  /** Why the account cannot withdraw now, or null when it can */
  getRefusal(pending) {
    if (!this.method) return "TON withdrawals are closed!";

    if (!this.ctx.wallet.getConnectedWalletAddress()) {
      return "No wallet connected!";
    }

    if (pending.length) return "A withdrawal is already pending!";

    return null;
  }

  /** Place withdrawal */
  async place({ max, difference }) {
    const { state, flow, wallet, withdrawals } = this.ctx;

    await state.ensureLoaded();

    /* An account that cannot play cannot withdraw */
    const reason = state.unplayableReason();

    if (reason) return flow.skip(reason, { log: "warn" });

    /* One withdrawal at a time, to the kept wallet */
    await this.loadMethod();

    const refusal = this.getRefusal(await withdrawals.pending());

    if (refusal) return flow.skip(refusal, { log: "warn" });

    /* The withdrawable part must reach the minimum */
    const balance = state.withdrawableCoins();
    const minimum = this.getMinimumWithdrawal();
    const lowBalance = flow.skipLowBalance(balance, minimum);

    if (lowBalance) return lowBalance;

    const amount = flow
      .pickAmount({
        balance,
        minimum,
        max,
        difference,
        ceiling: Number(this.method["maxCoins"]) || 0,
      })
      .toNumber();
    const destination = wallet.getConnectedWalletAddress();

    try {
      const quote = await this.request(amount, destination);
      const received = `${quote["amount"]} ${quote["asset"]}`;

      this.logger.success(`Requested ${amount} ${COIN_CURRENCY}.`);
      this.logger.keyValue("Receive", received);
      this.logger.keyValue("Destination", destination);

      await flow.notify([
        ["Initial Balance", `${balance} ${COIN_CURRENCY}`],
        ["Requested", `${amount} ${COIN_CURRENCY}`],
        ["Receive", received],
        ["Destination", `<code>${destination}</code>`],
      ]);

      return { status: true, skipped: false, amount: String(amount) };
    } catch (error) {
      /* The drop pays out only accounts that deposited before */
      if (error.code === ERROR_CODE.DEPOSIT_REQUIRED) {
        return flow.skip(
          `Withdrawals need $${REQUIRED_DEPOSIT_USD} in deposits first!`,
          { amount, log: "warn" },
        );
      }

      this.logger.error("Failed to request withdrawal:", error.message);

      return {
        status: false,
        skipped: false,
        message: error.message,
        amount: String(amount),
      };
    }
  }

  /** Quote a withdrawal and confirm it, returning the quote */
  async request(coins, address) {
    const quote = await this.ctx.api.quoteWithdrawal({
      method: TON_METHOD,
      coins,
      address,
    });

    /* A quote for another wallet or amount is never confirmed */
    const sameWallet =
      this.utils.toRawAddress(quote["address"]) ===
      this.utils.toRawAddress(address);

    if (!sameWallet || Number(quote["coins"]) !== coins) {
      throw new Error("The quote does not match the request");
    }

    await this.ctx.api.confirmWithdrawal(quote["quoteId"]);

    return quote;
  }

  /** Log the rules and the payouts the drop has not settled yet */
  async logStatus() {
    const { state, withdrawals } = this.ctx;

    await state.ensureLoaded();
    await this.loadMethod();

    const pending = await withdrawals.pending();

    /* Balance and rules */
    this.logger.newline();
    logCurrentUser(this.logger, this.core.telegramUser());
    this.logger.keyValue(
      "Withdrawable",
      `${state.withdrawableCoins()} ${COIN_CURRENCY}`,
    );
    this.logger.keyValue(
      "Minimum",
      `${this.getMinimumWithdrawal()} ${COIN_CURRENCY}`,
    );
    this.logger.keyValue("Required Deposits", `$${REQUIRED_DEPOSIT_USD}`);
    this.logger.keyValue("Pending Withdrawals", pending.length, {
      valueStyle: pending.length
        ? this.logger.c.yellowBright
        : this.logger.c.greenBright,
    });

    /* Each open withdrawal */
    for (const item of pending) {
      this.logger.newline();
      this.logger.keyValue("Amount", `${item["coins"]} ${COIN_CURRENCY}`);
      this.logger.keyValue("Status", item["status"]);
      this.logger.keyValue(
        "Requested",
        new Date(item["createdAt"]).toLocaleString(),
      );
    }

    return { status: true, pending };
  }
}
