import assert from "node:assert/strict";
import { test } from "node:test";
import { computeQuote, PRESETS } from "../pricing.js";
import { buildLeadPayload, sendLead, LEAD_ENDPOINT } from "../lead.js";

const quote = computeQuote({ area: 52, rooms: 2, baths: 1, doors: 4, tier: "standard", ...PRESETS.esential });
const contact = { name: "Ana", phone: "0700000000", locality: "Titan" };

test("the lead payload carries the contact, the quote and the consent", () => {
  const payload = buildLeadPayload({ contact, quote, consentDate: "2026-12-14" });
  assert.equal(payload._template, "table");
  assert.equal(payload.Nume, "Ana");
  assert.equal(payload.Telefon, "0700000000");
  assert.equal(payload.Localitate, "Titan");
  assert.equal(payload.Apartament, "52 m², 2 camere, 1 baie, 4 uși");
  assert.equal(payload["Total cu TVA"], "44.310 lei");
  assert.equal(payload["Din care manoperă"], "26.360 lei");
  assert.equal(payload.Predare, "8 zile lucrătoare");
  assert.equal(payload["Lucrări"].split("\n").length, quote.lines.length);
  assert.equal(payload["Acord prelucrare date"], "da, 2026-12-14");
  assert.match(payload._subject, /Ana, Titan, 44\.310 lei/);
});

test("sendLead posts JSON and reports success only when the service confirms", async () => {
  const calls = [];
  const succeed = async (url, options) => {
    calls.push({ url, options });
    return { ok: true, json: async () => ({ success: "true" }) };
  };
  assert.equal(await sendLead({ a: 1 }, succeed), true);
  assert.equal(calls[0].url, LEAD_ENDPOINT);
  assert.equal(calls[0].options.method, "POST");
  assert.equal(calls[0].options.body, '{"a":1}');

  const refuse = async () => ({ ok: true, json: async () => ({ success: "false", message: "This form needs Activation." }) });
  assert.equal(await sendLead({ a: 1 }, refuse), false);

  const broken = async () => ({ ok: true, json: async () => { throw new Error("not json"); } });
  assert.equal(await sendLead({ a: 1 }, broken), false);
});
