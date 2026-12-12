import assert from "node:assert/strict";
import { test } from "node:test";
import { computeQuote, PRESETS, LIMITS, OPTIONS } from "../pricing.js";

const base = { area: 52, rooms: 2, baths: 1, doors: 4, tier: "standard" };

test("Esențial 52 m² matches the business plan", () => {
  const quote = computeQuote({ ...base, ...PRESETS.esential });
  assert.equal(quote.labor, 26360);
  assert.equal(quote.materials, 17950);
  assert.equal(quote.total, 44310);
  assert.equal(quote.workingDays, 8);
});

test("Complet 52 m² matches the business plan", () => {
  const quote = computeQuote({ ...base, ...PRESETS.complet });
  assert.equal(quote.labor, 48704);
  assert.equal(quote.materials, 28456);
  assert.equal(quote.total, 77160);
  assert.equal(quote.workingDays, 19);
});

test("every line adds up exactly to the total", () => {
  const groups = Object.keys(OPTIONS);
  for (let area = LIMITS.area.min; area <= LIMITS.area.max; area += 7) {
    for (const tier of ["standard", "plus"]) {
      for (let mask = 0; mask < 3 ** groups.length; mask += 1) {
        const state = { ...base, area, tier, kitchenPipes: mask % 2 === 0 };
        let rest = mask;
        for (const group of groups) {
          state[group] = Object.keys(OPTIONS[group])[rest % 3];
          rest = Math.floor(rest / 3);
        }
        const quote = computeQuote(state);
        const sum = quote.lines.reduce((total, line) => total + line.total, 0);
        assert.equal(sum, quote.total);
        assert.equal(quote.labor + quote.materials, quote.total);
        for (const line of quote.lines) {
          assert.ok(Number.isInteger(line.labor) && Number.isInteger(line.materials));
          assert.equal(line.labor + line.materials, line.total);
        }
      }
    }
  }
});

test("nothing selected costs nothing", () => {
  const quote = computeQuote({ ...base, doors: 0 });
  assert.equal(quote.total, 0);
  assert.equal(quote.workingDays, 0);
  assert.equal(quote.lines.length, 0);
});

test("bad input is clamped, never NaN", () => {
  const quote = computeQuote({ area: "abc", rooms: -3, baths: 9, doors: 99, walls: "hack", tier: "gold", ...{ floors: "spc" } });
  assert.equal(quote.state.area, LIMITS.area.min);
  assert.equal(quote.state.rooms, LIMITS.rooms.min);
  assert.equal(quote.state.baths, LIMITS.baths.max);
  assert.equal(quote.state.doors, LIMITS.doors.max);
  assert.equal(quote.state.walls, "none");
  assert.equal(quote.state.tier, "standard");
  assert.ok(Number.isFinite(quote.total) && quote.total > 0);
});

test("plus tier changes only materials", () => {
  const standard = computeQuote({ ...base, ...PRESETS.esential });
  const plus = computeQuote({ ...base, ...PRESETS.esential, tier: "plus" });
  assert.equal(plus.labor, standard.labor);
  assert.ok(plus.materials > standard.materials);
});

test("VAT shown is 21% of a VAT-inclusive total", () => {
  const quote = computeQuote({ ...base, ...PRESETS.complet });
  assert.equal(quote.vatIncluded, Math.round(77160 * 21 / 121));
});
