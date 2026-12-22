import FarmerModule from "../../lib/farmer/FarmerModule.js";
import { formatReward } from "./format.js";
import {
  ERROR_CODE,
  MAX_PLAYS,
  MAX_ROUNDS,
  PLAY_SECONDS,
  SLOT_BETS,
  SLOT_SPREAD,
} from "./constants.js";

/** The slot, the wheel and the milestones, played on free energy and spins only */
export default class FrostivalGame extends FarmerModule {
  /** The seed the page mixes into a play's fair roll */
  clientSeed() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));

    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
      "",
    );
  }

  /** The slot bets on offer, largest first */
  async loadBets() {
    const odds = await this.ctx.api.fetchOdds().catch(() => null);
    const bets = odds?.["slot"]?.["bets"];

    return [...(bets?.length ? bets : SLOT_BETS)].sort((a, b) => b - a);
  }

  /** Read the session, keeping the free energy and spins it credits */
  async loadSession() {
    const session = await this.ctx.api.fetchSession();

    this.ctx.state.applyBalances({
      energyFree: session["energy"]?.["free"],
      energyPaid: session["energy"]?.["paid"],
      spinsFree: session["spins"]?.["free"],
      spinsPaid: session["spins"]?.["paid"],
    });

    return session;
  }

  /** Play until free energy, free spins, boxes and milestones run out */
  async play() {
    const bets = await this.loadBets();

    await this.loadSession();

    for (let round = 0; round < MAX_ROUNDS; round++) {
      if (this.signal.aborted) break;

      /* Each part can pay energy or spins for the next round */
      const played = [
        await this.ctx.rewards.openBoxes(),
        await this.rideWheel(),
        await this.pullSlot(bets),
        await this.claimMilestones(),
      ];

      if (!played.some(Boolean)) break;
    }
  }

  /** Repeat a play while it can be afforded, returning how many went through and what they won */
  async repeat(playOnce) {
    const won = {};
    let count = 0;

    while (count < MAX_PLAYS && !this.signal.aborted) {
      let prize;

      try {
        prize = await playOnce();
      } catch (error) {
        /* The adults-only confirmation belongs to the account's owner */
        this.logger.warn(
          error.code === ERROR_CODE.AGE_UNCONFIRMED
            ? "Frostival asks to confirm 18+ in the app before playing."
            : `Stopped playing: ${error.message}`,
        );
        break;
      }

      if (!prize) break;

      count++;

      for (const [field, amount] of Object.entries(prize)) {
        won[field] = (won[field] || 0) + Number(amount || 0);
      }

      await this.utils.delayForSeconds(PLAY_SECONDS, { signal: this.signal });
    }

    return { count, won };
  }

  /** Ride the wheel while free spins last */
  async rideWheel() {
    const { state, api } = this.ctx;

    const { count, won } = await this.repeat(async () => {
      if (state.amount("spinsFree") < 1) return null;

      const result = await api.rideWheel(this.clientSeed());

      state.applyBalances(result["bal"]);

      return result["reward"] || {};
    });

    if (count) {
      this.logger.success(`Rode the wheel ${count}x: ${formatReward(won)}.`);
    }

    return count;
  }

  /** Pull the slot while free energy lasts, spreading it over many bets */
  async pullSlot(bets) {
    const { state, api } = this.ctx;

    /* The largest bet, as a share of the energy at the start */
    const limit = Math.max(
      bets.at(-1),
      state.amount("energyFree") / SLOT_SPREAD,
    );

    const { count, won } = await this.repeat(async () => {
      const energy = state.amount("energyFree");
      const bet = bets.find((value) => value <= Math.min(energy, limit));

      if (!bet) return null;

      const result = await api.pullSlot(bet, this.clientSeed());

      state.applyBalances(result["bal"]);

      return result["won"] || {};
    });

    if (count) {
      this.logger.success(`Pulled the slot ${count}x: ${formatReward(won)}.`);
    }

    return count;
  }

  /** Claim every reached session milestone, past sessions included, returning how many */
  async claimMilestones() {
    const session = await this.loadSession();
    const open = [
      ...(session["milestones"] || []).filter(
        (milestone) => milestone["claimable"] && !milestone["claimed"],
      ),
      ...(session["milestoneBacklog"] || []),
    ];

    for (const { tier, key } of open) {
      const result = await this.ctx.api.claimMilestone(tier, key);

      this.ctx.state.applyBalances(result["bal"]);
      this.logger.success(
        `Milestone ${tier}: ${formatReward(result["reward"])}.`,
      );
    }

    return open.length;
  }
}
