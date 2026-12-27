// Journal inclus dans la même sauvegarde signée que le solde.
function migrateGold(account, now = Date.now()) {
  if (account.goldRebalance) return false;
  const before = account.coins ?? 0;
  if (!Number.isSafeInteger(before) || before < 0) return false;
  const after = Math.floor(before / 4);
  account.goldRebalance = { before, removed: before - after, after, at: now };
  account.coins = after;
  return true;
}
module.exports = { migrateGold };
