import Decimal from "decimal.js";
import FarmerModule from "../../lib/farmer/FarmerModule.js";
import { promptWalletVersion } from "../../lib/farmer/prompts.js";
import { sendTonConnectTransaction } from "../../lib/ton/tonConnect.js";
import {
  SEAL_CHECK_ATTEMPTS,
  SEAL_CHECK_FIRST_SECONDS,
  SEAL_CHECK_SECONDS,
  SEAL_GAS_TON,
  SEAL_PRICE_TOLERANCE_TON,
  SEAL_SENT_AT_KEY,
  SEAL_SENT_WINDOW_MINUTES,
  SEAL_STATUS,
  TON_MAINNET,
} from "./constants.js";

/** The Frost Seal: the soulbound NFT the linked wallet pays for once, which opens mining */
export default class FrostivalSeal extends FarmerModule {
  /** What stands between the account and an active seal */
  describe(seal = this.ctx.state.seal()) {
    if (seal["active"]) return `Active (#${seal["serial"]})`;
    if (seal["wrongWallet"]) return "In another wallet";

    return (
      {
        [SEAL_STATUS.NONE]: "Not minted",
        [SEAL_STATUS.AWAITING]: "Ordered, mint not seen yet",
        [SEAL_STATUS.DESTROYED]: "Left the wallet",
        [SEAL_STATUS.REVOKED]: "Revoked",
      }[seal["status"]] || `Status ${seal["status"]}`
    );
  }

  /** Log the seal and its price */
  async logStatus() {
    await this.ctx.state.load();

    const seal = this.ctx.state.seal();

    this.logger.newline();
    this.logger.keyValue("Frost Seal", this.describe(seal), {
      valueStyle: seal["active"]
        ? this.logger.c.greenBright
        : this.logger.c.yellowBright,
    });
    this.logger.keyValue("Price", `${seal["priceTon"]} TON`);
    this.logger.keyValue(
      "Wallet",
      this.ctx.wallet.getConnectedWalletAddress() || "Not connected",
    );

    return seal;
  }

  /** Whether a payment was sent recently enough that the drop may still be looking for it */
  async wasRecentlySent() {
    const sentAt = Number(await this.storage?.get(SEAL_SENT_AT_KEY)) || 0;

    return Date.now() - sentAt < SEAL_SENT_WINDOW_MINUTES * 60 * 1000;
  }

  /** Have the drop look for the mint until the seal is active, returning whether it is */
  async poll() {
    for (let attempt = 0; attempt < SEAL_CHECK_ATTEMPTS; attempt++) {
      if (this.signal.aborted) break;

      await this.utils.delayForSeconds(
        attempt === 0 ? SEAL_CHECK_FIRST_SECONDS : SEAL_CHECK_SECONDS,
        { signal: this.signal },
      );

      this.ctx.state.applySeal(
        await this.ctx.api.checkSeal().catch(() => null),
      );

      if (this.ctx.state.isSealActive()) break;
    }

    return this.ctx.state.isSealActive();
  }

  /** Refuse an order that is stale, for another wallet or network, or above the listed price */
  checkOrder(transaction, priceTon) {
    const connected = this.ctx.wallet.getConnectedWalletAddress();
    const { from, network, validUntil, messages = [] } = transaction || {};
    const total = messages
      .reduce((sum, message) => sum.plus(message["amount"]), new Decimal(0))
      .div(1e9);

    if (!(Number(validUntil) * 1000 > Date.now())) {
      throw new Error("The seal order expired before it could be paid");
    }

    if (network && String(network) !== TON_MAINNET) {
      throw new Error("The seal order is for another network");
    }

    if (from && !this.utils.isSameTonAddress(from, connected)) {
      throw new Error("The seal order is for another wallet");
    }

    if (
      total.greaterThan(new Decimal(priceTon).plus(SEAL_PRICE_TOLERANCE_TON))
    ) {
      throw new Error(`The seal order asks ${total} TON, not ${priceTon} TON`);
    }
  }

  /** Order the seal and pay for it from the linked wallet */
  async sendPayment(signer) {
    const order = await this.ctx.api.orderSeal();
    const transaction = order["tx"];

    this.checkOrder(transaction, this.ctx.state.seal()["priceTon"]);

    /* Recorded once sent and before confirming, so a lost confirmation is never paid twice */
    const paid = await sendTonConnectTransaction(signer, transaction, {
      gasTon: SEAL_GAS_TON,
      followBounce: true,
      signal: this.signal,
      onSent: () => this.storage?.set(SEAL_SENT_AT_KEY, Date.now()),
    });

    this.logger.info(`Sent ${paid} TON for the seal, waiting for the mint...`);
  }

  /** Pay for the seal, only polling a payment already sent */
  async pay(signer) {
    await this.ctx.state.load();

    const seal = this.ctx.state.seal();

    if (seal["active"]) {
      return { status: true, skipped: true, message: "The seal is active" };
    }

    if (await this.wasRecentlySent()) {
      this.logger.info("The seal is already paid, checking it...");
    } else if (seal["open"]) {
      await this.sendPayment(signer);
    } else {
      throw new Error("The Frost Seal is not open yet");
    }

    const status = await this.poll();
    const message = this.describe();

    if (status) {
      this.logger.success(`Frost Seal ${message}.`);
    } else {
      this.logger.warn(`Frost Seal: ${message}, check it later.`);
    }

    return { status, skipped: false, message };
  }

  /** Pay for the seal, prompting for the linked wallet's phrase and confirming the price */
  async mintInteractive() {
    const seal = await this.logStatus();

    if (seal["active"]) return;

    if (!this.ctx.wallet.getConnectedWalletAddress()) {
      this.logger.warn("Connect a wallet first.");
      return;
    }

    /* Wallet */
    const phrase = ((await this.core.prompt("Enter the wallet phrase:")) || "")
      .trim()
      .split(/\s+/)
      .join(" ");

    if (!phrase) {
      this.logger.warn("No phrase provided.");
      return;
    }

    const version = await promptWalletVersion(this.core);

    if (!version) {
      this.logger.warn("No wallet version selected.");
      return;
    }

    const signer = await this.ctx.wallet.createSigner({ phrase, version });

    if (!signer) {
      this.logger.warn("The phrase does not match the linked wallet.");
      return;
    }

    /* Price */
    const confirm = await this.core.prompt({
      type: "select",
      text: `Pay ${seal["priceTon"]} TON for the Frost Seal?`,
      options: [
        { value: "no", label: "Cancel" },
        { value: "yes", label: "Mint" },
      ],
    });

    if (confirm !== "yes") return;

    try {
      await this.pay(signer);
    } catch (error) {
      this.logger.error("Failed to mint the seal:", error.message);
    }
  }
}
