import FarmerModule from "../../lib/farmer/FarmerModule.js";
import {
  ACCESS_CHECK_ATTEMPTS,
  ACCESS_CHECK_SECONDS,
  BOT_LINK,
  DEFAULT_START_PARAM,
  INVITE_PATTERN,
} from "./constants.js";

/** The bot chat the drop wants opened before an account may play */
export default class BlockMunchersAccess extends FarmerModule {
  /** Whether the account may play, starting the bot when it was not yet */
  async open() {
    const access = await this.ctx.api.fetchAccess();

    if (access["allowed"]) return true;

    /* Only a logged-in Telegram client can start the bot */
    if (!this.core.client) return false;

    await this.startBot(access["invite"]);

    return this.waitForAccess();
  }

  /** Start the bot, keeping the invite the account came with */
  async startBot(invite) {
    const startParam = INVITE_PATTERN.test(invite || "")
      ? invite
      : DEFAULT_START_PARAM;

    this.logger.info("Starting the bot...");

    await this.core.client.startBotFromLink({
      link: `${BOT_LINK}?start=${startParam}`,
      startOptions: { shouldWaitForReply: false },
    });
  }

  /** Check until the drop has seen the bot start */
  async waitForAccess() {
    for (let attempt = 0; attempt < ACCESS_CHECK_ATTEMPTS; attempt++) {
      await this.utils.delayForSeconds(ACCESS_CHECK_SECONDS, {
        signal: this.signal,
      });

      const access = await this.ctx.api.fetchAccess();

      if (access["allowed"]) return true;
    }

    return false;
  }
}
