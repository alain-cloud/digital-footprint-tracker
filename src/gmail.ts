import { inventory } from "./inbox";
import { renderFindings } from "./accountRows";
const t = (f: string, e: string) =>
  document.documentElement.lang === "fr" ? f : e;
const button = (id: string) => document.getElementById(id) as HTMLButtonElement;
const connect = button("connect"),
  cancel = button("cancel"),
  state = button("state"),
  list = button("foundAccounts");
const scope = "https://www.googleapis.com/auth/gmail.metadata";
const client = document.body.dataset.client;
const root = "https://gmail.googleapis.com/gmail/v1/users/me/";
type Auth = { access_token?: string; scope?: string; error?: string };
type GIS = {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    include_granted_scopes: boolean;
    callback: (reply: Auth) => void;
    error_callback: () => void;
  }) => { requestAccessToken: () => void };
};
let api: GIS | undefined, active: AbortController | undefined;
let index: ReturnType<typeof inventory> | undefined,
  owner = "",
  pageToken = "",
  ids: string[] = [],
  done = 0,
  skipped = 0,
  last = false;
function clear() {
  active?.abort();
  active = undefined;
  owner = pageToken = "";
  index = undefined;
  ids = [];
  done = skipped = 0;
  last = false;
  list.replaceChildren();
  connect.disabled = !api;
  cancel.hidden = true;
  connect.textContent = t("Connecter Gmail", "Connect Gmail");
  if (api) state.textContent = t("Session effacée.", "Session cleared.");
}
button("wipe").onclick = clear;
window.addEventListener("pagehide", clear);
function display(note: string) {
  if (index) renderFindings(list, [...index.records.values()]);
  state.textContent =
    note +
    " · " +
    done +
    t(" messages examinés · ", " messages checked · ") +
    (index?.records.size || 0) +
    t(" services possibles", " possible services") +
    (skipped ? " · " + skipped + t(" ignorés", " skipped") : "");
}
function finish(note: string, again = true) {
  active?.abort();
  active = undefined;
  cancel.hidden = true;
  connect.disabled = false;
  connect.textContent =
    again && owner
      ? t("Reprendre avec Google", "Resume with Google")
      : t("Nouvelle analyse", "New scan");
  display(note);
  if (!again) {
    owner = pageToken = "";
    index = undefined;
    ids = [];
  }
}
cancel.onclick = () => finish(t("Arrêt demandé", "Stopped"));
function delay(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const stop = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", stop);
      resolve();
    }, ms);
    signal.addEventListener("abort", stop, { once: true });
  });
}
async function scan(auth: Auth, signal: AbortSignal) {
  try {
    if (!auth.access_token || !auth.scope?.split(" ").includes(scope))
      throw Error("denied");
    async function get(path: string) {
      for (let attempt = 0; ; attempt++) {
        signal.throwIfAborted();
        const r = await fetch(root + path, {
          headers: { Authorization: "Bearer " + auth.access_token },
          cache: "no-store",
          credentials: "omit",
          redirect: "error",
          signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
        });
        if (r.ok) return await r.json();
        if (r.status === 404 && path.startsWith("messages/")) return null;
        if (r.status === 401) throw Error("expired");
        if (attempt >= 4 || ![403, 429, 500, 502, 503, 504].includes(r.status))
          throw Error("api");
        if (
          r.status === 403 &&
          !/rateLimitExceeded|userRateLimitExceeded/i.test(await r.text())
        )
          throw Error("denied");
        await delay(1100 * 2 ** attempt, signal);
      }
    }
    const profile = await get("profile?fields=emailAddress");
    signal.throwIfAborted();
    if (!profile.emailAddress) throw Error();
    if (owner && owner !== profile.emailAddress) throw Error("different");
    if (!index) {
      const res = await fetch(document.body.dataset.base + "removal.json", {
        signal,
        credentials: "omit",
      });
      const sites = await res.json();
      signal.throwIfAborted();
      index = inventory(null, sites);
      owner = profile.emailAddress;
    }
    while (true) {
      signal.throwIfAborted();
      if (!ids.length) {
        if (last) break;
        const page = await get(
          "messages?maxResults=500&includeSpamTrash=false&fields=messages(id),nextPageToken" +
            (pageToken ? "&pageToken=" + encodeURIComponent(pageToken) : ""),
        );
        signal.throwIfAborted();
        ids = (page.messages || []).map((m: { id: string }) => m.id);
        pageToken = page.nextPageToken || "";
        last = !pageToken;
        if (!ids.length) continue;
      }
      const start = performance.now();
      const chunk = ids.slice(0, 4);
      const messages = await Promise.all(
        chunk.map((id) =>
          get(
            "messages/" +
              encodeURIComponent(id) +
              "?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date&fields=labelIds,payload(headers)",
          ),
        ),
      );
      signal.throwIfAborted();
      for (const m of messages) {
        if (
          !m ||
          m.labelIds?.some((l: string) =>
            ["DRAFT", "SENT", "TRASH", "SPAM"].includes(l),
          )
        ) {
          skipped++;
          continue;
        }
        const headers = m.payload?.headers || [];
        index.add(
          headers
            .filter((h: { name: string }) =>
              /^(from|subject|date)$/i.test(h.name),
            )
            .map(
              (h: { name: string; value: string }) =>
                h.name + ": " + h.value.replace(/[\r\n]/g, " "),
            )
            .join("\n"),
        );
      }
      done += chunk.length;
      ids.splice(0, chunk.length);
      if (!ids.length && last) break;
      display(t("Analyse en cours", "Scanning"));
      await delay(Math.max(0, 950 - (performance.now() - start)), signal);
    }
    finish(t("Analyse terminée", "Scan complete"), false);
  } catch (error) {
    if (signal.aborted) return;
    const code = error instanceof Error ? error.message : "";
    finish(
      code === "different"
        ? t(
            "Compte différent. Reprenez avec le même compte ou effacez la session.",
            "Different account. Select the same account or clear this session.",
          )
        : code === "expired"
          ? t(
              "Session expirée. Reconnectez-vous pour continuer.",
              "Session expired. Reconnect to continue.",
            )
          : code === "denied"
            ? t("Autorisation Gmail manquante.", "Gmail authorization missing.")
            : t(
                "Analyse interrompue. Vérifiez la connexion et les quotas Google.",
                "Scan interrupted. Check your connection and Google quotas.",
              ),
    );
  }
}
connect.onclick = () => {
  if (!api || !client || active) return;
  if (!owner) clear();
  const controller = new AbortController();
  active = controller;
  connect.disabled = true;
  cancel.hidden = false;
  state.textContent = t(
    "Autorisez l’accès dans la fenêtre Google.",
    "Authorize access in the Google window.",
  );
  const fail = () => {
    if (active === controller)
      finish(t("Fenêtre fermée ou bloquée.", "Popup closed or blocked."));
  };
  try {
    api
      .initTokenClient({
        client_id: client,
        scope,
        include_granted_scopes: false,
        error_callback: fail,
        callback: (reply) => {
          if (active !== controller) return;
          state.textContent = t("Lecture des en-têtes…", "Reading headers…");
          void scan(reply, controller.signal);
        },
      })
      .requestAccessToken();
  } catch {
    fail();
  }
};
if (client) {
  const script = document.createElement("script");
  script.src = "https://accounts.google.com/gsi/client";
  script.onerror = () => {
    state.textContent = t(
      "Google indisponible. Rechargez la page.",
      "Google unavailable. Reload the page.",
    );
  };
  script.onload = () => {
    api = (window as Window & { google?: { accounts: { oauth2: GIS } } }).google
      ?.accounts.oauth2;
    connect.disabled = !api;
    if (api)
      state.textContent = t(
        "Prêt à connecter votre compte.",
        "Ready to connect.",
      );
  };
  document.head.append(script);
}
