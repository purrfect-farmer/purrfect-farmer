import FarmerModule from "../../lib/farmer/FarmerModule.js";
import {
  LINK_MARGIN_SECONDS,
  MAX_QUEST_ROUNDS,
  SECTION,
  TASK_KIND,
} from "./constants.js";
import { formatReward } from "./format.js";

/** The task board and the season quests */
export default class BlockMunchersTasks extends FarmerModule {
  /** Claim every ready task and complete the ones the farmer can */
  async completeTasks() {
    const { tasks = [] } = await this.ctx.api.fetchSection(SECTION.TASKS);
    const open = tasks.filter((task) => this.canComplete(task));

    if (!open.length) {
      this.logger.info("No tasks to complete.");
      return;
    }

    for (const task of open) {
      if (this.signal.aborted) break;

      try {
        await this.completeTask(task);
      } catch (error) {
        this.logger.warn(`Skipped "${this.titleOf(task)}":`, error.message);
      }
    }
  }

  /** Whether the farmer can finish a task now; game tasks only become ready by playing */
  canComplete(task) {
    if (task["done"]) return false;

    return task["ready"] || task["kind"] !== TASK_KIND.GAME;
  }

  /** Do what a task asks for, then claim it */
  async completeTask(task) {
    if (!task["ready"]) {
      const passed = await this.prepareTask(task);

      if (!passed) return;
    }

    await this.claim(task, () => this.ctx.api.claimTask(task));
  }

  /** Do a task's own step, returning whether it can be claimed */
  async prepareTask(task) {
    switch (task["kind"]) {
      case TASK_KIND.SUBSCRIPTION:
        return this.joinChat(task);
      case TASK_KIND.LINK:
        return this.waitForLink(task);
      default:
        this.logger.warn(`Unknown task kind "${task["kind"]}".`);
        return false;
    }
  }

  /** Join a task's chat, which the drop checks on the claim */
  async joinChat(task) {
    const joined = await this.core.telegram.tryToJoin(task["url"]);

    if (!joined) {
      this.logger.warn(
        `Skipped "${this.titleOf(task)}": cannot join its chat.`,
      );
    }

    return Boolean(joined);
  }

  /** Open a task's link and wait out its timer */
  async waitForLink(task) {
    let current = task;

    /* A link opened on an earlier run already has its timer */
    if (!current["unlock"]) {
      const { view } = await this.ctx.api.openLink(task);

      current = this.findTask(view, task) || current;
    }

    /* The drop sets when the task unlocks */
    const waitMs = Math.max(
      0,
      (current["unlock"] || 0) - this.ctx.state.now(),
      current["unlock"] ? 0 : (task["seconds"] || 0) * 1000,
    );

    await this.utils.delayForSeconds(
      Math.ceil(waitMs / 1000) + LINK_MARGIN_SECONDS,
      { signal: this.signal },
    );

    /* Read the board again for the drop's own verdict */
    const view = await this.ctx.api.fetchSection(SECTION.TASKS);
    const ready = Boolean(this.findTask(view, task)?.["ready"]);

    if (!ready) {
      this.logger.warn(`"${this.titleOf(task)}" is not ready yet.`);
    }

    return ready;
  }

  /** Claim every ready season quest, round by round as tiers open */
  async claimQuests() {
    const claimed = new Set();
    let { quests = [] } = await this.ctx.api.fetchSection(SECTION.QUESTS);

    for (let round = 0; round < MAX_QUEST_ROUNDS; round++) {
      /* A quest already tried this pass is not tried again */
      const ready = quests.filter(
        (quest) =>
          quest["ready"] && !quest["done"] && !claimed.has(quest["id"]),
      );

      if (!ready.length || this.signal.aborted) break;

      for (const quest of ready) {
        claimed.add(quest["id"]);

        const view = await this.claim(quest, () =>
          this.ctx.api.claimQuest(quest),
        );

        quests = view["quests"] || quests;
      }
    }

    if (!claimed.size) {
      this.logger.info("No quests to claim.");
    }
  }

  /** Claim one task or quest, logging its reward or why it was refused */
  async claim(item, request) {
    const { result, view } = await request();

    if (result["issue"]) {
      this.logger.warn(`"${this.titleOf(item)}" refused:`, result["issue"]);
    } else {
      const reward = formatReward(result["reward"] || item["reward"]);

      this.logger.success(`Claimed "${this.titleOf(item)}" for ${reward}.`);
    }

    return view;
  }

  /** A task as a page view has it */
  findTask(view, { id }) {
    return view["tasks"]?.find((task) => task["id"] === id);
  }

  /** A task's English title, or its id when the drop sent none */
  titleOf({ id, title }) {
    return (typeof title === "string" ? title : title?.["en"]) || id;
  }
}
