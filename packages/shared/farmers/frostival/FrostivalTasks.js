import FarmerModule from "../../lib/farmer/FarmerModule.js";
import { formatReward } from "./format.js";
import { TASK_DONE, TASK_KIND } from "./constants.js";

/** The task board and the friends reward */
export default class FrostivalTasks extends FarmerModule {
  /** Whether a task is open, counting a finished one whose reset has passed */
  isOpen(task) {
    if (task["status"] !== TASK_DONE) return true;

    return (
      Boolean(task["resetsAt"]) && Date.parse(task["resetsAt"]) <= Date.now()
    );
  }

  /** Whether the account can pass a task now */
  canPass(task, invite) {
    const count = Math.max(1, Number(task["count"]) || 0);

    switch (task["kind"]) {
      case TASK_KIND.CHANNEL:
      case TASK_KIND.GROUP:
      case TASK_KIND.LINK:
        return true;

      case TASK_KIND.INVITE:
        return Number(invite["qualified"]) >= count;

      case TASK_KIND.WALLET:
        return Boolean(this.ctx.wallet.getConnectedWalletAddress());

      case TASK_KIND.PASS_TIER:
        return Number(this.ctx.state.data["pass"]?.["tier"]) >= count;

      default:
        return false;
    }
  }

  /** Complete every open task the account can pass */
  async completeTasks() {
    const [tasks, invite] = await Promise.all([
      this.ctx.api.fetchTasks(),
      this.ctx.api.fetchInvite(),
    ]);
    const open = tasks.filter(
      (task) => this.isOpen(task) && this.canPass(task, invite),
    );

    if (!open.length) {
      this.logger.info("No tasks to complete.");
      return;
    }

    for (const task of open) {
      if (this.signal.aborted) break;

      try {
        await this.completeTask(task);
      } catch (error) {
        this.logger.warn(`Skipped "${task["title"]}":`, error.message);
      }
    }
  }

  /** Complete one task by its kind */
  async completeTask(task) {
    switch (task["kind"]) {
      case TASK_KIND.CHANNEL:
      case TASK_KIND.GROUP:
        return this.completeChatTask(task);

      case TASK_KIND.LINK:
        return this.completeLinkTask(task);

      default:
        return this.verify(task);
    }
  }

  /** Verify a chat task, joining the chat only when the drop does not see the account in it */
  async completeChatTask(task) {
    try {
      return await this.verify(task);
    } catch (error) {
      const link = task["url"];

      if (!link || !this.core.telegram.validateTask(link)) throw error;

      const joined = await this.core.telegram.tryToJoin(link);

      if (!joined) throw error;
    }

    return this.verify(task);
  }

  /** Open a link task, wait out its timer, then verify it */
  async completeLinkTask(task) {
    await this.ctx.api.startTask(task["id"]);
    await this.core.telegram.openTaskLink(
      task["url"],
      (Number(task["seconds"]) || 0) + 1,
    );

    return this.verify(task);
  }

  /** Have the drop check a task and log what it paid */
  async verify(task) {
    const result = await this.ctx.api.verifyTask(task["id"]);

    this.ctx.state.applyBalances(result["bal"]);
    this.logger.success(
      `Completed "${task["title"]}": ${formatReward(result["reward"])}.`,
    );
  }

  /** Claim the reward for qualified friends */
  async claimFriends() {
    const invite = await this.ctx.api.fetchInvite();

    if (!Number(invite["claimable"])) {
      this.logger.info("No friends reward to claim.");
      return;
    }

    const result = await this.ctx.api.claimInvite();

    this.logger.success(
      `Friends rewarded: ${result["paid"]} (${formatReward(result["reward"])}).`,
    );
  }
}
