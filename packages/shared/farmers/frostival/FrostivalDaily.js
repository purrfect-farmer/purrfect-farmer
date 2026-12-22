import FarmerModule from "../../lib/farmer/FarmerModule.js";
import { formatReward } from "./format.js";

/** The daily calendar, parcels, chores and inbox */
export default class FrostivalDaily extends FarmerModule {
  /** Keep and log what a claim paid */
  settle(label, result) {
    this.ctx.state.applyBalances(result["bal"]);
    this.logger.success(`${label}: ${formatReward(result["reward"])}.`);
  }

  /** Claim today's calendar reward and every stored parcel */
  async claimDaily() {
    const daily = await this.ctx.api.fetchDaily();
    const parcels = Number(daily["drop"]?.["stored"]) || 0;

    /* Calendar */
    if (daily["calendar"]?.["claimable"]) {
      this.settle(
        `Calendar day ${daily["calendar"]["day"]}`,
        await this.ctx.api.claimCalendar(),
      );
    } else {
      this.logger.info("Calendar already claimed today.");
    }

    /* Parcels */
    for (let index = 0; index < parcels; index++) {
      this.settle("Parcel", await this.ctx.api.claimDrop());
    }
  }

  /** Claim every finished chore, then the bonus once all are done */
  async claimChores() {
    const { chores = [] } = await this.ctx.api.fetchDaily();
    const finished = chores.filter(
      (chore) => chore["claimable"] && !chore["claimed"],
    );

    if (!finished.length) this.logger.info("No chores to claim.");

    for (const chore of finished) {
      this.settle(chore["title"], await this.ctx.api.claimChore(chore["id"]));
    }

    /* The bonus opens with the last chore */
    const { bonus } = await this.ctx.api.fetchDaily();

    if (bonus?.["claimable"] && !bonus["claimed"]) {
      this.settle("All chores", await this.ctx.api.claimChoreBonus());
    }
  }

  /** Claim every gift in the inbox */
  async claimInbox() {
    const inbox = await this.ctx.api.fetchInbox();

    if (!Number(inbox["unclaimed"])) {
      this.logger.info("The inbox is empty.");
      return;
    }

    this.settle("Inbox", await this.ctx.api.claimInbox());
  }
}
