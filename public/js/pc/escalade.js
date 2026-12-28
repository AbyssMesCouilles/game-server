import MX from "../../../shared/modes.js";
import S from "../../../shared/stats.js";

export function escalationLabel(format,level) {
  const reverse = format === "reverse", order = reverse ? MX.reverse : MX.GG;
  const next = order[(level || 0) + 1];
  return (reverse ? "INVERSÉE" : "ESCALADE") + (next ? " → " + S.def(next).name : " · DERNIÈRE ARME");
}
