/** What each reward field is called, and the ones that share a name */
const REWARD_LABELS = Object.freeze({
  ice: "ice",
  frost: "frost",
  ribbons: "ribbons",
  stardust: "stardust",
  tickets: "tickets",
  energyFree: "energy",
  energyPaid: "bonus energy",
  spinsFree: "spins",
  spinsPaid: "bonus spins",
  boxTag: "Tag box",
  boxRibbon: "Ribbon box",
  boxFrost: "Frost box",
  boxGilded: "Gilded box",
});

/** A reward as one readable line */
export function formatReward(reward) {
  const parts = Object.entries(reward || {})
    .filter(([, amount]) => Number(amount) > 0)
    .map(([field, amount]) => `${amount} ${REWARD_LABELS[field] || field}`);

  return parts.join(", ") || "nothing";
}
