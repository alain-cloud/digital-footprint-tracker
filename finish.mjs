import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
process.chdir("dist");
const url = "https://alain-cloud.github.io/digital-footprint-tracker/";
writeFileSync(
  "sitemap.xml",
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    ["", "en/"].map((p) => "<url><loc>" + url + p + "</loc></url>").join("") +
    "</urlset>",
);
writeFileSync(
  "llms.txt",
  "# Digital Footprint Tracker\n\nPublic professional search. Results do not prove identity.\n\n- [Guide](" +
    url +
    "en/#guide)",
);
writeFileSync(
  "manifest.webmanifest",
  JSON.stringify({
    name: "Digital Footprint Tracker",
    short_name: "DFT",
    start_url: "./",
    display: "standalone",
    icons: [{ src: "icon.svg", sizes: "any", type: "image/svg+xml" }],
  }),
);
const files = () =>
  readdirSync(".", { recursive: true, withFileTypes: true })
    .filter((x) => x.isFile())
    .map((x) => x.parentPath.replace(/^\.\/?/, "") + "/" + x.name)
    .map((p) => p.replace(/^\//, ""))
    .sort();
const hash = (x) => createHash("sha256").update(x).digest("hex");
const digest = () =>
  files()
    .map((f) => hash(readFileSync(f)) + "  " + f)
    .join("\n");
writeFileSync(
  "sw.js",
  `const key='dft-${hash(digest())}',assets=${JSON.stringify(["./", "en/", ...files().filter((p) => !p.includes("pagefind/"))])}
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(assets)))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('dft-')&&k!==key).map(k=>caches.delete(k)))))
self.onfetch=e=>{if(e.request.url.startsWith(self.registration.scope))e.respondWith(fetch(e.request).catch(()=>caches.open(key).then(c=>c.match(e.request))))}`,
);
writeFileSync("SHA256SUMS", digest() + "\n");
