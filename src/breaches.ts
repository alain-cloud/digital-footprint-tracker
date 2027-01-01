import { z } from "zod";
const catalog = "https://api.xposedornot.com/v1/breaches";
const item = z.object({
  breachID: z.string().min(1),
  domain: z.string().nullish(),
  breachedDate: z.string().nullish(),
  verified: z.boolean().optional(),
  sensitive: z.boolean().optional(),
  searchable: z.boolean().optional(),
  exposedData: z.array(z.string()).nullish(),
});
type Incident = z.infer<typeof item>;
const fr = document.documentElement.lang === "fr";
const t = (a: string, b: string) => (fr ? a : b);
const translations: Record<string, string> = {
  "Email addresses": "Adresses e-mail",
  Names: "Noms",
  Usernames: "Pseudonymes",
  Passwords: "Mots de passe",
  "Dates of birth": "Dates de naissance",
  "Phone numbers": "Numéros de téléphone",
  "Physical addresses": "Adresses postales",
  "IP addresses": "Adresses IP",
  Genders: "Genre",
  "Places of birth": "Lieux de naissance",
  Employers: "Employeurs",
  "Job titles": "Postes occupés",
  "Bank account numbers": "Numéros de comptes bancaires",
  "Government issued IDs": "Identifiants administratifs",
  "National IDs": "Identifiants nationaux",
  "Credit cards": "Cartes bancaires",
  Purchases: "Achats",
  "Geographic locations": "Localisations",
  "Financial transactions": "Transactions financières",
  "Partial credit card data": "Données partielles de carte bancaire",
  "Passport numbers": "Numéros de passeport",
  "Device information": "Informations sur les appareils",
  "Display names": "Noms affichés",
  "Social media profiles": "Profils sociaux",
  "Personal health data": "Données de santé",
  "Security questions and answers": "Questions et réponses de sécurité",
};
function advice(fields: string[]) {
  const data = fields.join(" ").toLowerCase();
  const actions: string[] = [];
  if (/password|passcode|credential|security question|pin code/.test(data))
    actions.push(
      t(
        "Remplacez le mot de passe de ce compte et de ceux qui le réutilisent. Activez la double authentification.",
        "Change this password everywhere you reused it and enable two-factor authentication.",
      ),
    );
  if (/token|session|cookie|api key/.test(data))
    actions.push(
      t(
        "Fermez les sessions ouvertes et révoquez les clés ou jetons concernés.",
        "Sign out of all sessions and revoke affected keys or tokens.",
      ),
    );
  if (/card|bank|financial|payment|iban/.test(data))
    actions.push(
      t(
        "Contrôlez vos opérations et contactez votre banque par son canal habituel en cas d’anomalie.",
        "Review transactions and contact your bank through its usual channel about suspicious activity.",
      ),
    );
  if (
    /passport|national id|government|social security|licen[cs]e|identity/.test(
      data,
    )
  )
    actions.push(
      t(
        "Contactez l’organisme émetteur du document pour connaître les démarches contre l’usurpation d’identité.",
        "Ask the document issuer how to protect against identity theft.",
      ),
    );
  if (/phone|mobile/.test(data))
    actions.push(
      t(
        "Méfiez-vous des appels et SMS prétendant venir de ce service. Ne communiquez aucun code.",
        "Watch for calls and texts impersonating this service. Never share login codes.",
      ),
    );
  if (!actions.length || /email/.test(data))
    actions.push(
      t(
        "Consultez les alertes dans l’application officielle du service sans suivre les liens reçus par e-mail.",
        "Review alerts in the official app instead of following email links.",
      ),
    );
  return actions;
}
function node<K extends keyof HTMLElementTagNameMap>(tag: K, text = "") {
  const e = document.createElement(tag);
  e.textContent = text;
  return e;
}
function dateOf(date?: string | null) {
  const s = date?.slice(0, 10);
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s) || !Number.isFinite(Date.parse(s)))
    return "";
  return new Date(s).toLocaleDateString(fr ? "fr-FR" : "en-US", {
    dateStyle: "long",
    timeZone: "UTC",
  });
}
function card(id: string, x: Incident | undefined) {
  const box = node("section");
  box.className = "leak";
  const date = dateOf(x?.breachedDate);
  box.append(
    node("h4", id),
    node(
      "small",
      (x?.domain || t("Domaine inconnu", "Unknown domain")) +
        " · " +
        (date || t("Date inconnue", "Unknown date")),
    ),
  );
  if (x?.verified === false)
    box.append(
      node("strong", t("Incident non confirmé", "Unconfirmed incident")),
    );
  const fields = [...new Set(x?.exposedData || [])];
  const tags = node("div");
  for (const field of fields)
    tags.append(node("span", fr ? translations[field] || field : field));
  if (!fields.length)
    tags.append(
      node("small", t("Catégories non renseignées", "No categories available")),
    );
  const actions = node("ol");
  for (const action of advice(fields)) actions.append(node("li", action));
  box.append(
    tags,
    node("b", t("Actions recommandées", "Recommended actions")),
    actions,
  );
  if (x) {
    const link = node(
      "a",
      t("Source · XposedOrNot ↗", "Source · XposedOrNot ↗"),
    );
    link.href = catalog + "?breach_id=" + encodeURIComponent(id);
    link.target = "_blank";
    link.rel = "noreferrer";
    box.append(link);
  }
  return box;
}
export async function showBreaches(ids: string[], current: () => boolean) {
  const root = document.getElementById("leaks")!;
  root.textContent = t("Chargement des fiches…", "Loading incident details…");
  let failed = false;
  const byId = new Map<string, Incident>();
  try {
    const r = await fetch(catalog, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) throw Error();
    const rows = z
      .array(z.unknown())
      .min(1)
      .parse((await r.json()).exposedBreaches);
    for (const raw of rows) {
      const parsed = item.safeParse(raw);
      if (parsed.success) byId.set(parsed.data.breachID, parsed.data);
    }
    if (!byId.size) throw Error();
  } catch {
    failed = true;
  }
  if (!current()) return;
  root.replaceChildren(
    node(
      "h3",
      t("Fuites associées à cette adresse", "Breaches linked to this email"),
    ),
    node(
      "p",
      t(
        "Dates et catégories selon XposedOrNot. Chaque fiche décrit l’incident dans son ensemble. Certaines données peuvent ne pas vous concerner.",
        "Dates and categories from XposedOrNot describe each incident as a whole. Some fields may not apply to you.",
      ),
    ),
  );
  if (failed)
    root.append(
      node(
        "p",
        t(
          "Catalogue indisponible. Les détails et dates restent inconnus.",
          "Catalog unavailable. Details and dates remain unknown.",
        ),
      ),
    );
  const sorted = ids
    .slice()
    .sort((a, b) =>
      (byId.get(b)?.breachedDate || "").localeCompare(
        byId.get(a)?.breachedDate || "",
      ),
    );
  let restricted = 0;
  for (const id of sorted) {
    const x = byId.get(id);
    if (x?.sensitive || x?.searchable === false) {
      restricted++;
      continue;
    }
    root.append(card(id, x));
  }
  if (restricted)
    root.append(
      node(
        "p",
        restricted +
          t(" fiche(s) à diffusion restreinte.", " restricted record(s)."),
      ),
    );
}
