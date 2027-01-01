import type { Finding, Site } from "./inbox";
const t = (f: string, e: string) =>
  document.documentElement.lang === "fr" ? f : e;
const input = (id: string) => document.getElementById(id) as HTMLInputElement;
const files = input("mailfiles"),
  address = input("localAddress"),
  status = input("accountStatus"),
  list = input("accounts"),
  lookup = input("lookup");
const labels: Record<string, string> = {
  created: t("Création de compte", "Account creation"),
  closed: t("Fermeture signalée", "Closure indicated"),
  signup: t("Bienvenue ou activation", "Welcome or activation"),
  security: t("Alerte de sécurité", "Security notification"),
  billing: t("Abonnement ou facture", "Subscription or invoice"),
  reset: t("Réinitialisation demandée", "Reset requested"),
};
const node = (tag: string, text: string) => {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
};
let worker: Worker | undefined,
  revision = 0,
  sites: Site[] = [];
async function directory() {
  if (sites.length) return sites;
  const res = await fetch(document.body.dataset.base + "removal.json", {
    credentials: "omit",
  });
  if (!res.ok) throw Error();
  sites = await res.json();
  return sites;
}
function row(name: string, site?: Site, info?: string) {
  const box = node("section", "");
  box.className = "account";
  const description = node("div", "");
  description.append(node("strong", name));
  if (info) description.append(node("small", info));
  const blocked = site?.difficulty === "impossible";
  const limited = site?.difficulty === "limited";
  if (blocked || limited)
    description.append(
      node(
        "small",
        blocked
          ? t(
              "Suppression indisponible selon le répertoire",
              "Deletion listed as unavailable",
            )
          : t("Suppression limitée", "Limited deletion"),
      ),
    );
  const link = document.createElement("a");
  link.href = site?.url || "https://justdeleteme.xyz/";
  link.textContent =
    (!site?.url
      ? t("Rechercher une procédure", "Find instructions")
      : blocked || limited
        ? t("Voir les conditions", "See limitations")
        : t("Procédure de suppression", "Deletion instructions")) + " ↗";
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  description.append(node("small", new URL(link.href).hostname));
  box.append(description, link);
  return box;
}
export function clearAccounts() {
  revision++;
  worker?.terminate();
  worker = undefined;
  files.value = "";
  status.textContent = "";
  list.replaceChildren();
}
address.oninput = clearAccounts;
export function forgetAccounts() {
  clearAccounts();
  address.value = lookup.value = "";
  input("manualSites").replaceChildren();
}
input("clearAccounts").onclick = forgetAccounts;
files.onchange = async () => {
  const selected = Array.from(files.files || []);
  clearAccounts();
  if (!selected.length) return;
  if (!address.value || !address.reportValidity()) {
    address.focus();
    status.textContent = t(
      "Saisissez votre adresse puis choisissez vos fichiers.",
      "Enter your email before choosing files.",
    );
    return;
  }
  const token = revision;
  status.textContent = t("Analyse locale en cours…", "Analyzing locally…");
  try {
    const index = await directory();
    if (token !== revision) return;
    const task = new Worker(new URL("./inbox.worker.ts", import.meta.url), {
      type: "module",
    });
    worker = task;
    task.onerror = () => {
      if (token === revision)
        status.textContent = t("Analyse interrompue.", "Scan interrupted.");
    };
    task.onmessage = ({ data }) => {
      if (token !== revision) return;
      const items: Finding[] = data.items;
      if (!items) {
        status.textContent = data.done + " / " + selected.length;
        return;
      }
      task.terminate();
      status.textContent =
        items.length +
        t(
          " services repérés · fichiers non lus : ",
          " potential services · unread files: ",
        ) +
        data.errors;
      if (!items.length)
        status.textContent += t(
          " Vérifiez l’adresse, la langue et le format des messages.",
          " Check address, language and file format.",
        );
      for (const item of items.sort((a, b) => b.last.localeCompare(a.last))) {
        const detail = [
          item.domain,
          item.count + t(" message(s)", " message(s)"),
          item.last,
          ...item.reasons.map((x) => labels[x]),
        ]
          .filter(Boolean)
          .join(" · ");
        list.append(row(item.site?.name || item.domain, item.site, detail));
      }
    };
    task.postMessage({
      files: selected,
      sites: index,
      address: address.value.trim(),
    });
  } catch {
    if (token === revision)
      status.textContent = t(
        "Impossible de charger le répertoire.",
        "Directory unavailable.",
      );
  }
};
lookup.oninput = async () => {
  const q = lookup.value.trim().toLowerCase(),
    out = input("manualSites");
  out.replaceChildren();
  if (q.length < 2) return;
  try {
    const index = await directory();
    if (lookup.value.trim().toLowerCase() !== q) return;
    const found = index
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.domains.some((d) => d.includes(q)),
      )
      .slice(0, 12);
    if (!found.length)
      out.textContent = t("Aucune fiche trouvée.", "No entry found.");
    for (const s of found) out.append(row(s.name, s));
  } catch {
    out.textContent = t("Répertoire indisponible.", "Directory unavailable.");
  }
};
