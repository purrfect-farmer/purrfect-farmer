import FarmerModule from "../../lib/farmer/FarmerModule.js";
import { FSTVL_TOKEN, MINING_BLOCKER } from "./constants.js";

/** Running the factory and claiming what it mined */
export default class FrostivalMining extends FarmerModule {
  /** What a blocker needs from the account */
  describeBlocker(blocker) {
    const { state } = this.ctx;

    return (
      {
        [MINING_BLOCKER.NO_WALLET]: "link a wallet",
        [MINING_BLOCKER.NO_SEAL]: `mint the Frost Seal (${state.seal()["priceTon"]} TON)`,
        [MINING_BLOCKER.NO_TOKEN]: `wait for the ${FSTVL_TOKEN} launch`,
        [MINING_BLOCKER.NO_HOLDING]: `hold ${state.mining()["holding"]?.["minFrst"]} ${FSTVL_TOKEN}`,
        [MINING_BLOCKER.NO_ICE]: "win more ice",
      }[blocker] || blocker
    );
  }

  /** Claim what the factory mined, then start it again when nothing blocks it */
  async run() {
    const { state, api } = this.ctx;

    await state.load();
    await this.claim();

    const { ready, blockers = [], window: shift } = state.mining();

    if (shift?.["running"]) {
      this.logger.info("The factory is running.");
      return;
    }

    if (!ready) {
      this.logger.warn(
        `Mining is locked: ${blockers.map((item) => this.describeBlocker(item)).join(", ")}.`,
      );
      return;
    }

    state.applyMining(await api.startMining());
    this.logger.success("Started the factory.");
  }

  /** Claim what the factory mined */
  async claim() {
    const { state, api } = this.ctx;
    const mining = state.mining();
    const blocked = [MINING_BLOCKER.NO_WALLET, MINING_BLOCKER.NO_SEAL].some(
      (blocker) => mining["blockers"]?.includes(blocker),
    );

    if (blocked || !(Number(mining["window"]?.["pending"]) > 0)) return;

    const result = await api.claimMining();

    state.applyMining(result["mining"]);
    state.applyBalances(result["bal"]);
    this.logger.success(
      `Claimed ${result["claimed"]?.["frst"]} ${FSTVL_TOKEN}.`,
    );
  }
}
