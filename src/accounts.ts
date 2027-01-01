import { row, renderFindings } from "./accountRows";
import type { Finding, Site } from "./inbox";
const t = (f: string, e: string) =>
  document.documentElement.lang === "fr" ? f : e;
const input = (id: string) => document.getElementById(id) as HTMLInputElement;
const files = input("mailfiles"),
  address = input("localAddress"),
  status = input("accountStatus"),
  list = input("accounts"),
  lookup = input("lookup");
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
      renderFindings(list, items);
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
