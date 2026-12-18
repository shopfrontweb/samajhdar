// Vehicle and km-a-day pickers, used on Start and on the Petrol tab.
import { esc } from "./ui.js";

export const VEHICLES = [
  ["bike_70cc", "Bike 70cc"], ["bike_100_125cc", "Bike 125cc"], ["bike_150cc", "Bike 150cc"],
  ["car_660_1000cc", "Small car"], ["car_1200_1300cc", "Car 1300"], ["car_1500_1800cc", "Car 1600+"],
  ["suv_petrol", "SUV"], ["auto_rickshaw_petrol_200cc", "Rickshaw"], ["other", "Other"],
];
export const KM = [5, 10, 20, 40];

export function vehicleBlock(S) {
  const v = VEHICLES.map(([id, name]) =>
    `<button class="chip" data-set="vehicle" data-val="${id}" data-toggle aria-pressed="${S.vehicle === id}">${esc(name)}</button>`).join("");
  const k = KM.map(n =>
    `<button class="chip" data-set="kmDay" data-val="${n}" data-num aria-pressed="${S.kmDay === n}">${n} km</button>`).join("");
  return `<h3>How do you get around?</h3><div class="chips" role="group" aria-label="Vehicle">${v}</div>
    <h3 class="gap">Km a day</h3><div class="chips" role="group" aria-label="Kilometres a day">${k}</div>`;
}
