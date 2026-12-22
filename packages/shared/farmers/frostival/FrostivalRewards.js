import FarmerModule from "../../lib/farmer/FarmerModule.js";
import { formatReward } from "./format.js";
import {
  BOX_FIELDS,
  FREE_TRACK,
  MAX_BOXES,
  RIBBONS_PER_BOX,
} from "./constants.js";

/** The Frost Pass, the event milestones and the boxes */
export default class FrostivalRewards extends FarmerModule {
  /** Claim every reached tier of the free pass track */
  async claimPass() {
    const pass = await this.ctx.api.fetchPass();
    const reached = (pass["tiers"] || []).filter(
      (tier) =>
        tier["tier"] <= pass["tier"] && tier["free"] && !tier["claimedFree"],
    );

    if (!reached.length) {
      this.logger.info(`No pass tiers to claim (tier ${pass["tier"]}).`);
      return;
    }

    for (const { tier, free } of reached) {
      const result = await this.ctx.api.claimTier(tier, FREE_TRACK);

      this.ctx.state.applyBalances(result["bal"]);
      this.logger.success(
        `Pass tier ${tier}: ${formatReward(result["reward"] || free)}.`,
      );
    }
  }

  /** Claim every reached event milestone, past events included */
  async claimEvents() {
    const { events = [], backlog = [] } = await this.ctx.api.fetchEvents();
    const running = events.flatMap(({ event, milestones = [] }) =>
      milestones
        .filter((item) => item["claimable"] && !item["claimed"])
        .map(({ tier }) => ({ tier, key: event["key"] })),
    );
    const open = [...running, ...backlog];

    if (!open.length) {
      this.logger.info("No event milestones to claim.");
      return;
    }

    for (const { tier, key } of open) {
      const result = await this.ctx.api.claimEventMilestone(tier, key);

      this.ctx.state.applyBalances(result["bal"]);
      this.logger.success(
        `Event milestone ${tier}: ${formatReward(result["reward"])}.`,
      );
    }
  }

  /** Trade ribbons for boxes, then open every box, returning how many were opened */
  async openBoxes() {
    const { state, api } = this.ctx;
    let opened = 0;

    /* Ribbons, until a trade stops lowering them */
    for (let ribbons = state.amount("ribbons"); ribbons >= RIBBONS_PER_BOX; ) {
      state.applyBalances((await api.tradeRibbons())["bal"]);

      if (state.amount("ribbons") >= ribbons) break;

      ribbons = state.amount("ribbons");
    }

    /* Boxes, by tier */
    for (const [tier, field] of Object.entries(BOX_FIELDS)) {
      const count = Math.min(state.amount(field), MAX_BOXES);

      if (count < 1) continue;

      const result = await api.openBoxes(tier, count);
      const { ice, frost, energy, spins } = result;

      state.applyBalances(result["bal"]);
      opened += count;

      this.logger.success(
        `Opened ${count} ${tier} box: ${result["cards"]?.length || 0} cards, ${formatReward({ ice, frost, energy, spins })}.`,
      );
    }

    return opened;
  }
}
