// Turns what the family typed into the numbers every screen shows.
import { household, monthPlan, daysInMonth } from "./calc.js";

export const DEFAULTS = {
  done: false,           // has the family finished the Start screen?
  reveal: false,         // true until Home has played its first-time count-up
  city: "Lahore", family: "family",
  people: 6, kids: null, // kids null = "not sure": everyone counts as the all-ages average
  diet: "default", formula: false,
  pay: 40700,            // minimum wage, from household-and-food-share.json
  share: 0.5,            // share of pay for food, bijli and petrol (an estimate, with a slider)
  bijli: null, bijliFrom: null, // Rs a month, typed or estimated on the Bijli screen
  home: { owned: {}, kw: 2, prot: true, preset: null }, season: null, // what the home owns (Bijli)
  vehicle: null, kmDay: 10, kmpl: null,
  rise: 0,               // "what if prices rise" slider, 0.10 = 10%
  prices: {},            // unit prices the family typed over, by item
  lang: "en",            // "en" or "ru" (Roman Urdu) for Bachao and the closing screen
  move: "up",            // Bazaar: prices going up or down
  checkItem: 1, checkPrice: null, // Bazaar: the shop price check
  tried: [],             // swaps ticked on Make it last (a preview only)
  topUp: 0,              // Rs a month the family added to the food, bijli and petrol budget (Home: "Raise my budget")
  qty: {},               // monthly amounts the family typed over, by food line, in the line's own unit
  otherFood: 0,          // Rs a month on food that is not on the list (restaurants, biscuits, packed food)
  meatFree: 0, driveLess: 0, bijliTips: false, // Make it last: the extra ways, a preview only
};

// Petrol for the month from the vehicle, km a day and today's OGRA price.
export function petrolMonth(S, D) {
  if (!S.vehicle) return { set: false, rs: 0, litres: 0, weekly: 0, kmpl: null };
  const v = D.vehicles.vehicles.find(x => x.category === S.vehicle);
  const kmpl = S.kmpl || (v && v.km_per_litre_city) || 12;
  const litres = (S.kmDay * 30) / kmpl;
  const rs = litres * D.petrol.petrol_rs_per_litre;
  return { set: true, rs, litres, weekly: (rs * 7) / 30, kmpl };
}

// A raise can never take the budget above the whole pay, so the most it can add is what the share left unset.
// S.topUp keeps what the person asked for; everything reads the limited figure from raiseOf().
export const raiseRoom = S => Math.max(0, Math.floor(S.pay * (1 - S.share) + 1e-6));
export const raiseOf = S => Math.min(S.topUp || 0, raiseRoom(S));

export function model(S, D, today) {
  const hh = household(D, { city: S.city, people: S.people, kids: S.kids, diet: S.diet, formula: S.formula, overrides: S.prices, amounts: S.qty, otherFood: S.otherFood || 0 });
  const days = daysInMonth(today);
  const pet = petrolMonth(S, D);
  const bijli = S.bijli || 0;
  const plan = monthPlan({ pay: S.pay, share: S.share, bijli, petrol: pet.rs, basket: hh.total, days, rise: S.rise, topUp: raiseOf(S) });
  return { hh, days, pet, bijli, plan, topUp: raiseOf(S), raiseLeft: raiseRoom(S) - raiseOf(S) };
}
