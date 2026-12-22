import FarmerModule from "../../lib/farmer/FarmerModule.js";
import { PAYOUT_ADDRESS_KEY } from "./constants.js";

/** The payout address, which the farmer keeps since the drop only takes one per withdrawal */
export default class BlockMunchersWallet extends FarmerModule {
  /** The stored payout address */
  #address = null;

  /** Read the stored address */
  async load() {
    this.#address = (await this.storage?.get(PAYOUT_ADDRESS_KEY)) || null;
  }

  /** The payout address in its friendly, non-bounceable form */
  getConnectedWalletAddress() {
    return this.#address;
  }

  /** Keep an address for withdrawals */
  async connectWalletAddress(address) {
    if (!this.utils.toRawAddress(address)) {
      this.logger.error("Not a valid TON address:", address);
      return { status: false, message: "Not a valid TON address" };
    }

    await this.remember(this.utils.toFriendlyAddress(address));
    this.logger.success(`Wallet connected: ${this.#address}`);

    return { status: true, message: "Wallet connected" };
  }

  /** Store an address, or forget it when `address` is null */
  async remember(address) {
    this.#address = address;

    await this.storage?.set(PAYOUT_ADDRESS_KEY, address);
  }

  /** Keep a wallet, prompting for its address */
  async connectWalletInteractive() {
    const input = await this.core.prompt("Enter your TON wallet address:");
    const address = (input || "").trim();

    if (!address) {
      this.logger.warn("No address provided.");
      return;
    }

    await this.connectWalletAddress(address);
  }

  /** Forget the wallet withdrawals go to */
  async disconnectWalletInteractive() {
    await this.remember(null);
    await this.ctx.walletVersion.remember(undefined);

    this.logger.success("Wallet disconnected.");
  }
}
