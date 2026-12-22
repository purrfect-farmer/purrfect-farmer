import FarmerModule from "../../lib/farmer/FarmerModule.js";
import { API_URL, UNAUTHORIZED_STATUS } from "./constants.js";

/** The drop's API: its transport and one method per endpoint */
export default class FrostivalApi extends FarmerModule {
  /** The session token the drop's calls carry */
  #token = null;

  /** The sign-in in flight, shared by every call waiting on it */
  #signingIn = null;

  /* --------------------------------------------------------------------- */
  /* Transport                                                             */
  /* --------------------------------------------------------------------- */

  /** Call the drop's API once, returning its body and throwing a refusal with its code */
  async request(method, path, data, token) {
    const response = await this.api.request({
      method,
      url: `${API_URL}${path}`,
      data: method === "post" ? data || {} : undefined,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      signal: this.signal,
      validateStatus: () => true,
    });

    const payload = response.data;
    const ok = response.status >= 200 && response.status < 300;

    /* A refusal keeps its code, its status and the drop's words */
    if (!ok || !payload || typeof payload !== "object") {
      const error = new Error(
        payload?.["message"] ||
          payload?.["error"] ||
          `Request failed (${response.status})`,
      );

      error.code = payload?.["error"] || null;
      error.status = ok ? 0 : response.status;
      throw error;
    }

    return payload;
  }

  /** Trade `initData` for a session token, registering the account on first open */
  signIn() {
    return (this.#signingIn ??= this.request("post", "/telegram/auth", {
      initData: this.core.initData(),
    })
      .then((result) => {
        this.#token = result["token"];
      })
      .finally(() => {
        this.#signingIn = null;
      }));
  }

  /** Call the drop's API in a session, signing in again once when it has ended */
  async callApi(method, path, data) {
    if (!this.#token) await this.signIn();

    try {
      return await this.request(method, path, data, this.#token);
    } catch (error) {
      if (error.status !== UNAUTHORIZED_STATUS) throw error;

      await this.signIn();

      return this.request(method, path, data, this.#token);
    }
  }

  /** Read from the drop's API */
  get(path) {
    return this.callApi("get", path);
  }

  /** Act on the drop's API */
  post(path, data) {
    return this.callApi("post", path, data);
  }

  /* --------------------------------------------------------------------- */
  /* Account                                                               */
  /* --------------------------------------------------------------------- */

  /** The account, its balances, pass and mining */
  fetchMe() {
    return this.get("/account/me");
  }

  /** The invite link, its counts and its waiting reward */
  fetchInvite() {
    return this.get("/telegram/invite");
  }

  /** Claim the reward for qualified friends */
  claimInvite() {
    return this.post("/telegram/invite/claim");
  }

  /* --------------------------------------------------------------------- */
  /* Daily rewards, inbox and tasks                                        */
  /* --------------------------------------------------------------------- */

  /** The calendar, chores and parcels */
  fetchDaily() {
    return this.get("/daily");
  }

  /** Claim today's calendar reward */
  claimCalendar() {
    return this.post("/daily/calendar/claim");
  }

  /** Claim one finished chore */
  claimChore(choreId) {
    return this.post(`/daily/chores/${encodeURIComponent(choreId)}/claim`);
  }

  /** Claim the bonus for finishing every chore */
  claimChoreBonus() {
    return this.post("/daily/chores/bonus");
  }

  /** Claim one stored parcel */
  claimDrop() {
    return this.post("/daily/drop/claim");
  }

  /** The gifts waiting in the inbox */
  fetchInbox() {
    return this.get("/inbox");
  }

  /** Claim every gift in the inbox */
  claimInbox() {
    return this.post("/inbox/claim-all");
  }

  /** The task board */
  fetchTasks() {
    return this.get("/tasks").then((result) => result["tasks"] || []);
  }

  /** Mark a link task as opened */
  startTask(taskId) {
    return this.post(`/tasks/${encodeURIComponent(taskId)}/start`);
  }

  /** Have the drop check a task and pay its reward */
  verifyTask(taskId) {
    return this.post(`/tasks/${encodeURIComponent(taskId)}/verify`);
  }

  /* --------------------------------------------------------------------- */
  /* Slots, wheel, boxes and pass                                          */
  /* --------------------------------------------------------------------- */

  /** The running game session, which credits its free energy and spins */
  fetchSession() {
    return this.get("/game/session");
  }

  /** The published odds, which list the slot bets */
  fetchOdds() {
    return this.get("/game/odds");
  }

  /** Pull the slot for `bet` energy */
  pullSlot(bet, clientSeed) {
    return this.post("/game/slot", { bet, clientSeed });
  }

  /** Ride the wheel for one spin */
  rideWheel(clientSeed) {
    return this.post("/game/wheel", { clientSeed, mult: 1 });
  }

  /** Claim a session milestone, from session `key` when it is a past one */
  claimMilestone(tier, key) {
    return this.post("/game/milestones/claim", key ? { tier, key } : { tier });
  }

  /** The running events and their milestones */
  fetchEvents() {
    return this.get("/events/current");
  }

  /** Claim an event milestone */
  claimEventMilestone(tier, key) {
    return this.post(
      "/events/milestones/claim",
      key ? { tier, key } : { tier },
    );
  }

  /** The Frost Pass and its tiers */
  fetchPass() {
    return this.get("/pass");
  }

  /** Claim one tier of a pass track */
  claimTier(tier, track) {
    return this.post("/pass/claim", { tier, track });
  }

  /** Open boxes of one tier */
  openBoxes(tier, count) {
    return this.post("/boxes/open", count > 1 ? { tier, count } : { tier });
  }

  /** Trade ribbons for a Tag box */
  tradeRibbons() {
    return this.post("/boxes/ribbons");
  }

  /* --------------------------------------------------------------------- */
  /* Wallet, seal and mining                                               */
  /* --------------------------------------------------------------------- */

  /** A single-use payload for a TON proof */
  fetchProofPayload() {
    return this.post("/wallet/proof/payload").then(
      (result) => result["payload"],
    );
  }

  /** Link a wallet for good with its signed TON proof */
  connectWallet({ address, publicKey, walletStateInit, proof }) {
    return this.post("/wallet/connect", {
      address,
      publicKey,
      walletStateInit,
      proof,
    });
  }

  /** The Frost Seal as the account has it */
  fetchSeal() {
    return this.get("/seal");
  }

  /** Order the seal, returning the TonConnect transaction that pays for it */
  orderSeal() {
    return this.post("/seal/order");
  }

  /** Have the drop look for the seal's mint */
  checkSeal() {
    return this.post("/seal/check");
  }

  /** Start the factory */
  startMining() {
    return this.post("/mining/start");
  }

  /** Claim what the factory has mined */
  claimMining() {
    return this.post("/mining/claim", {});
  }

  /* --------------------------------------------------------------------- */
  /* Withdrawals                                                           */
  /* --------------------------------------------------------------------- */

  /** The withdrawal rules as they apply to the account */
  fetchWithdrawalInfo() {
    return this.get("/wallet/withdraw/info");
  }

  /** The account's withdrawals and prizes */
  fetchPayouts() {
    return this.get("/wallet/payouts").then(
      (result) => result["payouts"] || [],
    );
  }

  /** Request a withdrawal to the linked wallet, `amount` as a decimal string */
  requestWithdrawal(amount) {
    return this.post("/wallet/withdraw", { amount });
  }
}
