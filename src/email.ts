import { verifyHeaders, dns, estimate, weights } from "./mail";
import { z } from "zod";
const el = (id: string) => document.getElementById(id) as HTMLInputElement;
const t = (f: string, e: string) =>
  document.documentElement.lang === "fr" ? f : e;
const email = el("address"),
  proof = el("proof"),
  subject = el("subject"),
  status = el("mailstatus"),
  domains = el("domains"),
  incidents = el("incidents");
const factors = [
  ...document.querySelectorAll<HTMLSelectElement>("#report select"),
];
let revision = 0,
  expiry = 0,
  scan = 0;
function reset() {
  revision++;
  scan++;
  expiry = 0;
  el("challenge").hidden = el("report").hidden = true;
  el("manual").hidden = false;
  proof.value = domains.value = "";
  el("compose").removeAttribute("href");
  for (const id of [
    "score",
    "basis",
    "subject",
    "priorities",
    "mailstatus",
    "incidents",
  ])
    el(id).replaceChildren();
  factors.forEach((x) => (x.value = "?"));
}
email.oninput = reset;
email.onkeydown = (e) => {
  if (e.key === "Enter") el("begin").click();
};
el("forget").onclick = () => {
  reset();
  email.value = "";
  email.focus();
};
el("begin").onclick = () => {
  reset();
  if (!email.reportValidity()) return;
  if (!/^[a-z0-9._+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email.value)) {
    status.textContent = t("Format non pris en charge.", "Unsupported format.");
    return;
  }
  expiry = Date.now() + 900000;
  subject.textContent = "DFT-" + crypto.randomUUID();
  el("compose").setAttribute(
    "href",
    "mailto:" +
      encodeURIComponent(email.value).replace("%40", "@") +
      "?subject=" +
      subject.textContent,
  );
  el("challenge").hidden = false;
};
function update() {
  const values = factors.map((x) => x.value),
    [low, high] = estimate(values);
  el("score").textContent = low === high ? String(low) : low + "–" + high;
  el("basis").textContent =
    values.filter((x) => x !== "?").length +
    t(" sur 5 renseignés", " of 5 answered") +
    " · " +
    new Date().toLocaleDateString(document.documentElement.lang);
  const plan = el("priorities");
  plan.replaceChildren();
  const add = (txt: string) => {
    const li = document.createElement("li");
    li.textContent = txt;
    plan.append(li);
  };
  for (const type of ["yes", "?"])
    factors.forEach((f, i) => {
      if (f.value !== type) return;
      const label = f.closest("label")!;
      add(
        type === "yes"
          ? "+" + weights[i] + " · " + label.dataset.action
          : t("À vérifier — ", "Check — ") +
              label.querySelector("span")!.textContent,
      );
    });
  if (!plan.children.length)
    add(
      t(
        "Aucun facteur signalé. Revoyez ce bilan après chaque alerte.",
        "No reported factors. Review this report after any alert.",
      ),
    );
}
for (const f of factors) f.onchange = update;
function show(verified: boolean) {
  revision++;
  expiry = 0;
  proof.value = "";
  subject.textContent = "";
  el("compose").removeAttribute("href");
  el("challenge").hidden = el("manual").hidden = true;
  status.textContent = verified
    ? t(
        "Envoi vérifié pour cette adresse par signature des en-têtes.",
        "Sending verified for this address via signed headers.",
      )
    : t(
        "Autoévaluation · adresse non vérifiée",
        "Self-assessment · unverified address",
      );
  el("report").hidden = false;
  update();
}
el("manual").onclick = () => show(false);
proof.onchange = async () => {
  const token = ++revision,
    f = proof.files?.[0];
  if (!f) return;
  proof.value = "";
  status.textContent = t("Contrôle de la signature…", "Checking signature…");
  try {
    if (!expiry || Date.now() > expiry || f.size > 5000000) throw Error();
    const buffer = new Uint8Array(await f.slice(0, 65536).arrayBuffer());
    if (token !== revision) return;
    const raw = Array.from(buffer, (c) => String.fromCharCode(c)).join("");
    if (!/\r?\n\r?\n/.test(raw)) throw Error();
    await verifyHeaders(raw, email.value, subject.textContent!, dns);
    if (token === revision && Date.now() <= expiry) show(true);
    else if (token === revision) throw Error();
  } catch {
    if (token === revision)
      status.textContent =
        Date.now() > expiry
          ? t(
              "Délai expiré. Préparez un nouveau message.",
              "Expired. Start a new verification.",
            )
          : t(
              "Vérification impossible. Vérifiez le message reçu, son objet et sa signature DKIM. Si le fournisseur ne signe pas ce message ou si le DNS est indisponible, utilisez l’autoévaluation.",
              "Unable to verify. Check the received message, subject and DKIM signature. If unsigned or DNS is unavailable, use self-assessment.",
            );
  }
};
domains.oninput = () => {
  scan++;
  incidents.textContent = "";
  factors[4].value = "?";
  update();
};
el("catalog").onclick = async () => {
  const token = ++scan;
  const normalize = (s: string) => s.toLowerCase().replace(/^www\./, "");
  const names = new Set(
    domains.value
      .split(/[,;\s]+/)
      .filter(Boolean)
      .map(normalize),
  );
  if (
    !names.size ||
    [...names].some((s) => !/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(s))
  ) {
    incidents.textContent = t(
      "Saisissez des domaines comme exemple.fr.",
      "Enter domains like example.org.",
    );
    return;
  }
  incidents.textContent = t("Comparaison locale…", "Comparing locally…");
  factors[4].value = "?";
  update();
  try {
    const r = await fetch("https://haveibeenpwned.com/api/v3/breaches", {
      credentials: "omit",
      signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) throw Error();
    const rows = z
      .array(
        z.object({
          Domain: z.string(),
          BreachDate: z.string(),
          Title: z.string(),
          IsVerified: z.boolean(),
          IsFabricated: z.boolean(),
        }),
      )
      .min(1)
      .parse(await r.json());
    if (token !== scan) return;
    const matches = rows
      .filter(
        (x) =>
          x.IsVerified && !x.IsFabricated && names.has(normalize(x.Domain)),
      )
      .sort((a, b) => b.BreachDate.localeCompare(a.BreachDate));
    incidents.textContent = [
      t("Incidents répertoriés", "Listed incidents") +
        " · " +
        matches.length +
        " · Have I Been Pwned",
      ...matches
        .slice(0, 40)
        .map((x) => x.BreachDate + " · " + x.Domain + " · " + x.Title),
    ].join("\n");
    factors[4].value = matches.length ? "yes" : "no";
    update();
  } catch {
    if (token === scan)
      incidents.textContent = t(
        "Catalogue indisponible. Le facteur reste inconnu.",
        "Catalog unavailable. Factor remains unknown.",
      );
  }
};
el("printmail").onclick = () => {
  document.body.classList.add("printmail");
  window.print();
  document.body.classList.remove("printmail");
};
window.addEventListener("pagehide", () => {
  reset();
  email.value = "";
});
