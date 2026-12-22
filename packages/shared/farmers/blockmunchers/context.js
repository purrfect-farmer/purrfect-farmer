import AutoSnapshot from "../../lib/farmer/AutoSnapshot.js";
import AutoWalletConnector from "../../lib/farmer/AutoWalletConnector.js";
import BlockMunchersAccess from "./BlockMunchersAccess.js";
import BlockMunchersAccount from "./BlockMunchersAccount.js";
import BlockMunchersApi from "./BlockMunchersApi.js";
import BlockMunchersAuto from "./BlockMunchersAuto.js";
import BlockMunchersCombo from "./BlockMunchersCombo.js";
import BlockMunchersMiners from "./BlockMunchersMiners.js";
import BlockMunchersMining from "./BlockMunchersMining.js";
import BlockMunchersSession from "./BlockMunchersSession.js";
import BlockMunchersState from "./BlockMunchersState.js";
import BlockMunchersTasks from "./BlockMunchersTasks.js";
import BlockMunchersTools from "./BlockMunchersTools.js";
import BlockMunchersWallet from "./BlockMunchersWallet.js";
import BlockMunchersWithdrawal from "./BlockMunchersWithdrawal.js";
import WalletConnectPrompts from "../../lib/farmer/WalletConnectPrompts.js";
import WalletVersion from "../../lib/farmer/WalletVersion.js";
import WithdrawalFlow from "../../lib/farmer/WithdrawalFlow.js";
import WithdrawalQueue, {
  statusClassifier,
} from "../../lib/farmer/WithdrawalQueue.js";
import {
  APPROVED_WITHDRAWAL_STATUSES,
  COIN_CURRENCY,
  FLAGGED_WITHDRAWAL_STATUSES,
  PENDING_WITHDRAWAL_STATUSES,
} from "./constants.js";

/** The modules a Block Munchers farmer works through, as `farmer.ctx` */
export function createContext(core) {
  const ctx = {};
  const deps = { core, ctx };

  /* The drop's own modules */
  ctx.state = new BlockMunchersState(deps);
  ctx.api = new BlockMunchersApi(deps);
  ctx.access = new BlockMunchersAccess(deps);
  ctx.session = new BlockMunchersSession(deps);
  ctx.wallet = new BlockMunchersWallet(deps);
  ctx.mining = new BlockMunchersMining(deps);
  ctx.miners = new BlockMunchersMiners(deps);
  ctx.combo = new BlockMunchersCombo(deps);
  ctx.tasks = new BlockMunchersTasks(deps);
  ctx.withdrawal = new BlockMunchersWithdrawal(deps);
  ctx.account = new BlockMunchersAccount(deps);
  ctx.auto = new BlockMunchersAuto(deps);
  ctx.tools = new BlockMunchersTools(deps);

  /* The shared Auto collaborators */
  ctx.walletVersion = new WalletVersion(() => core.storage);

  ctx.withdrawals = new WithdrawalQueue({
    read: () => ctx.withdrawal.getWithdrawals(),
    classify: statusClassifier({
      pending: PENDING_WITHDRAWAL_STATUSES,
      approved: APPROVED_WITHDRAWAL_STATUSES,
      flagged: FLAGGED_WITHDRAWAL_STATUSES,
    }),
    prepare: () => ctx.state.ensureLoaded(),
  });

  ctx.flow = new WithdrawalFlow({
    core,
    unit: COIN_CURRENCY,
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
