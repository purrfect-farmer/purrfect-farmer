import AutoSnapshot from "../../lib/farmer/AutoSnapshot.js";
import AutoWalletConnector from "../../lib/farmer/AutoWalletConnector.js";
import FrostivalAccount from "./FrostivalAccount.js";
import FrostivalApi from "./FrostivalApi.js";
import FrostivalAuto from "./FrostivalAuto.js";
import FrostivalDaily from "./FrostivalDaily.js";
import FrostivalGame from "./FrostivalGame.js";
import FrostivalMining from "./FrostivalMining.js";
import FrostivalRewards from "./FrostivalRewards.js";
import FrostivalSeal from "./FrostivalSeal.js";
import FrostivalSession from "./FrostivalSession.js";
import FrostivalState from "./FrostivalState.js";
import FrostivalTasks from "./FrostivalTasks.js";
import FrostivalTools from "./FrostivalTools.js";
import FrostivalWallet from "./FrostivalWallet.js";
import FrostivalWithdrawal from "./FrostivalWithdrawal.js";
import WalletConnectPrompts from "../../lib/farmer/WalletConnectPrompts.js";
import WalletVersion from "../../lib/farmer/WalletVersion.js";
import WithdrawalFlow from "../../lib/farmer/WithdrawalFlow.js";
import WithdrawalQueue, {
  statusClassifier,
} from "../../lib/farmer/WithdrawalQueue.js";
import {
  APPROVED_PAYOUT_STATUSES,
  FLAGGED_PAYOUT_STATUSES,
  PENDING_PAYOUT_STATUSES,
} from "./constants.js";

/** The modules a Frostival farmer works through, as `farmer.ctx` */
export function createContext(core) {
  const ctx = {};
  const deps = { core, ctx };

  ctx.state = new FrostivalState(deps);
  ctx.api = new FrostivalApi(deps);
  ctx.session = new FrostivalSession(deps);
  ctx.wallet = new FrostivalWallet(deps);
  ctx.seal = new FrostivalSeal(deps);
  ctx.mining = new FrostivalMining(deps);
  ctx.daily = new FrostivalDaily(deps);
  ctx.game = new FrostivalGame(deps);
  ctx.rewards = new FrostivalRewards(deps);
  ctx.tasks = new FrostivalTasks(deps);
  ctx.withdrawal = new FrostivalWithdrawal(deps);
  ctx.account = new FrostivalAccount(deps);
  ctx.auto = new FrostivalAuto(deps);
  ctx.tools = new FrostivalTools(deps);

  ctx.walletVersion = new WalletVersion(() => core.storage);

  ctx.withdrawals = new WithdrawalQueue({
    read: () => ctx.withdrawal.getWithdrawals(),
    classify: statusClassifier({
      pending: PENDING_PAYOUT_STATUSES,
      approved: APPROVED_PAYOUT_STATUSES,
      flagged: FLAGGED_PAYOUT_STATUSES,
    }),
    prepare: () => ctx.state.ensureLoaded(),
  });

  ctx.flow = new WithdrawalFlow({
    core,
    place: (options) => ctx.withdrawal.place(options),
    minimum: () => ctx.withdrawal.getMinimumWithdrawal(),
    logStatus: () => ctx.withdrawal.logStatus(),
  });

  ctx.snapshot = new AutoSnapshot({
    core,
    summary: () => ctx.auto.summary(),
    withdrawals: () => ctx.withdrawals.load(),
  });

  ctx.connector = new AutoWalletConnector({
    connectAddress: (address) => ctx.wallet.connectWalletAddress(address),
    connectSigned: (keyPair, version) =>
      ctx.wallet.connectSignedWallet(keyPair, version),
    rememberVersion: (version) => ctx.walletVersion.remember(version),
    summary: () => ctx.auto.summary(),
    refreshSummary: () => ctx.auto.refreshSummary(),
    ensureLoaded: () => ctx.state.ensureLoaded(),
  });

  ctx.connectPrompts = new WalletConnectPrompts({
    core,
    connect: (wallet) => ctx.auto.connectWallet(wallet),
    ensureLoaded: () => ctx.state.ensureLoaded(),
  });

  return Object.freeze(ctx);
}
