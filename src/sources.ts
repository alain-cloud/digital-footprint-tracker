// Adapt provider-specific JSON into a small public projection. The caller validates every result.
type Adapter = {
  host: string;
  kind: "name" | "handle" | "both";
  url: (s: string) => string;
  extract: (d: any) => [string, string, number?][];
};
const stack = (site: string, host: string): Adapter => ({
  host,
  kind: "both",
  url: (s) =>
    "https://api.stackexchange.com/2.3/users?pagesize=4&site=" +
    site +
    "&inname=" +
    s,
  extract: (d) => d.items.map((x: any) => [x.display_name, x.link]),
});
const wiki = (lang: string): Adapter => ({
  host: lang + ".wikipedia.org",
  kind: "name",
  url: (s) =>
    "https://" +
    lang +
    ".wikipedia.org/w/api.php?action=query&list=search&srsearch=intitle%3A%22" +
    s +
    "%22&srlimit=5&format=json&origin=*",
  extract: (d) =>
    d.query.search.map((x: any) => [
      x.title,
      "https://" + lang + ".wikipedia.org/?curid=" + x.pageid,
    ]),
});
export const sources: Record<string, Adapter> = {
  GitLab: {
    host: "gitlab.com",
    kind: "handle",
    url: (s) => "https://gitlab.com/api/v4/users?username=" + s,
    extract: (d) => d.map((x: any) => [x.username, x.web_url]),
  },
  Bitbucket: {
    host: "bitbucket.org",
    kind: "handle",
    url: (s) =>
      "https://api.bitbucket.org/2.0/repositories/" + s + "?pagelen=5",
    extract: (d) =>
      d.values.map((x: any) => [
        x.full_name,
        x.links.html.href,
        Number(x.created_on.slice(0, 4)),
      ]),
  },
  WordPress: {
    host: "wordpress.org",
    kind: "handle",
    url: (s) =>
      "https://api.wordpress.org/plugins/info/1.2/?action=query_plugins&request%5Bper_page%5D=5&request%5Bauthor%5D=" +
      s,
    extract: (d) =>
      d.plugins.map((x: any) => [
        x.name,
        "https://wordpress.org/plugins/" + x.slug + "/",
      ]),
  },
  "Wikipédia FR": wiki("fr"),
  "Wikipedia EN": wiki("en"),
  "Stack Overflow": stack("stackoverflow", "stackoverflow.com"),
  "Stack Exchange AI": stack("ai", "ai.stackexchange.com"),
  "Data Science": stack("datascience", "datascience.stackexchange.com"),
  MathOverflow: stack("mathoverflow", "mathoverflow.net"),
  ORCID: {
    host: "orcid.org",
    kind: "name",
    url: (s) => "https://pub.orcid.org/v3.0/expanded-search/?rows=5&q=" + s,
    extract: (d) =>
      (d["expanded-result"] || []).map((x: any) => [
        [x["given-names"], x["family-names"]].filter(Boolean).join(" ") ||
          x["orcid-id"],
        "https://orcid.org/" + x["orcid-id"],
      ]),
  },
  OpenAlex: {
    host: "openalex.org",
    kind: "name",
    url: (s) => "https://api.openalex.org/authors?per_page=5&search=" + s,
    extract: (d) => d.results.map((x: any) => [x.display_name, x.id]),
  },
  "Open Library": {
    host: "openlibrary.org",
    kind: "name",
    url: (s) => "https://openlibrary.org/search/authors.json?limit=5&q=" + s,
    extract: (d) =>
      d.docs.map((x: any) => [
        x.name,
        "https://openlibrary.org/authors/" + x.key,
      ]),
  },
  Wikidata: {
    host: "www.wikidata.org",
    kind: "name",
    url: (s) =>
      "https://www.wikidata.org/w/api.php?action=wbsearchentities&language=en&format=json&origin=*&search=" +
      s,
    extract: (d) =>
      d.search.map((x: any) => [
        x.label,
        "https://www.wikidata.org/wiki/" + x.id,
      ]),
  },
  "Semantic Scholar": {
    host: "www.semanticscholar.org",
    kind: "name",
    url: (s) =>
      "https://api.semanticscholar.org/graph/v1/author/search?limit=5&query=" +
      s,
    extract: (d) =>
      d.data.map((x: any) => [
        x.name,
        "https://www.semanticscholar.org/author/" + x.authorId,
      ]),
  },
  HAL: {
    host: "hal.science",
    kind: "name",
    url: (s) =>
      "https://api.archives-ouvertes.fr/search/?wt=json&rows=5&fl=halId_s,title_s,producedDateY_i&q=authFullName_t:%22" +
      s +
      "%22",
    extract: (d) =>
      d.response.docs.map((x: any) => [
        x.title_s[0],
        "https://hal.science/" + x.halId_s,
        x.producedDateY_i,
      ]),
  },
  npm: {
    host: "www.npmjs.com",
    kind: "handle",
    url: (s) =>
      "https://registry.npmjs.org/-/v1/search?size=6&text=maintainer:" + s,
    extract: (d) =>
      d.objects.map((x: any) => [
        x.package.name,
        "https://www.npmjs.com/package/" + x.package.name,
      ]),
  },
  "Hugging Face": {
    host: "huggingface.co",
    kind: "handle",
    url: (s) => "https://huggingface.co/api/models?limit=6&author=" + s,
    extract: (d) => d.map((x: any) => [x.id, "https://huggingface.co/" + x.id]),
  },
};
export const origins = [
  ...new Set(Object.values(sources).map((a) => new URL(a.url("")).origin)),
];
export const hosts = [
  "github.com",
  "dev.to",
  "doi.org",
  ...Object.values(sources).map((a) => a.host),
];
