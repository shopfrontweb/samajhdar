// The extra ways to make the month last, besides swaps: meat-free days, driving less, doing the free bijli tips.
// Worked out from the family's own month. No page code lives here, so Node can check it on its own.
// Each way frees either food the family no longer buys (food) or bijli and petrol money it no longer needs,
// which becomes food money. Nothing is applied to the plan; Make it last only previews it.
import { monthPlan } from "./calc.js";
import { billAfterFreeTips, seasonOf } from "./bijli-calc.js";

export const MEAT = ["Beef", "Mutton", "Chicken"];

export function stretchFor(S, D, m, today) {
  const up = 1 + S.rise;
  const L = Object.fromEntries(m.hh.lines.map(l => [l.key, l]));

  // A meat-free day swaps that day's meat kilo for kilo for daal, half masoor and half chana, the same way the
  // no-meat diet does. One meat-free day a week is 1/7 of the month's meat.
  const meatKg = MEAT.reduce((s, k) => s + L[k].qty, 0);
  const meatRs = MEAT.reduce((s, k) => s + L[k].rs, 0);
  const daalRs = meatKg * 0.5 * (L["Daal masoor"].unitRs + L["Daal chana (split gram)"].unitRs);
  const perMeatFreeDay = Math.max(0, meatRs - daalRs) / 7 * up;
  const meatOn = meatKg > 0 && perMeatFreeDay > 20;

  const driveOn = m.pet.set && m.pet.rs > 0;

  // Only when the bijli in the month is the family's own estimate and they ticked what the home has.
  let tips = null;
  if (m.bijli > 0 && S.bijliFrom === "estimate" && Object.keys(S.home.owned).length) {
    const t = billAfterFreeTips({ appliances: D.appliances, tips: D.presets.actions, slabs: D.slabs },
      S.home.owned, { kw: S.home.kw, protectedHistory: S.home.prot }, seasonOf(S, today), m.billDays);
    if (t.saves > 20) tips = { count: t.count, saves: Math.min(t.saves, m.bijli) };
  }

  // What a choice frees: food (Rs a month, in the same terms as a swap's saving) and bijli and petrol money.
  const freed = (n = S.meatFree, drive = S.driveLess, bijli = S.bijliTips) => ({
    food: meatOn ? perMeatFreeDay * n : 0,
    petrol: driveOn ? m.pet.rs * drive : 0,
    bijli: tips && bijli ? tips.saves : 0,
  });
  // The month with that choice on top of everything the family has set, plus any swaps already counted (swapSaves).
  const planWith = (f, swapSaves = 0) => monthPlan({
    pay: S.pay, share: S.share, topUp: m.topUp, days: m.days, rise: S.rise,
    bijli: m.bijli - f.bijli, petrol: m.pet.rs - f.petrol, basket: m.hh.total - (swapSaves + f.food) / up,
  });
  // Days gained by one choice on its own, measured against the month as it stands.
  const gain = f => Math.max(0, Math.min(planWith(f).covered, m.days) - Math.min(m.plan.covered, m.days));

  return {
    meat: { on: meatOn, saves: n => perMeatFreeDay * n, days: n => gain(freed(n, 0, false)) },
    drive: { on: driveOn, saves: d => m.pet.rs * d, days: d => gain(freed(0, d, false)) },
    bijli: { on: !!tips, count: tips ? tips.count : 0, saves: tips ? tips.saves : 0, days: () => gain(freed(0, 0, true)) },
    freed, planWith,
  };
}
