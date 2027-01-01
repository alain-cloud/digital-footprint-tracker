import { clearAccounts, forgetAccounts } from "./accounts";
import { showBreaches } from "./breaches";
import { estimate, weights } from "./mail";
import { z } from "zod";
const el = (id: string) => document.getElementById(id) as HTMLInputElement;
const t = (f: string, e: string) =>
  document.documentElement.lang === "fr" ? f : e;
const email = el("address"),
  status = el("mailstatus"),
  domains = el("domains"),
  incidents = el("incidents");
const factors = [
  ...document.querySelectorAll<HTMLSelectElement>("#report select"),
];
let revision = 0,
  scan = 0;
function reset() {
  revision++;
  scan++;
  el("report").hidden = true;
  domains.value = "";
  for (const id of [
    "leaks",
    "score",
    "basis",
    "priorities",
    "mailstatus",
    "incidents",
  ])
    el(id).replaceChildren();
  factors.forEach((x) => (x.value = "?"));
}
email.oninput = () => {
  reset();
  clearAccounts();
  el("localAddress").value = "";
};
email.onkeydown = (e) => {
  if (e.key === "Enter") el("begin").click();
};
el("forget").onclick = () => {
  reset();
  forgetAccounts();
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
  const address = email.value.trim();
  el("localAddress").value = address;
  const token = revision;
  el("report").hidden = false;
  update();
  status.textContent = t(
    "Recherche des fuites connues…",
    "Searching known breaches…",
  );
  domains.value = address.split("@")[1];
  el("catalog").click();
  void checkAddress(address, token);
};
async function checkAddress(address: string, token: number) {
  try {
    const response = await fetch(
      "https://api.xposedornot.com/v1/check-email/" +
        encodeURIComponent(address),
      {
        cache: "no-store",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      },
    );
    if (response.status === 429) throw Error("quota");
    if (!response.ok && response.status !== 404) throw Error();
    const data = await response.json();
    if (token !== revision) return;
    const none = data.Error === "Not found";
    const ids = none
      ? []
      : [
          ...new Set(
            z
              .array(z.array(z.string().trim().min(1)))
              .parse(data.breaches)
              .flat(),
          ),
        ];
    const count = ids.length;
    if (!none && !count) throw Error();
    status.textContent =
      "XposedOrNot · " +
      (count
        ? t(
            "Nombre de fuites signalées pour cette adresse : ",
            "Reported breaches for this email: ",
          ) + count
        : t(
            "Aucune fuite répertoriée pour cette adresse dans cette source. La couverture est partielle.",
            "No breach listed for this address in this source. Coverage is partial.",
          ));
    factors[0].value = count ? "yes" : "no";
    update();
    if (count) void showBreaches(ids, () => revision === token);
  } catch (err) {
    if (token !== revision) return;
    status.textContent =
      err instanceof Error && err.message === "quota"
        ? t(
            "Quota XposedOrNot atteint. Réessayez plus tard.",
            "XposedOrNot limit reached. Try later.",
          )
        : t(
            "XposedOrNot indisponible. Exposition de l’adresse inconnue.",
            "XposedOrNot unavailable. Email exposure unknown.",
          );
  }
}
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
  forgetAccounts();
  email.value = "";
});
