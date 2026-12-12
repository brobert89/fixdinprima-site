export const VAT_RATE = 0.21;
export const EUR_RATE = 5.3;
export const WALL_FACTOR = 3.5;
export const PLUS_MATERIALS_FACTOR = 1.35;
export const CREW_SIZE = 3;

export const LIMITS = {
  area: { min: 25, max: 150 },
  rooms: { min: 1, max: 5 },
  baths: { min: 1, max: 2 },
  doors: { min: 0, max: 10 },
};

export const OPTIONS = {
  walls: {
    none: null,
    vopsea: { label: "Pereți și tavane", detail: "Reparații locale, amorsă, două straturi de lavabil", unit: "m²", labor: 30, materials: 11, manDays: 0.03 },
    glet: { label: "Pereți și tavane", detail: "Glet complet, șlefuire, amorsă, două straturi de lavabil", unit: "m²", labor: 50, materials: 18, manDays: 0.06 },
  },
  floors: {
    none: null,
    spc: { label: "Pardoseli", detail: "SPC rezistent la apă, montat peste pardoseala existentă, plinte", unit: "m²", labor: 50, materials: 70, manDays: 0.04 },
    complet: { label: "Pardoseli", detail: "Șapă nouă, SPC în camere, gresie în bucătărie și hol, plinte", unit: "m²", labor: 112, materials: 105, manDays: 0.12 },
  },
  bath: {
    none: null,
    esential: { label: "Baie", detail: "Obiecte sanitare noi, faianță în zona de duș, gresie, baterii", unit: "baie", labor: 4800, materials: 5500, manDays: 3 },
    complet: { label: "Baie", detail: "Desfacere completă, țevi noi, hidroizolație, faianță integral, obiecte noi", unit: "baie", labor: 10500, materials: 8500, manDays: 7 },
  },
  electric: {
    none: null,
    aparataj: { label: "Electrice", detail: "Prize și întrerupătoare noi, tablou electric nou cu siguranțe diferențiale", unit: "m²", labor: 60, materials: 29, manDays: 0.04 },
    nou: { label: "Electrice", detail: "Instalație nouă din cupru, circuite separate, tablou nou, aparataj", unit: "m²", labor: 200, materials: 85, manDays: 0.17 },
  },
};

export const KITCHEN_PIPES = { label: "Instalații bucătărie", detail: "Țevi de apă și scurgeri noi, racorduri pentru chiuvetă și mașini", unit: "bucătărie", labor: 2500, materials: 1500, manDays: 2 };
export const DOOR = { label: "Uși interioare", detail: "Ușă cu toc și feronerie, montată și reglată", unit: "buc", labor: 450, materials: 1000, manDays: 0.5 };
export const PREPARATION = { label: "Pregătire și moloz", detail: "Protecție, desfaceri, evacuare moloz cu container", unit: "m²", labor: 45, materials: 25, manDays: 0.04 };
export const MANAGEMENT = { label: "Șef de proiect, curățenie, garanție 3 ani", detail: "Un singur om de contact, raport foto săptămânal, curățenie la predare", unit: "m²", labor: 120, materials: 0, manDays: 0 };

export const PRESETS = {
  esential: { walls: "vopsea", floors: "spc", bath: "esential", electric: "aparataj", kitchenPipes: false },
  complet: { walls: "glet", floors: "complet", bath: "complet", electric: "nou", kitchenPipes: true },
};

export function defaultDoors(rooms) {
  return rooms + 2;
}

function clampInteger(value, { min, max }) {
  const number = Math.round(Number(value));
  if (!Number.isFinite(number)) return min;
  return Math.min(max, Math.max(min, number));
}

export function normalizeState(state) {
  const rooms = clampInteger(state.rooms, LIMITS.rooms);
  const pick = (group, value) => (value in OPTIONS[group] ? value : "none");
  return {
    area: clampInteger(state.area, LIMITS.area),
    rooms,
    baths: clampInteger(state.baths, LIMITS.baths),
    doors: clampInteger(state.doors ?? defaultDoors(rooms), LIMITS.doors),
    walls: pick("walls", state.walls),
    floors: pick("floors", state.floors),
    bath: pick("bath", state.bath),
    electric: pick("electric", state.electric),
    kitchenPipes: Boolean(state.kitchenPipes),
    tier: state.tier === "plus" ? "plus" : "standard",
  };
}

function buildLine(id, item, quantity, tier) {
  const materialsFactor = tier === "plus" ? PLUS_MATERIALS_FACTOR : 1;
  const labor = Math.round(item.labor * quantity);
  const materials = Math.round(item.materials * quantity * materialsFactor);
  return {
    id,
    label: item.label,
    detail: item.detail,
    quantity,
    unit: item.unit,
    labor,
    materials,
    total: labor + materials,
    manDays: item.manDays * quantity,
  };
}

export function computeQuote(rawState) {
  const state = normalizeState(rawState);
  const wallArea = Math.round(state.area * WALL_FACTOR);
  const lines = [];

  if (OPTIONS.walls[state.walls]) lines.push(buildLine("walls", OPTIONS.walls[state.walls], wallArea, state.tier));
  if (OPTIONS.floors[state.floors]) lines.push(buildLine("floors", OPTIONS.floors[state.floors], state.area, state.tier));
  if (OPTIONS.bath[state.bath]) lines.push(buildLine("bath", OPTIONS.bath[state.bath], state.baths, state.tier));
  if (OPTIONS.electric[state.electric]) lines.push(buildLine("electric", OPTIONS.electric[state.electric], state.area, state.tier));
  if (state.kitchenPipes) lines.push(buildLine("kitchen", KITCHEN_PIPES, 1, state.tier));
  if (state.doors > 0) lines.push(buildLine("doors", DOOR, state.doors, state.tier));

  if (lines.length > 0) {
    lines.unshift(buildLine("preparation", PREPARATION, state.area, state.tier));
    lines.push(buildLine("management", MANAGEMENT, state.area, state.tier));
  }

  const labor = lines.reduce((sum, line) => sum + line.labor, 0);
  const materials = lines.reduce((sum, line) => sum + line.materials, 0);
  const total = labor + materials;
  const vatIncluded = Math.round((total * VAT_RATE) / (1 + VAT_RATE));
  const manDays = lines.reduce((sum, line) => sum + line.manDays, 0);
  const dryingDays = (state.walls !== "none" ? 2 : 0) + (state.floors === "complet" ? 3 : 0);
  const workingDays = lines.length === 0 ? 0 : Math.max(5, Math.ceil(Math.round(manDays * 100) / 100 / CREW_SIZE) + dryingDays);
  const latePenaltyPerDay = Math.round(labor * 0.005);

  return {
    state,
    wallArea,
    lines,
    labor,
    materials,
    total,
    vatIncluded,
    workingDays,
    latePenaltyPerDay,
    totalEur: Math.round(total / EUR_RATE / 10) * 10,
    perSquareMeter: lines.length === 0 ? 0 : Math.round(total / state.area),
  };
}
