import { useState, useEffect, useRef, useCallback } from "react";
import {
  Cloud,
  CloudUpload,
  CloudDownload,
  LogOut,
  CheckCircle2,
  ShieldCheck,
  RefreshCw,
  HardDrive,
  ArrowRight,
  Info,
} from "lucide-react";
import { Modal } from "../common";
import { type Project } from "../model";
import {
  GoogleIssue,
  type Identity,
  type Grant,
  authorize,
  verifyCredential,
  loadGoogle,
  renderSignIn,
  readConfig,
  revoke,
} from "./identity";
import {
  type Snapshot,
  listBackups,
  snapshotName,
  upload,
  importSnapshot,
} from "./drive";
import "./cloud.css";
import { ExportPanel } from "./ExportPanel";

type Session = { account: Identity; drive?: Grant };
export function useCloudSession() {
  const [session, change] = useState<Session>();
  const [notice, report] = useState("");
  const logout = useCallback((message = "") => {
    change(undefined);
    report(message);
    window.google?.accounts?.id.disableAutoSelect();
  }, []);
  useEffect(() => {
    if (!session) return;
    function expire() {
      if (!session) return;
      if (Date.now() >= session.account.expires)
        logout("本次登入已到期，請重新登入。");
      else if (session.drive && Date.now() >= session.drive.expires) {
        change({ account: session.account });
        report("Drive 授權已到期，請重新連結。");
      }
    }
    const ttl =
      (session.drive?.expires ?? session.account.expires) - Date.now();
    const timer = setTimeout(expire, Math.max(ttl + 10, 0));
    const leave = () => logout();
    window.addEventListener("pageshow", expire);
    document.addEventListener("visibilitychange", expire);
    window.addEventListener("pagehide", leave);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pageshow", expire);
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", expire);
    };
  }, [session, logout]);
  return { session, change, logout, notice, report };
}

type Props = {
  cloud: ReturnType<typeof useCloudSession>;
  projects: Project[];
  current: string;
  blocked: boolean;
  add: (p: Project) => void;
};
type Action =
  | { kind: "save"; project: Project; name: string }
  | { kind: "open"; project: Project }
  | { kind: "revoke" };
function SignIn({ receive }: { receive: (credential: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const latest = useRef(receive);
  latest.current = receive;
  useEffect(() => renderSignIn(box.current!, (s) => latest.current(s)), []);
  return <div className="signin" ref={box} />;
}

export function CloudPanel({ cloud, projects, current, blocked, add }: Props) {
  const { session, change, logout, notice, report } = cloud;
  const { account, drive } = session || {};
  const [id, select] = useState(current || projects[0]?.id || "");
  const [clientId, configure] = useState<string>();
  const [sdk, ready] = useState(false),
    [busy, progress] = useState("");
  const [action, confirm] = useState<Action>();
  const [files, setFiles] = useState<Snapshot[]>(),
    [cursor, more] = useState<string>();
  const [warning, alert] = useState("");
  const pending = useRef<AbortController | undefined>(undefined);
  const selected = projects.find((v) => v.id === id);
  const offline = location.protocol === "file:";
  useEffect(() => {
    let active = true;
    readConfig()
      .then((config) => {
        if (active) configure(config);
      })
      .catch((e) => {
        if (active) {
          configure("");
          alert(
            e instanceof GoogleIssue
              ? e.message
              : "無法載入網站設定，請稍後重試。",
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    setFiles(undefined);
    more(undefined);
    confirm(undefined);
    progress("");
    return () => {
      pending.current?.abort();
      pending.current = undefined;
    };
  }, [session]);
  async function perform(
    label: string,
    fn: (signal: AbortSignal) => Promise<void>,
  ) {
    if (pending.current) return;
    const job = new AbortController();
    pending.current = job;
    report("");
    alert("");
    progress(label);
    try {
      await fn(job.signal);
    } catch (e) {
      if (job.signal.aborted) return;
      if (e instanceof GoogleIssue && e.reconnect && account)
        change({ account });
      alert(
        (e instanceof GoogleIssue
          ? e.message
          : "未能完成操作。請檢查連線或瀏覽器設定。") +
          (label === "備份中" ? " 若網路中斷，請先查看雲端清單再試。" : ""),
      );
    } finally {
      if (pending.current === job) {
        pending.current = undefined;
        progress("");
      }
    }
  }
  function signOut(message: string) {
    pending.current?.abort();
    pending.current = undefined;
    confirm(undefined);
    progress("");
    ready(false);
    alert("");
    logout(message);
  }
  function fetchFiles(next?: string) {
    if (!drive) return;
    void perform("讀取清單中", async (signal) => {
      const data = await listBackups(drive, signal, next);
      if (signal.aborted) return;
      setFiles((prev) =>
        next ? [...(prev || []), ...data.files] : data.files,
      );
      more(data.nextPageToken);
    });
  }
  function submit(a: Action) {
    confirm(undefined);
    if (!drive || blocked) return;
    if (a.kind === "save") {
      void perform("備份中", async (signal) => {
        await upload(drive, signal, a.project, a.name);
        if (signal.aborted) return;
        report("已建立新備份「" + a.name + "」。請到「從 Drive 還原」查看。");
        setFiles(undefined);
        more(undefined);
      });
    } else if (a.kind === "open") {
      add(a.project);
      report("已將雲端備份匯入為本機副本。");
    } else
      void perform("撤銷授權中", async (signal) => {
        try {
          await revoke(drive);
          if (!signal.aborted)
            signOut("已撤銷對此應用程式的 Google 授權並登出。");
        } catch {
          if (!signal.aborted) {
            signOut("");
            alert(
              "已在這個分頁登出，但無法確認撤銷結果。請到 Google 帳戶的第三方連結檢查。",
            );
          }
        }
      });
  }
  return (
    <section aria-label="Google Drive 備份" className="panel cloudPanel">
      <div className="bar">
        <div className="row">
          <span className="tile">
            <Cloud />
          </span>
          <div>
            <h2>Google 雲端工作區</h2>
            <small>
              {account ? account.email : "選用功能 · 隨時可使用本機檔案"}
            </small>
          </div>
        </div>
        <span className="cloudBadge">
          {drive
            ? "已連結 Drive"
            : account
              ? "已登入"
              : offline
                ? "單檔版"
                : clientId === undefined
                  ? "確認設定中"
                  : !clientId
                    ? "尚未啟用"
                    : "未登入"}
        </span>
      </div>
      {!clientId ? (
        <div className="cloudInfo">
          <Info />
          {offline
            ? "單檔版保留離線功能。請在學校啟用的網頁版連結 Google，或用下方 JSON 檔手動換機。"
            : clientId === undefined
              ? "正在確認網站設定。"
              : "本站尚未設定 Google 登入。你可以下載 JSON，存到自己的雲端硬碟，換機後再匯入。"}
        </div>
      ) : !account ? (
        <>
          <p>
            先登入確認身分，需要備份時再連結 Drive，即可將指定的研究紀錄匯出至
            Google Docs 或 Sheets。登入不會上傳或隱藏這台裝置上的專案。
          </p>
          {!sdk ? (
            <button
              className="primary"
              disabled={!!busy}
              onClick={() =>
                perform("載入中", async (signal) => {
                  await loadGoogle(clientId);
                  if (!signal.aborted) ready(true);
                })
              }
            >
              載入 Google 登入
              <ArrowRight />
            </button>
          ) : (
            !busy && (
              <SignIn
                receive={(token) =>
                  perform("驗證中", async (signal) => {
                    const user = await verifyCredential(token, clientId);
                    if (!signal.aborted) change({ account: user });
                  })
                }
              />
            )
          )}
          <small>
            載入後會連線至 Google。若學校未開放使用，請洽校方管理員。
          </small>
        </>
      ) : (
        <>
          <div className="cloudInfo">
            <ShieldCheck />
            這個分頁不會自動同步。登出會清除登入狀態，已存入本機的專案仍保留在此瀏覽器。
          </div>
          {!drive ? (
            <>
              <p>
                連結後，SRC
                可存取它建立或你另行授權的檔案。還原清單只列出你擁有的 SRC
                備份。
              </p>
              <button
                disabled={!!busy}
                className="primary"
                onClick={() =>
                  perform("等候授權", async (signal) => {
                    const grant = await authorize(clientId, account, signal);
                    if (!signal.aborted) change({ account, drive: grant });
                  })
                }
              >
                <Cloud />
                連結 Google Drive
              </button>
            </>
          ) : (
            <>
              <div className="cloudGrid">
                <div className="cloudCard">
                  <h3>
                    <CloudUpload />
                    備份至 Drive
                  </h3>
                  {projects.length ? (
                    <>
                      <label className="field">
                        選擇本機專案
                        <select
                          value={selected?.id || ""}
                          onChange={(e) => select(e.target.value)}
                        >
                          <option value="" disabled>
                            請選擇專案
                          </option>
                          {projects.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.title} ·{" "}
                              {new Date(p.updated).toLocaleString("zh-TW")}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button
                        className="primary"
                        disabled={!!busy || blocked || !selected}
                        onClick={() =>
                          selected &&
                          confirm({
                            kind: "save",
                            project: selected,
                            name: snapshotName(selected),
                          })
                        }
                      >
                        預覽備份
                        <ArrowRight />
                      </button>
                    </>
                  ) : (
                    <p>建立或匯入專案後，就能在這裡備份。</p>
                  )}
                </div>
                <div className="cloudCard">
                  <h3>
                    <CloudDownload />從 Drive 還原
                  </h3>
                  <p>
                    先讀取備份清單，選取一份後才會下載並檢查內容。還原會建立新副本。
                  </p>
                  <button
                    className="secondary"
                    disabled={!!busy}
                    onClick={() => fetchFiles()}
                  >
                    <RefreshCw />
                    {files ? "重新整理清單" : "查看雲端備份"}
                  </button>
                </div>
              </div>
              {files && (
                <div className="cloudList">
                  {!files.length && !cursor && (
                    <p>這個帳號尚未找到 SRC 備份。</p>
                  )}
                  {files.map((s) => (
                    <div key={s.id} className="bar">
                      <div>
                        <b>{s.name}</b>
                        <small>
                          {new Date(s.modifiedTime).toLocaleString("zh-TW")} ·{" "}
                          {Math.ceil(Number(s.size) / 1024)} KB
                        </small>
                      </div>
                      <button
                        disabled={!!busy || blocked}
                        className="secondary"
                        onClick={() =>
                          perform("檢查備份中", async (signal) => {
                            const project = await importSnapshot(
                              drive,
                              signal,
                              s,
                            );
                            if (!signal.aborted)
                              confirm({ kind: "open", project });
                          })
                        }
                      >
                        預覽還原
                      </button>
                    </div>
                  ))}
                  {cursor && (
                    <button
                      disabled={!!busy}
                      onClick={() => fetchFiles(cursor)}
                    >
                      載入更多
                    </button>
                  )}
                </div>
              )}
            </>
          )}
          <div className="row cloudActions">
            <button
              disabled={busy === "撤銷授權中"}
              onClick={() => signOut("已登出 SRC。如要切換帳號，請重新登入。")}
            >
              <LogOut />
              登出 SRC
            </button>
            {drive && (
              <button
                disabled={!!busy}
                onClick={() => confirm({ kind: "revoke" })}
              >
                撤銷 Google 授權
              </button>
            )}
          </div>
        </>
      )}
      {projects.length > 0 && (
        <div className="exportBox">
          {!drive && (
            <label className="field">
              選擇要匯出的專案
              <select
                value={selected?.id || ""}
                onChange={(e) => select(e.target.value)}
              >
                <option value="" disabled>
                  請選擇專案
                </option>
                {projects.map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.title} · {new Date(p.updated).toLocaleString("zh-TW")}
                  </option>
                ))}
              </select>
            </label>
          )}
          {drive && selected && (
            <p className="exportProject">
              使用上方選取的專案　<b>{selected.title}</b>
            </p>
          )}
          {selected && (
            <ExportPanel
              key={
                selected.id +
                "-" +
                (account?.subject ?? "local") +
                "-" +
                !!drive
              }
              project={selected}
              email={account?.email}
              drive={drive}
              perform={perform}
              disabled={!!busy || blocked}
            />
          )}
        </div>
      )}
      {busy && <p role="status">{busy}…</p>}
      {warning && (
        <div role="alert" className="notice warn">
          {warning}
        </div>
      )}
      {notice && (
        <div role="status" className="notice">
          <CheckCircle2 /> {notice}
        </div>
      )}
      {!offline && (
        <a href="/privacy.html" target="_blank" rel="noreferrer">
          儲存與資料使用說明
        </a>
      )}
      {action && drive && account && (
        <Modal
          title={
            action.kind === "save"
              ? "確認雲端備份"
              : action.kind === "open"
                ? "確認還原副本"
                : "撤銷 Google 授權"
          }
          close={() => confirm(undefined)}
        >
          <div className="cloudTarget">
            <Cloud /> {account.email}
          </div>
          {action.kind === "revoke" ? (
            <p>
              這會撤銷授予此應用程式的所有 Google
              存取權並登出，已建立的檔案會保留。
            </p>
          ) : (
            <>
              <h3>
                {action.kind === "save" ? action.name : action.project.title}
              </h3>
              <p>
                {action.project.track} · {action.project.sources.length} 篇文獻
                · {action.project.logs.length} 筆日誌 ·{" "}
                {action.project.claims.length} 個主張
              </p>
              {action.kind === "save" ? (
                <div className="notice warn">
                  完整筆記、草稿、決策與存入日誌的原始資料表（
                  {action.project.logs.filter((l) => l.table).length} 份）會以
                  JSON
                  新檔傳至上方帳號的「我的雲端硬碟」。不會主動分享或覆蓋舊檔。請先確認沒有不宜上傳的個資。
                </div>
              ) : (
                <div className="notice">
                  <HardDrive />{" "}
                  將在此瀏覽器建立獨立副本，保留原專案。使用共用裝置時請注意隱私。
                </div>
              )}
            </>
          )}
          <div className="bar">
            <button onClick={() => confirm(undefined)}>取消</button>
            <button
              className="primary"
              disabled={blocked || !!busy}
              onClick={() => submit(action)}
            >
              {action.kind === "save"
                ? "確認備份"
                : action.kind === "open"
                  ? "匯入為副本"
                  : "確認撤銷"}
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
