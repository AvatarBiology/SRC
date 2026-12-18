import { createRemoteJWKSet, jwtVerify } from "jose";

export const driveScope = "https://www.googleapis.com/auth/drive.file";
export interface Identity {
  subject: string;
  email: string;
  expires: number;
}
export interface Grant {
  access: string;
  expires: number;
}
export class GoogleIssue extends Error {
  constructor(
    message: string,
    readonly reconnect = false,
  ) {
    super(message);
  }
}
interface Reply {
  access_token?: string;
  expires_in?: number | string;
  scope?: string;
  error?: string;
}
interface Accounts {
  id: {
    initialize(config: {
      client_id: string;
      nonce: string;
      auto_select: false;
      callback: (reply: { credential?: string }) => void;
    }): void;
    renderButton(
      node: HTMLElement,
      config: Record<string, string | number>,
    ): void;
    disableAutoSelect(): void;
  };
  oauth2: {
    initTokenClient(options: {
      client_id: string;
      scope: string;
      include_granted_scopes: false;
      login_hint: string;
      prompt: string;
      callback: (r: Reply) => void;
      error_callback: (error: { type: string }) => void;
    }): { requestAccessToken(): void };
    revoke(
      token: string,
      done: (response: { successful: boolean }) => void,
    ): void;
  };
}
declare global {
  interface Window {
    google?: { accounts?: Accounts };
  }
}

export async function readConfig() {
  if (location.protocol === "file:") return "";
  const bundled = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
  const config = await (
    await fetch("/src-config.json", {
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    })
  ).json();
  const clientId = config.googleClientId || bundled;
  if (!clientId) return "";
  if (
    typeof clientId !== "string" ||
    !/^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(clientId)
  )
    throw new GoogleIssue("Google 用戶端 ID 格式有誤，請通知網站管理員。");
  if (!isSecureContext)
    throw new GoogleIssue("Google 登入需使用 HTTPS 或 localhost。");
  return clientId as string;
}

let sdk: Promise<Accounts> | undefined;
const keys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
);
let receive: ((credential: string) => void) | undefined;
// GIS initializes once per document. Only an active, visible sign-in panel receives callbacks.
const consumed = new Set<string>();
let nonce = "";
export function loadGoogle(clientId: string) {
  if (sdk) return sdk;
  sdk = new Promise<Accounts>((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => {
      clearTimeout(timeout);
      script.remove();
      script.onload = null;
      sdk = undefined;
      reject(
        new GoogleIssue(
          "Google 登入載入失敗。請檢查連線、瀏覽器或校方設定，仍可使用本機備份。",
        ),
      );
    };
    const timeout = setTimeout(fail, 15000);
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onerror = fail;
    script.onload = () => {
      clearTimeout(timeout);
      const accounts = window.google?.accounts;
      if (!accounts?.id || !accounts.oauth2) return fail();
      try {
        nonce = crypto.randomUUID();
        accounts.id.initialize({
          client_id: clientId,
          auto_select: false,
          nonce,
          callback: (r) => receive?.(r.credential || ""),
        });
        resolve(accounts);
      } catch {
        fail();
      }
    };
    document.head.appendChild(script);
  });
  return sdk;
}
export function renderSignIn(
  node: HTMLElement,
  onCredential: (s: string) => void,
) {
  receive = onCredential;
  window.google!.accounts!.id.renderButton(node, {
    type: "standard",
    theme: "outline",
    size: "large",
    text: "signin_with",
    locale: "zh_TW",
    width: 226,
  });
  return () => {
    if (receive === onCredential) receive = undefined;
    node.replaceChildren();
  };
}

export async function verifyCredential(
  credential: string,
  clientId: string,
): Promise<Identity> {
  // This is a browser session only. No server permissions or cloud data depend on this token.
  try {
    const { payload } = await jwtVerify(credential, keys, {
      algorithms: ["RS256"],
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      audience: clientId,
      requiredClaims: ["exp", "iat", "sub", "nonce"],
      maxTokenAge: "5m",
    });
    if (
      !nonce ||
      payload.nonce !== nonce ||
      !payload.sub ||
      typeof payload.email !== "string" ||
      !payload.email ||
      payload.email_verified !== true ||
      (payload.azp && payload.azp !== clientId)
    )
      throw Error();
    const digest = Array.from(
      new Uint8Array(
        await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(credential),
        ),
      ),
    ).join(".");
    if (consumed.has(digest)) throw Error();
    consumed.add(digest);
    return {
      subject: payload.sub,
      email: payload.email,
      expires: payload.exp! * 1000,
    };
  } catch {
    throw new GoogleIssue(
      "無法驗證 Google 登入。請檢查網路、系統時間與網站設定，再重新登入。",
    );
  }
}

export function authorize(
  clientId: string,
  identity: Identity,
  signal: AbortSignal,
): Promise<Grant> {
  // Called directly from the Drive button so the popup has a user gesture.
  return new Promise((resolve, reject) => {
    const controller = new AbortController();
    const combined = AbortSignal.any([signal, controller.signal]);
    const fail = (reason: string) => {
      controller.abort();
      reject(new GoogleIssue(reason));
    };
    const timeout = setTimeout(() => fail("授權已逾時，請重新連結。"), 120000);
    combined.addEventListener(
      "abort",
      () => {
        clearTimeout(timeout);
        if (signal.aborted) reject(signal.reason);
      },
      { once: true },
    );
    const tokenClient = window.google!.accounts!.oauth2.initTokenClient({
      client_id: clientId,
      scope: "openid " + driveScope,
      include_granted_scopes: false,
      login_hint: identity.subject,
      prompt: "",
      error_callback: (e) =>
        fail(
          e.type === "popup_failed_to_open"
            ? "請允許本站開啟 Google 授權視窗。"
            : "已取消授權，尚未連結 Drive。",
        ),
      callback: async (r) => {
        if (combined.aborted) return;
        const expires = Math.min(
          identity.expires,
          Date.now() + Number(r.expires_in) * 1000 - 30000,
        );
        if (
          r.error ||
          !r.access_token ||
          !r.scope?.split(/\s+/).includes(driveScope) ||
          !Number.isFinite(expires) ||
          expires <= Date.now()
        )
          return fail(
            "未取得 Drive 授權。若學校限制存取，請由校方管理員確認。可繼續使用本機備份。",
          );
        try {
          const info = await fetch(
            "https://openidconnect.googleapis.com/v1/userinfo",
            {
              headers: { Authorization: "Bearer " + r.access_token },
              redirect: "error",
              credentials: "omit",
              cache: "no-store",
              signal: AbortSignal.any([combined, AbortSignal.timeout(12000)]),
            },
          );
          if (!info.ok) throw Error();
          const { sub } = await info.json();
          if (sub !== identity.subject)
            return fail(
              "授權帳號與登入帳號不一致，已停止連結。請選擇相同帳號。",
            );
          if (combined.aborted) return;
          clearTimeout(timeout);
          resolve({ access: r.access_token, expires });
        } catch {
          fail("無法確認授權的帳號，未讀寫 Drive。請重試。");
        }
      },
    });
    tokenClient.requestAccessToken();
  });
}

export function revoke(grant: Grant) {
  return new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => reject(Error()), 12000);
    window.google!.accounts!.oauth2.revoke(grant.access, (r) => {
      clearTimeout(timeout);
      if (r.successful) resolve();
      else reject(Error());
    });
  });
}
