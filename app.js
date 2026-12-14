import { computeQuote, PRESETS, LIMITS, defaultDoors } from "./pricing.js";
import { buildLeadPayload, sendLead } from "./lead.js";

const form = document.getElementById("quote-form");
const areaNumber = document.getElementById("area");
const areaRange = document.getElementById("area-range");
const plan = document.querySelector(".plan");
const numberFormat = new Intl.NumberFormat("ro-RO");

const counters = { rooms: 2, baths: 1, doors: 4 };
let doorsEditedByUser = false;
let lastTotal = null;

function lei(value) {
  return `${numberFormat.format(value)} lei`;
}

function euro(value) {
  return `${numberFormat.format(value)} €`;
}

function days(value) {
  return value === 1 ? "1 zi lucrătoare" : `${value} zile lucrătoare`;
}

function quantityText(line) {
  if (line.unit === "m²") return `${numberFormat.format(line.quantity)} m²`;
  if (line.unit === "baie") return line.quantity === 1 ? "1 baie" : `${line.quantity} băi`;
  if (line.unit === "buc") return line.quantity === 1 ? "1 bucată" : `${line.quantity} bucăți`;
  return `1 ${line.unit}`;
}

function readState() {
  const data = new FormData(form);
  return {
    area: areaNumber.value,
    rooms: counters.rooms,
    baths: counters.baths,
    doors: counters.doors,
    walls: data.get("walls"),
    floors: data.get("floors"),
    bath: data.get("bath"),
    electric: data.get("electric"),
    kitchenPipes: data.get("kitchenPipes") === "on",
    tier: data.get("tier"),
  };
}

function setRadio(name, value) {
  const input = form.querySelector(`input[name="${name}"][value="${value}"]`);
  if (input) input.checked = true;
}

function applyPreset(name) {
  const preset = PRESETS[name];
  if (!preset) return;
  for (const group of ["walls", "floors", "bath", "electric"]) setRadio(group, preset[group]);
  form.elements.kitchenPipes.checked = preset.kitchenPipes;
  setRadio("preset", name);
}

function matchingPreset(state) {
  for (const [name, preset] of Object.entries(PRESETS)) {
    const matches = ["walls", "floors", "bath", "electric"].every((group) => preset[group] === state[group]) && preset.kitchenPipes === state.kitchenPipes;
    if (matches) return name;
  }
  return "custom";
}

function updateSteppers() {
  for (const [name, value] of Object.entries(counters)) {
    document.getElementById(name).textContent = value;
    form.querySelector(`[data-step="${name}"][data-delta="-1"]`).disabled = value <= LIMITS[name].min;
    form.querySelector(`[data-step="${name}"][data-delta="1"]`).disabled = value >= LIMITS[name].max;
  }
}

function renderPlan(state) {
  plan.dataset.walls = state.walls;
  plan.dataset.floors = state.floors;
  plan.dataset.bath = state.bath;
  plan.dataset.electric = state.electric;
  plan.dataset.kitchen = String(state.kitchenPipes);
  plan.querySelectorAll("[data-door]").forEach((door) => {
    door.classList.toggle("is-on", Number(door.dataset.door) <= state.doors);
  });
}

function renderLines(quote) {
  const list = document.getElementById("receipt-lines");
  list.replaceChildren(
    ...quote.lines.map((line) => {
      const item = document.createElement("li");
      item.className = "receipt-line";
      const name = document.createElement("span");
      name.className = "receipt-line-name";
      name.textContent = line.label;
      const amount = document.createElement("span");
      amount.className = "receipt-line-amount";
      amount.textContent = lei(line.total);
      const meta = document.createElement("span");
      meta.className = "receipt-line-meta";
      meta.textContent = line.materials > 0
        ? `${quantityText(line)}. Manoperă ${lei(line.labor)}, materiale ${lei(line.materials)}.`
        : `${quantityText(line)}. ${line.detail}.`;
      item.append(name, amount, meta);
      return item;
    }),
  );
  document.getElementById("receipt-empty").hidden = quote.lines.length > 0;
}

function render() {
  const quote = computeQuote(readState());
  renderLines(quote);
  renderPlan(quote.state);

  const totalElement = document.getElementById("total");
  totalElement.textContent = lei(quote.total);
  document.getElementById("mobile-total-value").textContent = lei(quote.total);
  if (lastTotal !== null && lastTotal !== quote.total) {
    totalElement.classList.remove("is-updated");
    void totalElement.offsetWidth;
    totalElement.classList.add("is-updated");
  }
  lastTotal = quote.total;

  document.getElementById("total-meta").textContent = quote.total > 0
    ? `Aproximativ ${euro(quote.totalEur)}. Adică ${lei(quote.perSquareMeter)} pe m². Din care TVA ${lei(quote.vatIncluded)}.`
    : "";
  document.getElementById("days").textContent = quote.workingDays > 0 ? days(quote.workingDays) : "—";
  document.getElementById("penalty").textContent = quote.workingDays > 0 ? `îți plătim ${lei(quote.latePenaltyPerDay)} pe zi` : "—";
  document.getElementById("lock-price").disabled = quote.total === 0;
  return quote;
}

function renderStaticPrices() {
  const example = { area: 52, rooms: 2, baths: 1, doors: 4, tier: "standard" };
  const essential = computeQuote({ ...example, ...PRESETS.esential });
  const complete = computeQuote({ ...example, ...PRESETS.complet });
  document.querySelector('[data-hero="total"]').textContent = lei(essential.total);
  document.querySelector('[data-hero="days"]').textContent = `în ${days(essential.workingDays)}`;
  document.querySelector('[data-package="esential-total"]').textContent = lei(essential.total);
  document.querySelector('[data-package="esential-days"]').textContent = `Gata în ${days(essential.workingDays)}`;
  document.querySelector('[data-package="complet-total"]').textContent = lei(complete.total);
  document.querySelector('[data-package="complet-days"]').textContent = `Gata în ${days(complete.workingDays)}`;
  document.querySelector('[data-package="complet-days-note"]').textContent = `La 52 m² e gata în ${days(complete.workingDays)}.`;
  document.querySelector('[data-hero="pill-days"]').textContent = `Esențial gata în ${days(essential.workingDays)}`;
}

function setArea(value) {
  const area = Math.min(LIMITS.area.max, Math.max(LIMITS.area.min, Math.round(Number(value)) || LIMITS.area.min));
  areaNumber.value = area;
  areaRange.value = area;
}

areaRange.addEventListener("input", () => {
  areaNumber.value = areaRange.value;
  render();
});

areaNumber.addEventListener("input", () => {
  if (areaNumber.value !== "" && Number(areaNumber.value) >= LIMITS.area.min) areaRange.value = areaNumber.value;
  render();
});

areaNumber.addEventListener("change", () => {
  setArea(areaNumber.value);
  render();
});

form.addEventListener("click", (event) => {
  const button = event.target.closest("[data-step]");
  if (!button) return;
  const name = button.dataset.step;
  const limits = LIMITS[name];
  counters[name] = Math.min(limits.max, Math.max(limits.min, counters[name] + Number(button.dataset.delta)));
  if (name === "doors") doorsEditedByUser = true;
  if (name === "rooms" && !doorsEditedByUser) counters.doors = Math.min(LIMITS.doors.max, defaultDoors(counters.rooms));
  updateSteppers();
  render();
});

form.addEventListener("change", (event) => {
  if (event.target.name === "preset") {
    applyPreset(event.target.value);
  } else if (event.target.name !== "tier" && event.target.id !== "area") {
    setRadio("preset", matchingPreset(readState()));
  }
  render();
});

document.querySelectorAll("[data-preset]").forEach((button) => {
  button.addEventListener("click", () => {
    applyPreset(button.dataset.preset);
    render();
    document.getElementById("calculator").scrollIntoView();
  });
});

const dialog = document.getElementById("lock-dialog");
const lockForm = document.getElementById("lock-form");
const lockStatus = document.getElementById("lock-status");
const lockSubmit = document.getElementById("lock-submit");
const lockDone = document.getElementById("lock-done");

document.getElementById("lock-price").addEventListener("click", () => {
  const quote = computeQuote(readState());
  document.getElementById("lock-summary").textContent =
    `${numberFormat.format(quote.state.area)} m², ${lei(quote.total)} cu TVA, predare în ${days(quote.workingDays)}. Te sunăm ca să stabilim ziua măsurării.`;
  lockStatus.textContent = "";
  lockForm.hidden = false;
  lockDone.hidden = true;
  dialog.showModal();
});

document.getElementById("mobile-lock").addEventListener("click", () => document.getElementById("lock-price").click());
document.getElementById("lock-done-close").addEventListener("click", () => dialog.close());

document.getElementById("lock-cancel").addEventListener("click", () => dialog.close());

lockForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!lockForm.reportValidity()) return;
  if (lockForm.elements.botcheck.checked) return;
  const payload = buildLeadPayload({
    contact: {
      name: lockForm.elements.name.value.trim(),
      phone: lockForm.elements.phone.value.trim(),
      locality: lockForm.elements.locality.value.trim(),
    },
    quote: computeQuote(readState()),
    consentDate: new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Bucharest" }),
  });
  lockSubmit.disabled = true;
  lockStatus.textContent = "Se trimite…";
  let sent = false;
  try {
    sent = await sendLead(payload);
  } catch {
    sent = false;
  }
  lockSubmit.disabled = false;
  if (sent) {
    lockForm.reset();
    lockForm.hidden = true;
    lockDone.hidden = false;
    lockDone.focus();
  } else {
    lockStatus.textContent = "Cererea nu a plecat. Verifică internetul și încearcă din nou.";
  }
});

const navToggle = document.getElementById("nav-toggle");
const navLinks = document.getElementById("nav-links");
function setMenu(open) {
  navLinks.classList.toggle("is-open", open);
  navToggle.setAttribute("aria-expanded", String(open));
}
navToggle.addEventListener("click", () => setMenu(navToggle.getAttribute("aria-expanded") !== "true"));
navLinks.addEventListener("click", (event) => {
  if (event.target.closest("a")) setMenu(false);
});

if (window.matchMedia("(max-width: 700px)").matches) {
  document.querySelector(".receipt-breakdown").removeAttribute("open");
  const painList = document.querySelector(".pain-list");
  const painMore = document.getElementById("pain-more");
  painList.classList.add("is-collapsed");
  painMore.hidden = false;
  painMore.addEventListener("click", () => {
    painList.classList.remove("is-collapsed");
    painMore.hidden = true;
    const firstRevealed = painList.children[4];
    firstRevealed.tabIndex = -1;
    firstRevealed.focus();
  });
}

const mobileTotal = document.getElementById("mobile-total");
if ("IntersectionObserver" in window) {
  const controlsObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) mobileTotal.hidden = !entry.isIntersecting;
  });
  controlsObserver.observe(form);
}

for (const range of document.querySelectorAll(".compare-range")) {
  range.addEventListener("input", () => {
    range.parentElement.style.setProperty("--split", `${range.value}%`);
  });
}

const pains = document.querySelectorAll(".pain");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if ("IntersectionObserver" in window && !reducedMotion) {
  const strikeQueue = [];
  let strikeRunning = false;
  const strikeNext = () => {
    const pain = strikeQueue.shift();
    if (!pain) {
      strikeRunning = false;
      return;
    }
    strikeRunning = true;
    pain.querySelector(".pain-heard").addEventListener("transitionend", strikeNext, { once: true });
    pain.classList.add("is-visible");
  };
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        strikeQueue.push(entry.target);
        observer.unobserve(entry.target);
      }
    }
    strikeQueue.sort((first, second) => first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
    if (!strikeRunning) strikeNext();
  }, { threshold: 0.6 });
  pains.forEach((pain) => observer.observe(pain));
} else {
  pains.forEach((pain) => pain.classList.add("is-visible"));
}

updateSteppers();
renderStaticPrices();
render();
