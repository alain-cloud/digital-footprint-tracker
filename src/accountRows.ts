import type { Finding, Site } from "./inbox";
const t = (f: string, e: string) =>
  document.documentElement.lang === "fr" ? f : e;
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
export function row(name: string, site?: Site, info?: string) {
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
export function renderFindings(list: HTMLElement, items: Finding[]) {
  list.replaceChildren();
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
}
