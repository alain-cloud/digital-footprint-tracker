import { compare } from "./core";
const input = (id: string) => document.getElementById(id) as HTMLInputElement;
const t = (f: string, e: string) =>
  document.documentElement.lang === "fr" ? f : e;
const tasks = [...document.querySelectorAll<HTMLInputElement>("#audit input")];
function progress() {
  const done = tasks.filter((x) => x.checked).length;
  document.querySelector("progress")!.value = done;
  input("count").textContent = done + " / " + tasks.length;
  try {
    if (done)
      localStorage.setItem(
        "dft.tasks",
        tasks.map((x) => Number(x.checked)).join(""),
      );
    else localStorage.removeItem("dft.tasks");
  } catch {}
}
tasks.forEach((box, i) => {
  try {
    box.checked = localStorage.getItem("dft.tasks")?.[i] === "1";
  } catch {}
  box.onchange = progress;
});
progress();
input("clear").onclick = () => {
  tasks.forEach((x) => (x.checked = false));
  progress();
};
const file = input("cv"),
  job = input("job"),
  analysis = input("analysis"),
  cert = input("cert"),
  expiry = input("expiry"),
  verdict = input("verdict");
let cv = "",
  version = 0;
function report() {
  if (!cv) return;
  const skills = compare(cv, []).map((x) => x.w);
  const lines = compare(job.value, [cv]).map(
    (x) =>
      x.w +
      (x.refs.length ? " ✓" : t(" — absent du texte", " — missing in text")),
  );
  const flags = [
    /@/.test(cv) && "email",
    /\+?\d[ \d().-]{8,}\d/.test(cv) && t("numéro", "number"),
  ].filter(Boolean);
  analysis.textContent = [
    t("Mots-clés", "Keywords") + " · " + (skills.join(", ") || "—"),
    ...lines,
    flags.length
      ? t(
          "À masquer avant publication si nécessaire",
          "Consider redacting before publication",
        ) +
        " · " +
        flags.join(", ")
      : "",
  ].join("\n");
}
job.oninput = report;
file.onchange = async () => {
  const token = ++version,
    f = file.files?.[0];
  cv = "";
  analysis.textContent = "";
  if (!f) return;
  try {
    if (f.size > 5000000) throw Error();
    analysis.textContent = t("Lecture…", "Reading…");
    let text = "";
    if (/\.txt$/i.test(f.name)) text = await f.text();
    else if (/\.pdf$/i.test(f.name)) {
      const pdf = await import("pdfjs-dist");
      pdf.GlobalWorkerOptions.workerSrc = (
        await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
      ).default;
      const task = pdf.getDocument({ data: await f.arrayBuffer() });
      try {
        const doc = await task.promise;
        for (
          let i = 1;
          i <= Math.min(doc.numPages, 10) && token === version;
          i++
        ) {
          const page = await doc.getPage(i);
          text +=
            " " +
            (await page.getTextContent()).items
              .map((x) => ("str" in x ? x.str : ""))
              .join(" ");
        }
      } finally {
        await task.destroy();
      }
    }
    if (!text.trim()) throw Error();
    if (token !== version) return;
    cv = text;
    report();
    const credential = text.match(
      /https:\/\/(?:www\.credly\.com\/badges|www\.credential\.net|learn\.microsoft\.com\/[^ ]+\/credentials|www\.coursera\.org\/verify)\/[\w/-]+/i,
    );
    if (credential) {
      cert.value = credential[0];
      check();
    }
  } catch {
    if (token === version)
      analysis.textContent = t(
        "Fichier illisible, trop grand ou sans texte.",
        "Unreadable, oversized or empty file.",
      );
  }
};
function check() {
  verdict.replaceChildren();
  try {
    const url = new URL(cert.value);
    if (
      !/^https:\/\/(?:www\.credly\.com\/badges|(?:www\.)?credential\.net|learn\.microsoft\.com\/.*credentials|www\.coursera\.org\/verify)\/[\w/-]+$/i.test(
        url.origin + url.pathname,
      ) ||
      url.username ||
      url.password
    )
      throw Error();
    const a = document.createElement("a");
    a.href = url.href;
    a.rel = "noreferrer";
    a.target = "_blank";
    a.textContent = url.host + " ↗";
    const days = expiry.value
      ? Math.round(
          (expiry.valueAsNumber -
            Date.parse(new Date().toISOString().slice(0, 10))) /
            86400000,
        )
      : null;
    verdict.append(
      a,
      " · " +
        (days === null
          ? t("Échéance inconnue", "Unknown expiry")
          : days < 0
            ? t("Date dépassée", "Past expiry")
            : days + t(" jours restants", " days remaining")),
    );
  } catch {
    if (cert.value)
      verdict.textContent = t("Lien non reconnu", "Unrecognized URL");
  }
}
cert.oninput = expiry.oninput = check;
input("erase").onclick = () => {
  version++;
  cv = file.value = job.value = cert.value = expiry.value = "";
  analysis.textContent = verdict.textContent = "";
};
