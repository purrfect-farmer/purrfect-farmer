import FarmerModule from "../../lib/farmer/FarmerModule.js";
import {
  COIN_CURRENCY,
  MAX_PURCHASE,
  MINERS,
  RATE_SCALE,
  REINVEST_ENABLED,
} from "./constants.js";

/** Buying miners with the coins the farmer may spend */
export default class BlockMunchersMiners extends FarmerModule {
  /** The coins miners may be bought with */
  budget(reinvest = REINVEST_ENABLED) {
    const { state } = this.ctx;

    return reinvest ? state.coins() : state.bonusCoins();
  }

  /** A miner's price, with the account's discount on it */
  priceOf(code) {
    const { price } = MINERS[code];
    const discount = this.ctx.state.data?.["perks"]?.["miner"];
    const active =
      discount?.["code"] === code && discount["until"] > this.ctx.state.now();

    if (!active) return price;

    return Math.max(
      1,
      Math.ceil((price * (RATE_SCALE - discount["rate"])) / RATE_SCALE),
    );
  }

  /** The affordable miner that pays itself back soonest, or null when none is */
  pick(budget) {
    const offers = Object.entries(MINERS)
      .map(([code, { price, days }]) => {
        const unit = this.priceOf(code);

        return { code, unit, payback: (days * unit) / price };
      })
      .filter(({ unit }) => unit <= budget)
      .sort((a, b) => a.payback - b.payback);

    return offers[0] || null;
  }

  /** Buy miners until the budget affords no more */
  async buyMiners() {
    let bought = 0;

    while (!this.signal.aborted) {
      const budget = this.budget();
      const offer = this.pick(budget);

      if (!offer) break;

      const { code, unit } = offer;
      const count = Math.min(MAX_PURCHASE, Math.floor(budget / unit));

      await this.ctx.api.buyMiner(code, count, unit);
      bought += count;

      this.logger.success(
        `Bought ${count}x ${MINERS[code].name} for ${count * unit} ${COIN_CURRENCY}.`,
      );

      /* A budget that did not shrink would buy forever */
      if (this.budget() >= budget) break;
    }

    if (!bought) {
      this.logger.info(
        `No miner affordable with ${this.budget()} ${COIN_CURRENCY}.`,
      );
    }
  }
}
