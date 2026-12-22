import FarmerModule from "../../lib/farmer/FarmerModule.js";
import {
  BOOST_FACTOR,
  COIN_CURRENCY,
  HASH_PER_COIN,
  PACK_HOURS,
  STASH_MINUTES,
  STORAGE_BASE_MINUTES,
  STORAGE_LIMIT_MINUTES,
} from "./constants.js";

/** The miners' storage, which stops filling once full */
export default class BlockMunchersMining extends FarmerModule {
  /** How long the storage fills for, in milliseconds */
  capacity() {
    const { state } = this.ctx;
    const miners = state.miners();

    /* Stash mutants and paid packs widen the free storage */
    const stash = Object.entries(STASH_MINUTES).reduce(
      (total, [code, minutes]) =>
        total + minutes * (miners[`cheek~${code}`] || 0),
      0,
    );
    const packs = (state.data?.["storagePacks"] || []).reduce(
      (total, id) => total + (PACK_HOURS[id] || 0) * 60,
      0,
    );
    const minutes =
      STORAGE_BASE_MINUTES + stash + packs + state.number("storageExtra");

    return Math.min(STORAGE_LIMIT_MINUTES, minutes) * 60_000;
  }

  /** The mining clock on the server's time: when the storage began filling and when it is full */
  clock() {
    const { state } = this.ctx;
    const startedAt = state.number("last") - state.number("elapsed");

    return { startedAt, fullAt: startedAt + this.capacity() };
  }

  /** The coins waiting in the storage */
  pendingCoins() {
    const { state } = this.ctx;
    const last = state.number("last");
    const { fullAt } = this.clock();

    /* Mined time since the drop last settled, and the part of it a boost sped up */
    const mined = state.number("speed")
      ? Math.max(0, Math.min(state.now(), fullAt) - last)
      : 0;
    const boosted = Math.min(
      mined,
      Math.max(0, state.number("boostUntil") - last),
    );
    const hashes =
      (state.number("speed") * (mined + boosted * (BOOST_FACTOR - 1))) / 1000;

    return Math.floor(
      state.number("bank") + state.number("fraction") + hashes / HASH_PER_COIN,
    );
  }

  /** Collect the mined coins once there is a whole one */
  async collect() {
    if (this.pendingCoins() < 1) {
      this.logger.info("No mined coins to collect yet.");
      return;
    }

    const result = await this.ctx.api.collect();

    this.logger.success(`Collected ${result["amount"]} ${COIN_CURRENCY}.`);
  }
}
