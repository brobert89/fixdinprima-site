export const LEAD_ENDPOINT = "https://api.web3forms.com/submit";
export const LEAD_ACCESS_KEY = "";
export const LEAD_TIMEOUT_MILLISECONDS = 15000;

const numberFormat = new Intl.NumberFormat("ro-RO");

function lei(value) {
  return `${numberFormat.format(value)} lei`;
}

export function buildLeadPayload({ accessKey, contact, quote, consentDate }) {
  const { state } = quote;
  const works = quote.lines.map((line) => `${line.label} (${line.detail}): ${lei(line.total)}`).join("\n");
  return {
    access_key: accessKey,
    subject: `Cerere de măsurare: ${contact.name}, ${contact.locality}, ${lei(quote.total)}`,
    from_name: "Site fixrenovari.ro",
    Nume: contact.name,
    Telefon: contact.phone,
    Localitate: contact.locality,
    Apartament: `${state.area} m², ${state.rooms} camere, ${state.baths === 1 ? "1 baie" : `${state.baths} băi`}, ${state.doors} uși`,
    Materiale: state.tier === "plus" ? "Plus" : "Standard",
    "Total cu TVA": lei(quote.total),
    "Din care manoperă": lei(quote.labor),
    Predare: `${quote.workingDays} zile lucrătoare`,
    "Lucrări": works,
    "Acord prelucrare date": `da, ${consentDate}`,
  };
}

export async function sendLead(payload, fetchImplementation = fetch) {
  const response = await fetchImplementation(LEAD_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(LEAD_TIMEOUT_MILLISECONDS),
  });
  const result = await response.json().catch(() => ({}));
  return response.ok && result.success === true;
}
