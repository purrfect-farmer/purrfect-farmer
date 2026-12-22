import FarmerModule from "../../lib/farmer/FarmerModule.js";
import { formatAmount, logCurrentUser } from "../../lib/farmer/format.js";
import {
  FSTVL_DECIMALS,
  FSTVL_TOKEN,
  MINIMUM_WITHDRAWAL,
  WITHDRAWAL_BLOCKER,
} from "./constants.js";

/** Withdrawal rules, payouts and the pending queue */
export default class FrostivalWithdrawal extends FarmerModule {
  /** The withdrawal rules as last read */
  info = null;

  /** Read the withdrawal rules */
  async loadInfo() {
    return (this.info = await this.ctx.api.fetchWithdrawalInfo());
  }

  /** The drop publishes its minimum with its rules */
  getMinimumWithdrawal() {
    return Number(this.info?.["min"]) || MINIMUM_WITHDRAWAL;
  }

  /** The account's FSTVL withdrawals, leaving out GRAM prizes */
  async getWithdrawals() {
    const payouts = await this.ctx.api.fetchPayouts();

    return payouts
      .filter((payout) => (payout["asset"] || FSTVL_TOKEN) === FSTVL_TOKEN)
      .map((payout) => ({
        ...payout,
        status: payout["state"] || payout["status"],
      }));
  }

  /** Why the account cannot withdraw now, or null when it can */
  getRefusal(pending) {
    const { blockers = [], nextAt } = this.info;

    if (!this.ctx.wallet.getConnectedWalletAddress()) {
      return "No wallet connected!";
    }

    if (pending.length || this.info["open"]) {
      return "A withdrawal is already pending!";
    }

    /* A cooldown that has run out no longer blocks */
    const blocker = blockers.find(
      (item) => item !== WITHDRAWAL_BLOCKER.COOLDOWN || nextAt > Date.now(),
    );

    if (!blocker) return null;

    return (
      {
        [WITHDRAWAL_BLOCKER.CLOSED]: "Withdrawals are closed!",
        [WITHDRAWAL_BLOCKER.NO_PASS]: "Withdrawals need the Frost Seal!",
        [WITHDRAWAL_BLOCKER.COOLDOWN]: `Next withdrawal opens ${new Date(nextAt).toLocaleString()}!`,
      }[blocker] || `Withdrawals are blocked: ${blocker}`
    );
  }

  /** Request a withdrawal, reading the payouts back when the answer was lost */
  async request(amount, known) {
    try {
      return await this.ctx.api.requestWithdrawal(amount);
    } catch (error) {
      const refused = error.status >= 400 && error.status < 500;

      if (refused) throw error;

      /* Never sent twice: a new payout means the first request went through */
      this.logger.warn("No sure answer, reading payouts:", error.message);
      await this.utils.delayForSeconds(5, { signal: this.signal });

      const payouts = await this.getWithdrawals();
      const payout = payouts.find((item) => !known.has(item["id"]));

      if (!payout) throw error;

      return { payout };
    }
  }

  /** Place withdrawal */
  async place({ max, difference }) {
    await this.ctx.state.load();

    if (!this.ctx.state.isPlayable()) {
      return this.ctx.flow.skip(this.ctx.state.unplayableReason());
    }

    /* Rules and queue */
    const [, withdrawals] = await Promise.all([
      this.loadInfo(),
      this.getWithdrawals(),
    ]);
    const refusal = this.getRefusal(
      this.ctx.withdrawals.pendingOf(withdrawals),
    );

    if (refusal) {
      return this.ctx.flow.skip(refusal, { log: "warn" });
    }

    /* Amount */
    const balance = this.ctx.state.balance();
    const minimum = this.getMinimumWithdrawal();
    const lowBalance = this.ctx.flow.skipLowBalance(balance, minimum);

    if (lowBalance) return lowBalance;

    const amount = this.ctx.flow
      .pickAmount({
        balance,
        minimum,
        max,
        difference,
        ceiling: Number(this.info["max"]) || 0,
        decimals: FSTVL_DECIMALS,
      })
      .toFixed();
    const destination = this.ctx.wallet.getConnectedWalletAddress();

    try {
      const known = new Set(withdrawals.map((item) => item["id"]));

      await this.request(amount, known);

      this.logger.success(
        `Requested ${amount} ${FSTVL_TOKEN}, minus a ${this.info["fee"]} ${FSTVL_TOKEN} fee.`,
      );
      this.logger.keyValue("Destination", destination);

      await this.ctx.flow.notify([
        ["Initial Balance", balance.toString()],
        ["Requested", amount],
        ["Fee", String(this.info["fee"])],
        ["Destination", `<code>${destination}</code>`],
      ]);

      return { status: true, skipped: false, amount };
    } catch (error) {
      this.logger.error("Failed to request withdrawal:", error.message);

      return { status: false, skipped: false, message: error.message, amount };
    }
  }

  /** Log the rules and the payouts the drop has not settled yet */
  async logStatus() {
    await this.ctx.state.ensureLoaded();
    await this.loadInfo();

    const pending = await this.ctx.withdrawals.pending();

    this.logger.newline();
    logCurrentUser(this.logger, this.core.telegramUser());
    this.logger.keyValue("Balance", formatAmount(this.ctx.state.balance()));
    this.logger.keyValue("Minimum", this.getMinimumWithdrawal());
    this.logger.keyValue("Fee", `${this.info["fee"]} ${FSTVL_TOKEN}`);
    this.logger.keyValue(
      "Wallet Age Needed",
      `${this.info["walletMinAgeDays"]} days`,
    );
    this.logger.keyValue("Pending Withdrawals", pending.length, {
      valueStyle: pending.length
        ? this.logger.c.yellowBright
        : this.logger.c.greenBright,
    });

    for (const item of pending) {
      this.logger.newline();
      this.logger.keyValue("Amount", `${item["amount"]} ${FSTVL_TOKEN}`);
      this.logger.keyValue("Status", item["status"]);
      this.logger.keyValue(
        "Requested",
        new Date(item["createdAt"]).toLocaleString(),
      );
    }

    return { status: true, pending };
  }
}
