import { sources } from "./src/sources.ts";
import { appendFileSync } from "node:fs";
for (const [name, source] of Object.entries(sources)) {
  try {
    const r = await fetch(
      source.url(source.kind === "handle" ? "octocat" : "Smith"),
      {
        headers: {
          Accept: "application/json",
          Origin: "https://alain-cloud.github.io",
        },
        signal: AbortSignal.timeout(15000),
      },
    );
    if (name === "Bitbucket" && r.status === 404) continue;
    if (
      !r.ok ||
      !["*", "https://alain-cloud.github.io"].includes(
        r.headers.get("access-control-allow-origin"),
      )
    )
      throw Error();
    source.extract(await r.json());
  } catch {
    appendFileSync("failures", name + "\n");
  }
}
