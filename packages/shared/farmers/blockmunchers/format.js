import { COIN_CURRENCY, MINERS } from "./constants.js";

/** What a reward pays, as one line */
export function formatReward(reward) {
  const parts = [];

  /* Balances */
  if (reward?.["coins"]) parts.push(`${reward["coins"]} ${COIN_CURRENCY}`);
  if (reward?.["gems"]) parts.push(`${reward["gems"]} crystals`);
  if (reward?.["xp"]) parts.push(`${reward["xp"]} XP`);

  /* Perks */
  if (reward?.["boostMinutes"]) {
    parts.push(`${reward["boostMinutes"]} boost minutes`);
  }

  /* Miners */
  for (const [code, count] of Object.entries(reward?.["miners"] || {})) {
    parts.push(`${count}x ${MINERS[code]?.name || code}`);
  }

  return parts.join(" + ") || "nothing";
}
