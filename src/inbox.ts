export type Site = {
  name: string;
  domains: string[];
  url: string;
  difficulty: string;
};
export type Finding = {
  domain: string;
  site?: Site;
  reasons: string[];
  count: number;
  last: string;
};
function decode(value: string) {
  return value
    .replace(/(\?=)\s+(?==\?)/g, "$1")
    .replace(
      /=\?([^?]+)\?([bq])\?([^?]*)\?=/gi,
      (_, charset, encoding, data) => {
        try {
          const raw =
            encoding.toLowerCase() === "b"
              ? atob(data)
              : data
                  .replace(/_/g, " ")
                  .replace(/=([\da-f]{2})/gi, (_: string, h: string) =>
                    String.fromCharCode(parseInt(h, 16)),
                  );
          return new TextDecoder(charset).decode(
            Uint8Array.from(raw as string, (c) => c.charCodeAt(0)),
          );
        } catch {
          return "";
        }
      },
    );
}
const signals = [
  [
    "closed",
    /account (?:has been )?(?:closed|deleted)|compte (?:a (?:été|ete) )?(?:fermé|supprimé)/i,
  ],
  [
    "created",
    /account (?:has been |was )?(?:created|activated)|compte (?:a été |est |bien )*(?:créé|activé)|inscription confirmée|registration complete/i,
  ],
  [
    "security",
    /new (?:sign.in|login)|password (?:has been )?(?:changed|updated)|nouvelle connexion|mot de passe (?:a été |modifié|changé)|alerte de sécurité|security alert/i,
  ],
  [
    "billing",
    /your (?:subscription|invoice|receipt)|votre (?:abonnement|facture|reçu)/i,
  ],
  [
    "signup",
    /welcome to|bienvenue (?:chez|sur|à)|confirm(?:ez)? (?:your|votre)|verify your|vérifiez votre|activate your|activez votre|confirmation d.inscription/i,
  ],
  ["reset", /reset your password|password reset|réinitialis.*mot de passe/i],
] as const;
export function inventory(address: string | null, sites: Site[]) {
  const records = new Map<string, Finding>();
  const directory = new Map<string, Site | null>();
  for (const site of sites)
    for (const domain of site.domains) {
      if (directory.has(domain) && directory.get(domain) !== site)
        directory.set(domain, null);
      else directory.set(domain, site);
    }
  function add(headers: string) {
    const lines = headers.replace(/\r?\n[ \t]+/g, " ").split(/\r?\n/);
    const read = (key: string) =>
      lines
        .find((l) => l.toLowerCase().startsWith(key + ":"))
        ?.slice(key.length + 1)
        .trim() || "";
    if (
      address !== null &&
      !["to", "delivered-to", "x-original-to", "cc"].some((k) =>
        read(k)
          .toLowerCase()
          .match(/[\w.+%-]+@[a-z\d.-]+/g)
          ?.includes(address.toLowerCase()),
      )
    )
      return;
    const subject = decode(read("subject"));
    if (/^(?:re|fw|fwd|tr):/i.test(subject)) return;
    const reason = signals.find(([, regex]) => regex.test(subject))?.[0];
    if (!reason) return;
    const domain = read("from")
      .toLowerCase()
      .match(/@([a-z0-9.-]+\.[a-z]{2,})(?:>|\s|$)/)?.[1];
    if (!domain) return;
    let key = domain;
    while (!directory.has(key) && key.split(".").length > 2)
      key = key.slice(key.indexOf(".") + 1);
    const site = directory.get(key) || undefined;
    const id = site?.name || domain;
    const entry: Finding = records.get(id) || {
      site,
      domain,
      reasons: [],
      count: 0,
      last: "",
    };
    entry.count++;
    if (!entry.reasons.includes(reason)) entry.reasons.push(reason);
    const date = Date.parse(read("date"));
    if (Number.isFinite(date) && date <= Date.now()) {
      const iso = new Date(date).toISOString().slice(0, 10);
      if (iso > entry.last) entry.last = iso;
    }
    records.set(id, entry);
  }
  return { add, records };
}
// Consume bounded chunks, discarding message bodies without decoding attachments.
export async function scanFile(
  file: Blob,
  mbox: boolean,
  add: (headers: string) => void,
) {
  let pending = "",
    header = "",
    reading = true,
    overflow = false;
  function line(s: string) {
    if (mbox && s.startsWith("From ")) {
      reading = true;
      header = "";
      return;
    }
    if (!reading) return;
    if (!s) {
      if (header) add(header);
      header = "";
      reading = false;
      return;
    }
    if (header.length + s.length > 131072) {
      reading = false;
      header = "";
      return;
    }
    header += s + "\n";
  }
  const reader = file.stream().pipeThrough(new TextDecoderStream()).getReader();
  try {
    while (reading || mbox) {
      const { done, value } = await reader.read();
      if (done) break;
      const lines = (pending + value).split("\n");
      pending = lines.pop()!;
      for (const raw of lines) {
        if (!overflow) line(raw.replace(/\r$/, ""));
        overflow = false;
        if (!reading && !mbox) break;
      }
      if (pending.length > 131072) {
        pending = "";
        overflow = true;
      }
    }
    if (reading && header) add(header + pending);
  } finally {
    await reader.cancel();
  }
}
