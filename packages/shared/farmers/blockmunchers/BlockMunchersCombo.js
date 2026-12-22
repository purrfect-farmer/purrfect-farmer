import FarmerModule from "../../lib/farmer/FarmerModule.js";
import { COMBO_SIZE, SECTION } from "./constants.js";
import { formatReward } from "./format.js";

/** The daily combo: three miners in the right order, one try a day */
export default class BlockMunchersCombo extends FarmerModule {
  /** Play today's combo unless it was played */
  async play() {
    const view = await this.ctx.api.fetchSection(SECTION.COMBO);
    const combo = view["combo"];

    if (!combo || combo["attempt"]) {
      this.logger.info("Today's combo is already played.");
      return;
    }

    /* The drop's hint is the answer when it gives one */
    const cards = combo["hint"] || this.pickCards(combo["cards"]);
    const { result } = await this.ctx.api.playCombo(cards, view["day"]);

    if (result["issue"]) {
      this.logger.warn("Combo refused:", result["issue"]);
    } else if (result["won"]) {
      this.logger.success(
        `Won the combo for ${formatReward(result["reward"] || combo["reward"])}.`,
      );
    } else {
      this.logger.info(`Missed the combo with ${cards.join(", ")}.`);
    }
  }

  /** Different cards in a random order */
  pickCards(cards) {
    const deck = [...cards];

    return Array.from({ length: COMBO_SIZE }, () => {
      const index = Math.floor(Math.random() * deck.length);

      return deck.splice(index, 1)[0];
    });
  }
}
