import type { CareLevel, ProcedureUse } from "./types";
/** Overrides are a complete explicit replacement, including [] for no procedures. */
export function buildCareBasket(level: CareLevel, age: number, overrides?: ProcedureUse[]): ProcedureUse[] {
  if (overrides !== undefined) return overrides.map(p => ({ ...p }));
  if (!Number.isFinite(age) || age < 0 || age > 125) throw new Error("Invalid member age");
  const use = (code: string, quantity: number): ProcedureUse => ({ code, quantity });
  if (level === "none") return [];
  const routine = [use("D0120",2), use(age < 13 ? "D1120" : "D1110",2), use("D0274",1)];
  switch (level) {
    case "routine": return routine;
    case "light": return [...routine,use("D2392",1)];
    case "moderate": return [...routine,use("D3330",1),use("D2750",1)];
    case "extensive": return [use("D0120",2),use("D0274",1),use("D4341",4),use("D4910",3),use("D3330",1),use("D2750",2)];
    default: throw new Error("Unknown care level");
  }
}
