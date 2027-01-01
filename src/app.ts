import { z } from "zod";
import { parse, compare } from "./core";
const $ = <T extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector<T>(s)!;
const t = (f: string, e: string) =>
  document.documentElement.lang === "fr" ? f : e;
const base = document.body.dataset.base!;
if ("serviceWorker" in navigator)
  navigator.serviceWorker.register(base + "sw.js").catch(() => {});
$("#theme").onclick = () => document.body.classList.toggle("dark");
const q = $<HTMLInputElement>("#q"),
  status = $("#status"),
  results = $("#results"),
  list = $("#list"),
  graph = $("#graph"),
  filter = $<HTMLSelectElement>("select"),
  slider = $<HTMLInputElement>("[type=range]"),
  offer = $<HTMLTextAreaElement>("textarea");
const schema = z.object({
  source: z.enum(["GitHub", "DEV", "Crossref"]),
  title: z.string().min(1).max(1000),
  url: z
    .url()
    .refine((u) => /^https:\/\/(github\.com|dev\.to|doi\.org)\//.test(u)),
  year: z.number().int().optional(),
  checked: z.string(),
  confidence: z.literal("unverified"),
});
type Row = z.infer<typeof schema>;
let mode = 0,
  all: Row[] = [],
  visible: Row[] = [],
  generation = 0,
  cy: import("cytoscape").Core | undefined;
function reset() {
  generation++;
  results.hidden = true;
  status.textContent = "";
  all = [];
  visible = [];
  list.replaceChildren();
  cy?.destroy();
  graph.hidden = true;
  offer.value = "";
}
const modes = document.querySelectorAll<HTMLButtonElement>("#modes button");
function choose(i: number) {
  reset();
  mode = i;
  q.value = "";
  modes.forEach((b, j) => b.setAttribute("aria-pressed", String(i === j)));
  q.placeholder = [
    t("Nom, @pseudo ou URL GitHub…", "Name, @username or GitHub URL…"),
    t("Votre @pseudo…", "Your @username…"),
    "https://github.com/…",
  ][i]!;
  $("#hint").textContent = [
    t(
      "Nom → GitHub et Crossref · @pseudo → GitHub et DEV · URL de profil → GitHub",
      "Name → GitHub and Crossref · @username → GitHub and DEV · Profile URL → GitHub",
    ),
    t(
      "Votre @pseudo sera envoyé à GitHub et DEV. Vérifiez les informations visibles.",
      "Your @username goes to GitHub and DEV. Review your public information.",
    ),
    t(
      "Avec consentement uniquement. Vérifiez les dépôts publics du profil GitHub fourni.",
      "With consent only. Review public repositories of the supplied GitHub profile.",
    ),
  ][i]!;
}
modes.forEach(
  (b, i) =>
    (b.onclick = () => {
      choose(i);
      q.focus();
    }),
);
choose(0);
async function get(url: string) {
  const r = await fetch(url, {
    credentials: "omit",
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw Error(String(r.status));
  return r.json();
}
const user = z.object({ login: z.string(), html_url: z.string() });
const repo = z.object({
  full_name: z.string(),
  html_url: z.string(),
  created_at: z.string(),
  language: z.string().nullable(),
});
const dev = z.object({
  title: z.string(),
  url: z.string(),
  published_at: z.string(),
});
const work = z.object({
  title: z.array(z.string()).optional(),
  DOI: z.string(),
  published: z
    .object({ "date-parts": z.array(z.array(z.number())) })
    .optional(),
});
$("form").onsubmit = async (e) => {
  e.preventDefault();
  reset();
  const request = generation,
    query = parse(q.value, mode);
  if (
    !query ||
    (mode === 1 && query.type !== "handle") ||
    (mode === 2 && query.type !== "profile")
  ) {
    status.textContent = t(
      "Saisie invalide. Suivez le format indiqué sous le champ.",
      "Invalid input. Follow the format below the field.",
    );
    return;
  }
  const name = encodeURIComponent(query.name),
    gh = "https://api.github.com/",
    checked = new Date().toISOString();
  const row = (
    source: Row["source"],
    title: string,
    url: string,
    year?: number,
  ) =>
    schema.parse({
      source,
      title,
      url,
      year,
      checked,
      confidence: "unverified",
    });
  const jobs: Record<string, Promise<Row[]>> = {};
  if (query.type === "name") {
    jobs.GitHub = get(
      gh + "search/users?per_page=8&q=" + name + "+in:fullname,login",
    ).then((d) =>
      z
        .array(user)
        .parse(d.items)
        .map((u) => row("GitHub", u.login, u.html_url)),
    );
    jobs.Crossref = get(
      "https://api.crossref.org/works?rows=8&query.author=" + name,
    ).then((d) =>
      z
        .array(work)
        .parse(d.message.items)
        .map((x) =>
          row(
            "Crossref",
            x.title?.[0] || x.DOI,
            "https://doi.org/" + x.DOI,
            x.published?.["date-parts"][0]?.[0],
          ),
        ),
    );
  } else {
    jobs.GitHub = get(
      gh + "users/" + name + "/repos?sort=updated&per_page=15",
    ).then((d) =>
      z
        .array(repo)
        .parse(d)
        .map((x) =>
          row(
            "GitHub",
            x.full_name + " · " + (x.language || "—"),
            x.html_url,
            Number(x.created_at.slice(0, 4)),
          ),
        ),
    );
    if (query.type === "handle")
      jobs.DEV = get(
        "https://dev.to/api/articles?per_page=10&username=" + name,
      ).then((d) =>
        z
          .array(dev)
          .parse(d)
          .map((x) =>
            row("DEV", x.title, x.url, Number(x.published_at.slice(0, 4))),
          ),
      );
  }
  status.textContent = t("Recherche en cours…", "Searching…");
  const responses = await Promise.allSettled(Object.values(jobs));
  if (request !== generation) return;
  status.textContent = responses
    .map((r, i) => {
      if (r.status === "fulfilled") all.push(...r.value);
      return (
        Object.keys(jobs)[i] +
        " · " +
        (r.status === "fulfilled"
          ? r.value.length
          : t("indisponible", "unavailable"))
      );
    })
    .join("   /   ");
  if (!all.length) return;
  results.hidden = false;
  $("#coverage").textContent =
    t(
      "Identités non vérifiées. Consultez chaque source avant attribution. Consultation du ",
      "Unverified identities. Check each source before attribution. Retrieved ",
    ) + checked.slice(0, 10);
  filter.replaceChildren(
    new Option(t("Toutes les sources", "All sources"), ""),
    ...[...new Set(all.map((r) => r.source))].map((s) => new Option(s, s)),
  );
  const years = all.flatMap((x) => (x.year ? [x.year] : []));
  $("#years").hidden = !years.length;
  if (years.length) {
    slider.min = String(Math.min(...years));
    slider.max = String(Math.max(...years) + 1);
    slider.value = slider.max;
  }
  render();
  status.scrollIntoView({ block: "start" });
};
function match() {
  $("#comparison").textContent =
    compare(
      offer.value,
      visible.map((x) => x.title),
    )
      .map(
        ({ w, refs }) =>
          w +
          " → " +
          (refs.join(", ") || t("absent des titres", "missing from titles")),
      )
      .join(" · ") ||
    t(
      "Recherche locale de mots-clés techniques dans les titres et langages affichés.",
      "Local technical keyword search in visible titles and languages.",
    );
}
function render() {
  const limit =
    $("#years").hidden || slider.value === slider.max
      ? Infinity
      : Number(slider.value);
  $("output").textContent = isFinite(limit) ? String(limit) : t("Tout", "All");
  visible = all.filter(
    (x) =>
      (!filter.value || x.source === filter.value) &&
      (x.year ?? Infinity) <= limit,
  );
  list.replaceChildren(
    ...visible.map((x, i) => {
      const item = document.createElement("article"),
        a = document.createElement("a"),
        div = document.createElement("div"),
        detail = document.createElement("small");
      a.href = x.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = i + 1 + ". " + x.title + " ↗";
      detail.textContent =
        x.source + " · " + (x.year || t("Sans date", "Undated"));
      div.append(a, detail);
      item.append(div);
      return item;
    }),
  );
  if (!visible.length)
    list.textContent = t(
      "Aucun résultat avec ces filtres",
      "No matching results",
    );
  match();
  if (!graph.hidden) draw();
}
offer.oninput = match;
filter.onchange = render;
slider.oninput = render;
async function draw() {
  const { default: cytoscape } = await import("cytoscape");
  if (graph.hidden) return;
  cy?.destroy();
  cy = cytoscape({
    container: graph,
    elements: [
      ...[...new Set(visible.map((x) => x.source))].map((id) => ({
        data: { id },
      })),
      ...visible.flatMap((x, i) => [
        { data: { id: String(i + 1) } },
        { data: { source: x.source, target: String(i + 1) } },
      ]),
    ],
    style: [
      {
        selector: "node",
        style: {
          label: "data(id)",
          "text-valign": "center",
          color: "white",
          "background-color": "#006954",
        },
      },
    ],
    layout: { name: "circle" },
  });
  cy.nodes()
    .filter((n) => isNaN(Number(n.id())))
    .style({ width: 75, height: 75 });
  cy.fit(cy.elements(), 30);
}
$("#network").onclick = () => {
  graph.hidden = !graph.hidden;
  if (!graph.hidden) draw();
};
function save(blob: Blob, ext: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "references." + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
$("#json").onclick = () =>
  save(
    new Blob([JSON.stringify(visible, null, 2)], { type: "application/json" }),
    "json",
  );
$("#pdf").onclick = async () => {
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  let page = pdf.addPage(),
    y = 800;
  for (const line of [
    t(
      "Références - identités non vérifiées",
      "References - unverified identities",
    ),
    ...visible.flatMap((x) => [
      x.source + " / " + (x.year || "-") + " / " + x.title,
      x.url,
      x.checked,
    ]),
  ]) {
    for (const chunk of line.replace(/[^ -~À-ÿ]/g, "?").match(/.{1,78}/g) ||
      []) {
      if (y < 45) {
        page = pdf.addPage();
        y = 800;
      }
      page.drawText(chunk, { x: 35, y, size: 10 });
      y -= 15;
    }
    y -= 6;
  }
  save(
    new Blob([new Uint8Array(await pdf.save())], { type: "application/pdf" }),
    "pdf",
  );
};
$("#csv").onclick = () => {
  const rows = visible.map((x) =>
    [x.source, x.title, x.year || "", x.url, x.checked, x.confidence]
      .map((cell) => {
        const value = String(cell).replaceAll('"', '""');
        return '"' + (/^\s*[=+@-]/.test(value) ? "'" : "") + value + '"';
      })
      .join(","),
  );
  save(
    new Blob(
      [
        "\ufeffsource,title,year,url,checked,confidence\r\n" +
          rows.join("\r\n"),
      ],
      { type: "text/csv;charset=utf-8" },
    ),
    "csv",
  );
};
const help = $<HTMLInputElement>("#help");
help.oninput = async () => {
  const term = help.value.trim(),
    out = $("#found");
  out.textContent = "";
  if (!term) return;
  try {
    const path = base + "pagefind/pagefind.js";
    const index = await import(/* @vite-ignore */ path);
    const result = await index.search(term);
    const data = await result.results[0]?.data();
    if (term === help.value.trim())
      out.textContent = data
        ? data.excerpt.replace(/<[^>]*>/g, "")
        : t("Aucun passage trouvé", "No match");
  } catch {
    out.textContent = t("Index indisponible", "Index unavailable");
  }
};
