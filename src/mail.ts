// Verify only the signed headers we use. Never rely on message content.
const bytes = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const decode = (s: string) => bytes(atob(s.replace(/\s/g, "")));
const requireValue = (ok: unknown) => {
  if (!ok) throw Error("Unsupported or invalid proof");
};
function tags(s: string) {
  const map = new Map<string, string>();
  for (const item of s.split(";")) {
    if (!item.trim()) continue;
    const i = item.indexOf("="),
      name = item.slice(0, i).trim();
    requireValue(i > 0 && !map.has(name));
    map.set(name, item.slice(i + 1).trim());
  }
  return (key: string) => map.get(key) || "";
}
function mailbox(raw: string) {
  const value = raw.slice(raw.indexOf(":") + 1).trim();
  return /^[^<>,@]*<([^<>\s]+)>$/.exec(value)?.[1] || value;
}
export async function verifyHeaders(
  raw: string,
  address: string,
  challenge: string,
  lookup: (name: string) => Promise<string[]>,
) {
  const fields = raw
    .split(/\r?\n\r?\n/, 1)[0]
    .split(/\r?\n(?![ \t])/)
    .map((x) => x.replace(/\r?\n/g, "\r\n"));
  const named = (name: string) =>
    fields.filter((x) => x.toLowerCase().startsWith(name + ":"));
  const unfolded = (x: string) => x.replace(/\r\n/g, "");
  for (const name of ["from", "to", "subject"])
    requireValue(named(name).length === 1);
  for (const name of ["from", "to"])
    requireValue(mailbox(unfolded(named(name)[0])) === address);
  requireValue(unfolded(named("subject")[0]).slice(8).trim() === challenge);
  const domain = address.split("@")[1].toLowerCase();
  for (const sig of named("dkim-signature").slice(0, 4)) {
    const tag = tags(unfolded(sig.slice(15)));
    if (
      tag("d").toLowerCase() !== domain ||
      tag("a") !== "rsa-sha256" ||
      tag("v") !== "1"
    )
      continue;
    requireValue(!tag("x") || Number(tag("x")) * 1000 > Date.now());
    const selector = tag("s");
    requireValue(
      /^[a-z0-9_-]+(?:\.[a-z0-9_-]+)*$/i.test(selector) &&
        selector.length <= 100,
    );
    const names = tag("h")
      .toLowerCase()
      .split(":")
      .map((n) => n.trim());
    requireValue(
      names.length <= 100 &&
        ["subject", "from", "to"].every((n) => names.includes(n)),
    );
    const canon = tag("c").split("/")[0] || "simple";
    requireValue(["simple", "relaxed"].includes(canon));
    function normalize(x: string) {
      if (canon === "simple") return x;
      const i = x.indexOf(":");
      return (
        x.slice(0, i).toLowerCase() +
        ":" +
        unfolded(x.slice(i + 1))
          .replace(/[ \t]+/g, " ")
          .replace(/^ | $/g, "")
      );
    }
    const pool = fields.filter((x) => x !== sig);
    let text = "";
    for (const name of names) {
      const index = pool
        .map((x) => x.slice(0, x.indexOf(":")).toLowerCase())
        .lastIndexOf(name);
      if (index >= 0) text += normalize(pool.splice(index, 1)[0]) + "\r\n";
    }
    text += normalize(sig.replace(/(;[\s]*b=)[^;]*/, "$1"));
    const records = (await lookup(selector + "._domainkey." + domain)).filter(
      (x) => /(?:^|;)\s*p=/.test(x),
    );
    requireValue(records.length === 1);
    const key = tags(records[0]);
    requireValue(
      key("p") &&
        (!key("k") || key("k") === "rsa") &&
        (!key("v") || key("v") === "DKIM1") &&
        !key("t").split(":").includes("y"),
    );
    const publicKey = await crypto.subtle.importKey(
      "spki",
      decode(key("p")),
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
    requireValue(
      (publicKey.algorithm as RsaKeyAlgorithm).modulusLength >= 1024,
    );
    if (
      await crypto.subtle.verify(
        "RSASSA-PKCS1-v1_5",
        publicKey,
        decode(tag("b")),
        bytes(text),
      )
    )
      return true;
  }
  throw Error("No matching signature");
}
export async function dns(name: string) {
  const r = await fetch(
    "https://dns.google/resolve?type=TXT&name=" + encodeURIComponent(name),
    {
      credentials: "omit",
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    },
  );
  if (!r.ok) throw Error();
  const data = await r.json();
  return (data.Answer || [])
    .filter(
      (x: any) =>
        x.type === 16 &&
        x.name.toLowerCase().replace(/\.$/, "") === name.toLowerCase(),
    )
    .map((x: any) =>
      String(x.data).replace(/"\s*"/g, "").replace(/^"|"$/g, ""),
    );
}
export const weights = [30, 25, 20, 15, 10];
export function estimate(values: string[]) {
  const sum = (unknown: boolean) =>
    weights.reduce(
      (n, w, i) =>
        n + (values[i] === "yes" || (unknown && values[i] !== "no") ? w : 0),
      0,
    );
  return [sum(false), sum(true)];
}
