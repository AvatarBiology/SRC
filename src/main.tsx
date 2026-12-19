import { Cases, Feedback, areaName } from "./Beta";
import { reconcile } from "./trace";
import { Teacher } from "./Teacher";
import { GraduationCap } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Orbit,
  House,
  FolderOpen,
  BookOpen,
  HardDrive,
  Menu,
  X,
  ArrowRight,
  ArrowUpRight,
  Plus,
  FileDown,
  FileUp,
  ShieldCheck,
  Settings2,
  Trash2,
  ChevronRight,
  Check,
  NotebookTabs,
  Monitor,
  Compass,
  Sun,
  Moon,
  History,
  Cloud,
} from "lucide-react";
import { CloudPanel, useCloudSession } from "./google/CloudPanel";
import { list, commit, download } from "./storage";
import { Modal, Ext, icons } from "./common";
import { Panorama, Cover } from "./Art";
import {
  create,
  demo,
  restore,
  methods,
  stages,
  tracks,
  desc,
  fork,
  planKey,
  type Project,
  type Method,
} from "./model";
import { links, percent, tasks, integrity, safety, prompts } from "./guide";
import { Studio, PrintProject } from "./Studio";
import "./style.css";

const pages = [
  "研究總覽",
  "我的專案",
  "競賽資源",
  "匯入與備份",
  "研究工作室",
  "教師工作台",
];
const nav = [House, FolderOpen, BookOpen, HardDrive];
const samples = [
  ["校園鋪面與地表溫度的關係", "科學展覽", "觀察研究"],
  ["紙本與螢幕閱讀的理解差異", "小論文", "文獻分析"],
];
function ProjectForm({
  p,
  stage,
  done,
}: {
  p?: Project;
  stage: number;
  done: (v: Project) => void;
}) {
  const [track, change] = useState<Project["track"]>(p?.track || tracks[0]);
  const [title, name] = useState(p?.title ?? ""),
    [method, pick] = useState<Method>(p?.method || methods[0]);
  const [entry, begin] = useState(stage);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (title.trim())
          done(
            p
              ? { ...p, title: title.trim(), method }
              : { ...create(title.trim(), track, method), stage: entry },
          );
      }}
    >
      {!p && (
        <>
          <p>選擇參賽類型，研究方法可以隨時調整。</p>
          <div className="pair">
            {tracks.map((v, i) => (
              <button
                type="button"
                key={v}
                aria-pressed={v === track}
                className="choice"
                onClick={() => {
                  change(v);
                  pick(i ? "文獻分析" : "觀察研究");
                }}
              >
                {v}
                {track === v && <Check />}
              </button>
            ))}
          </div>
        </>
      )}
      <label className="field">
        專案名稱
        <input
          autoFocus
          required
          maxLength={100}
          value={title}
          onChange={(e) => name(e.target.value)}
          placeholder="可以先取暫定名稱，之後再修改"
        />
      </label>
      <label className="field">
        研究方法
        <select value={method} onChange={(e) => pick(e.target.value as Method)}>
          {methods.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </label>
      {!p && (
        <label className="field">
          現在想從哪裡開始？
          <select value={entry} onChange={(e) => begin(Number(e.target.value))}>
            {[
              "有一個想法，想聚焦問題",
              "已經有題目，想找文獻",
              "正在規劃方法",
              "要記錄研究過程",
              "手上有資料，想分析",
              "正在準備投稿或答辯",
            ].map((v, i) => (
              <option key={i} value={i}>
                {v}
              </option>
            ))}
          </select>
        </label>
      )}
      <small>不確定方法也沒關係，先從最接近的開始。請避免輸入個人資料。</small>
      <button className="primary wide" disabled={!title.trim()}>
        {p ? "儲存設定" : "進入研究工作室"}
        <ArrowRight />
      </button>
    </form>
  );
}
function Resources() {
  return (
    <>
      <h1>競賽資源</h1>
      <p>規則依年度和賽區而異，請對照學校及當屆公告。</p>
      <div className="pair">
        <section className="panel">
          <h2>科學展覽</h2>
          <p>{safety}</p>
          <Ext url={links.fair}>全國中小學科展實施要點</Ext>
          <Ext url={links.safe}>安全規則與相關表單</Ext>
          <Ext url={links.judges}>第 65 屆評審意見</Ext>
          <Ext url={links.works}>科教館與歷屆作品入口</Ext>
        </section>
        <section className="panel">
          <h2>小論文</h2>
          <p>{integrity}</p>
          <Ext url={links.paper}>115 學年度實施計畫與評審要點</Ext>
          <Ext url={links.student}>中學生網站</Ext>
        </section>
      </div>
      <div className="panel">
        <h3>如何閱讀得獎作品？</h3>
        <p>
          先猜想作者會如何回答研究問題，再核對實際方法。找到最有力的證據後，挑一個可能的反例。把你和作者的不同選擇寫進決策紀錄。
        </p>
      </div>
    </>
  );
}
function App() {
  const cloud = useCloudSession();
  const [all, update] = useState<Project[]>([]),
    [id, select] = useState(""),
    [page, show] = useState(0),
    [dialog, modal] = useState(""),
    [stage, start] = useState(0);
  const [temporary, temp] = useState(false),
    [ready, loaded] = useState(false),
    [pending, count] = useState(0),
    [problem, error] = useState(""),
    [feedback, report] = useState("");
  const [menu, toggle] = useState(false),
    [dark, theme] = useState(false);
  const file = useRef<HTMLInputElement>(null),
    queue = useRef(Promise.resolve()),
    failed = useRef(false);
  const p = all.find((v) => v.id === id);
  function load() {
    loaded(false);
    list()
      .then((data) => update(data.sort((a, b) => b.updated - a.updated)))
      .catch(() => {
        temp(true);
        report("瀏覽器無法使用本機儲存，已改為暫存模式。離開前請下載備份。");
      })
      .finally(() => loaded(true));
  }
  useEffect(load, []);
  useEffect(() => {
    if (!(pending || problem || (temporary && all.length))) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pending, problem, temporary, all.length]);
  function persist(next: Project, prev?: number, remove = false) {
    if (temporary || failed.current) return;
    count((n) => n + 1);
    queue.current = queue.current
      .then(async () => {
        if (!failed.current) await commit(next, prev, remove);
      })
      .catch((e) => {
        failed.current = true;
        error(
          (e.message === "conflict"
            ? "另一個分頁已變更專案。"
            : "儲存空間不可用。") +
            "已暫停儲存，請下載所有修改過的專案，再重新整理。",
        );
      })
      .finally(() => count((n) => n - 1));
  }
  function goto(i: number) {
    show(i);
    toggle(false);
    modal("");
    window.scrollTo(0, 0);
  }
  function enter(v: Project) {
    select(v.id);
    goto(4);
  }
  function add(v: Project) {
    update((old) => [v, ...old]);
    persist(v);
    enter(v);
  }
  function save(patch: Partial<Project>) {
    if (!p) return;
    const next = {
      ...p,
      ...patch,
      updated: Math.max(Date.now(), p.updated + 1),
    };
    const altered = (keys: string[]) => keys.some((k) => next.f[k] !== p.f[k]);
    const newPlan =
      next.method !== p.method ||
      altered([
        "question",
        "scope",
        "indicator",
        "resource",
        "fallback",
        "deadline",
        ...[0, 1, 2, 3, 5].map((i) => planKey(p, i)),
      ]);
    reconcile(p, next, newPlan);
    if (newPlan) next.f = { ...next.f, [planKey(next, 4)]: "" };
    if (
      newPlan ||
      next.title !== p.title ||
      next.sources !== p.sources ||
      next.ideas !== p.ideas ||
      next.logs !== p.logs ||
      next.claims !== p.claims ||
      next.comparisons !== p.comparisons ||
      altered([
        "stat_aim",
        "stat_scale",
        "stat_unit",
        "stat_shape",
        "stat_reason",
      ]) ||
      altered(["result", "compare", "pages", "gap", "why", planKey(next, 4)])
    ) {
      next.f = { ...next.f };
      for (let i = 0; i < 5; i++) delete next.f["check" + i];
    }
    if (
      next.logs.length > 3000 ||
      next.sources.length > 1000 ||
      next.claims.length > 1000 ||
      next.decisions.length > 2000 ||
      new Blob([JSON.stringify(next)]).size > 9900000
    ) {
      report(
        "本次修改超過專案容量，尚未寫入。請備份後精簡內容，或建立新專案。",
      );
      return;
    }
    update((old) => [next, ...old.filter((x) => x.id !== p.id)]);
    persist(next, p.updated);
  }
  function go(stage: number) {
    save({ stage });
    goto(4);
  }
  function newProject(i = 0) {
    start(i);
    modal("new");
  }
  function remove(v: Project) {
    if (
      !confirm(
        "永久刪除「" + v.title + "」的專案、日誌和筆記？請先確認已有備份。",
      )
    )
      return;
    persist(v, v.updated, true);
    update((old) => old.filter((x) => x.id !== v.id));
    if (v.id === id) {
      select("");
      goto(1);
    }
  }
  async function read(f?: File) {
    if (!f) return;
    try {
      if (f.size > 10000000) throw Error();
      const raw = await f.text();
      const data = restore(raw);
      if (confirm("將「" + data.title + "」加入為獨立副本？不會覆蓋原有專案。"))
        add(data);
    } catch {
      report("無法匯入。請選擇完整的 SRC 2.x JSON 備份（上限 10 MB）。");
    }
  }
  const close = () => modal("");
  const storage = temporary
    ? "暫存模式"
    : problem
      ? "儲存中斷"
      : pending
        ? "儲存中…"
        : !ready
          ? "載入中…"
          : page === 4
            ? "已儲存於本機"
            : "本機模式";
  const projectList = (rows: Project[]) => (
    <div className="list">
      {rows.map((v) => (
        <div key={v.id} className="project panel">
          <button className="projectOpen" onClick={() => enter(v)}>
            <span className="tile">
              <NotebookTabs />
            </span>
            <span>
              <b>{v.title}</b>
              <small>
                {v.track} · {stages[v.stage]} ·{" "}
                {new Date(v.updated).toLocaleDateString("zh-TW")}
              </small>
            </span>
          </button>
          <div className="meter">
            <small>任務 {percent(v)}%</small>
            <progress max="100" value={percent(v)} />
          </div>
          <button
            className="icon"
            title="下載備份"
            aria-label={"下載備份 " + v.title}
            onClick={() => download(v)}
          >
            <FileDown />
          </button>
          {page !== 0 && (
            <button
              className="icon"
              disabled={!!problem || pending > 0}
              aria-label={"刪除 " + v.title}
              onClick={() => remove(v)}
            >
              <Trash2 />
            </button>
          )}
          <button
            className="icon"
            aria-label={"繼續 " + v.title}
            onClick={() => enter(v)}
          >
            <ChevronRight />
          </button>
        </div>
      ))}
    </div>
  );
  const newBtn = (
    <button className="primary" onClick={() => newProject()}>
      <Plus />
      建立新專案
    </button>
  );
  return (
    <div
      className={"app" + (dark ? " dark" : "")}
      onKeyDown={(e) => {
        if (e.key === "Escape") toggle(false);
      }}
    >
      {menu && (
        <button
          className="scrim"
          aria-label="關閉導覽"
          onClick={() => toggle(false)}
        />
      )}
      <aside className={"side" + (menu ? " open" : "")}>
        <button className="brand" onClick={() => goto(0)}>
          <span>
            <Orbit />
          </span>
          <strong>SRC</strong>
          <em>科研探究夥伴</em>
        </button>
        <nav aria-label="主選單">
          <div className="navTitle">工作空間</div>
          {nav.map((Icon, i) => (
            <button
              key={i}
              aria-current={i === page ? "page" : undefined}
              onClick={() => goto(i)}
            >
              <Icon />
              {pages[i]}
              {i === 1 && <small>{all.length}</small>}
            </button>
          ))}
          <button
            aria-current={page === 5 ? "page" : undefined}
            onClick={() => goto(5)}
          >
            <GraduationCap />
            教師工作台
          </button>
          {page === 5 ? null : p ? (
            <>
              <div className="navTitle">研究進度　{percent(p)}%</div>
              {stages.map((v, i) => {
                const Icon = icons[i];
                return (
                  <button
                    key={v}
                    aria-current={
                      i === p.stage && page === 4 ? "page" : undefined
                    }
                    onClick={() => go(i)}
                  >
                    <Icon />
                    {v}
                    {tasks(p)[i].every((x) => x[1]) && <Check />}
                  </button>
                );
              })}
            </>
          ) : all.length > 0 ? (
            <>
              <div className="navTitle">最近開啟</div>
              {all.slice(0, 3).map((v) => (
                <button key={v.id} onClick={() => enter(v)}>
                  <History />
                  <span className="truncate">{v.title}</span>
                </button>
              ))}
            </>
          ) : null}
        </nav>
        <div className="sidebottom">
          <button onClick={() => modal("privacy")}>
            <ShieldCheck />
            {temporary ? "共用電腦暫存中" : "儲存與隱私"}
            <ChevronRight />
          </button>
          <small>SRC　/　2.9.2 BETA · 教師測試站</small>
        </div>
      </aside>
      <div className="shell">
        <header>
          <div className="row">
            <button
              className="mobile icon"
              aria-label="開啟導覽"
              onClick={() => toggle(true)}
            >
              <Menu />
            </button>
            <b>{pages[page]}</b>
          </div>
          <div className="row tools">
            <button onClick={() => modal("privacy")}>
              <span
                className={"dot" + (problem || temporary ? " orange" : "")}
              />
              {storage}
            </button>
            {!temporary && location.protocol !== "file:" && (
              <button
                className={"icon cloudLink" + (cloud.session ? " active" : "")}
                title={
                  cloud.session ? "管理 Google 帳號與備份" : "雲端與本機備份"
                }
                aria-label="管理雲端備份"
                onClick={() => goto(3)}
              >
                <Cloud />
              </button>
            )}
            {page === 4 && p && (
              <>
                <button
                  aria-label="專案設定"
                  className="icon"
                  onClick={() => modal("edit")}
                >
                  <Settings2 />
                </button>
                <button
                  aria-label="下載專案備份"
                  className="icon"
                  onClick={() => download(p)}
                >
                  <FileDown />
                </button>
              </>
            )}
            <button
              className="icon"
              aria-label="切換深淺模式"
              onClick={() => theme(!dark)}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
          </div>
        </header>
        <main className={page === 4 ? "studio" : ""}>
          <div className="bar betaTools">
            <small>2.9.2 BETA · 教師測試站</small>
            <Feedback
              area={areaName(pages[page], page === 4 ? p : undefined)}
            />
          </div>
          {problem && (
            <div role="alert" className="notice warn">
              {problem} <button onClick={() => goto(3)}>前往備份</button>
            </div>
          )}
          {feedback && (
            <div role="alert" className="notice warn bar">
              {feedback}
              <button aria-label="關閉通知" onClick={() => report("")}>
                <X />
              </button>
            </div>
          )}
          {temporary && (
            <div className="notice warn">
              暫存模式只在這個分頁記錄，重新整理或關閉即清除。請先匯出備份。
            </div>
          )}
          <input
            hidden
            ref={file}
            type="file"
            accept=".json,application/json"
            aria-label="匯入專案檔"
            onChange={(e) => {
              void read(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          {!ready ? (
            <p>正在開啟本機工作室…</p>
          ) : page === 0 ? (
            <>
              <section className="hero">
                <Panorama />
                <div className="heroText">
                  <div className="eyebrow">
                    <Compass /> RESEARCH STUDIO
                  </div>
                  <h1>從好奇，開始探索</h1>
                  <p>
                    從一個問題出發，記下每一步發現。
                    <br />
                    讓阿凡達老師陪你完成科展與小論文。
                  </p>
                  <div className="row">
                    {newBtn}
                    <button
                      className="plain"
                      onClick={() => file.current?.click()}
                    >
                      <FileUp />
                      匯入專案
                    </button>
                  </div>
                </div>
              </section>
              {all.length > 0 && (
                <section>
                  <div className="bar title">
                    <h2>繼續研究</h2>
                    <button className="link" onClick={() => goto(1)}>
                      全部專案
                      <ArrowRight />
                    </button>
                  </div>
                  {projectList(all.slice(0, 2))}
                </section>
              )}
              <div className="bar title">
                <h2>探究之弧</h2>
                <small>選擇階段，了解研究任務</small>
              </div>
              <section className="arc">
                {stages.map((v, i) => {
                  const Icon = icons[i];
                  return (
                    <button
                      key={v}
                      onClick={() => {
                        start(i);
                        modal("stage");
                      }}
                    >
                      <span className={"tile t" + i}>
                        <Icon />
                      </span>
                      <small>0{i + 1}</small>
                      <b>{v}</b>
                      <em>{desc[i]}</em>
                      {i < 5 && <ChevronRight className="chev" />}
                    </button>
                  );
                })}
              </section>
              <div className="bar title">
                <h2>探索範例</h2>
                <small>開啟一份可以編輯的副本</small>
              </div>
              <Cases add={add} />
              <section className="pair samples">
                {samples.map(([name, track, method], i) => (
                  <button
                    className="sample"
                    key={name}
                    onClick={() => add(demo(!!i))}
                  >
                    <Cover paper={!!i} />
                    <span>
                      <small className={"badge b" + i}>{track}</small>
                      <b>{name}</b>
                      <em>{method}</em>
                    </span>
                    <ArrowUpRight />
                  </button>
                ))}
              </section>
            </>
          ) : page === 1 ? (
            <>
              <div className="bar">
                <h1>我的專案</h1>
                {newBtn}
              </div>
              <p>開啟專案即可接續上次研究。請定期下載備份。</p>
              {all.length ? (
                projectList(all)
              ) : (
                <div className="panel empty">
                  <FolderOpen />
                  <h3>準備開始第一份研究</h3>
                  <p>建立新專案，或載入已經備份的研究。</p>
                  <button
                    className="secondary"
                    onClick={() => file.current?.click()}
                  >
                    <FileUp />
                    匯入專案
                  </button>
                </div>
              )}
            </>
          ) : page === 2 ? (
            <Resources />
          ) : page === 3 ? (
            <>
              <h1>匯入與備份</h1>
              {temporary ? (
                <div className="notice">
                  暫存模式不連結 Google，請先下載本機備份。
                </div>
              ) : (
                <CloudPanel
                  cloud={cloud}
                  projects={all}
                  current={id}
                  blocked={!!problem || pending > 0}
                  add={add}
                />
              )}
              <div className="panel">
                <h3>
                  <HardDrive />
                  本機檔案
                </h3>
                <p>
                  下載專案的 JSON
                  檔，保存在自己的裝置或雲端硬碟。換機時，選擇最新檔案匯入副本。檔案含完整筆記、口試、回饋與存入日誌的原始資料表，請勿公開分享。此版本不會自動上傳或合併變更。
                </p>
                <button
                  className="primary"
                  onClick={() => file.current?.click()}
                >
                  <FileUp />
                  匯入專案
                </button>
              </div>
              <h2 className="title">下載專案備份</h2>
              {all.length ? projectList(all) : <p>目前沒有專案。</p>}
            </>
          ) : page === 5 ? (
            <Teacher key={String(temporary)} temporary={temporary} />
          ) : p ? (
            <Studio
              key={p.id}
              p={p}
              go={go}
              save={save}
              set={(k, v) => save({ f: { ...p.f, [k]: v } })}
            />
          ) : null}
        </main>
      </div>
      {dialog === "new" && (
        <Modal title="建立新專案" close={close}>
          <ProjectForm stage={stage} done={add} />
        </Modal>
      )}
      {dialog === "edit" && p && (
        <Modal title="專案設定" close={close}>
          <ProjectForm
            stage={p.stage}
            p={p}
            done={(v) => {
              save(v);
              close();
            }}
          />
          <button className="secondary wide" onClick={() => add(fork(p))}>
            <History />
            另存版本並開啟副本
          </button>
          <small>以已儲存的內容建立有日期的獨立專案，保留原始版本。</small>
        </Modal>
      )}
      {dialog === "stage" && (
        <Modal title={"0" + (stage + 1) + "　" + stages[stage]} close={close}>
          <p>{prompts[stage][0]}</p>
          <div className="notice">{prompts[stage][1]}</div>
          <p>
            {
              [
                "用主題診斷檢查清晰度、可行性與研究價值。",
                "查找書目，用文獻觀點矩陣檢視一致或矛盾的發現。",
                "用設計盲點檢查找出可能的偏差，跟老師確認安全與倫理。",
                "記下原始資料的位置、意外和修正。",
                "用模擬資料試做分組圖，或將你的資料表連到證據地圖。",
                "預檢 PDF、模擬口試，查看學習成長報告或製作討論單。",
              ][stage]
            }
          </p>
          <h3>這一階段要做什麼？</h3>
          {tasks(create("範例", "科學展覽", "觀察研究"))[stage].map(([s]) => (
            <p key={s}>•　{s}</p>
          ))}
          <button className="primary wide" onClick={() => newProject(stage)}>
            從這裡建立專案
            <ArrowRight />
          </button>
        </Modal>
      )}
      {dialog === "privacy" && (
        <Modal title="儲存與隱私" close={close}>
          <p>
            一般模式將研究記在這個瀏覽器的
            IndexedDB，未加密。清除網站資料會失去紀錄，同一瀏覽器的其他使用者也能看見。請定期備份。
          </p>
          <p>
            阿凡達老師、資料分析與文件預檢在本機運作。PDF
            不寫入專案，主動存入日誌的原表會隨專案備份。查書目、開啟外部連結或載入
            Google
            登入時會連線到外站。雲端備份需另行授權並確認才會上傳。登入狀態只留在分頁記憶體，重新整理後須再次登入。登出不會移除本機專案。
          </p>
          {cloud.session && (
            <div className="notice">
              已登入 {cloud.session.account.email}。切換模式也會登出 SRC。
            </div>
          )}
          {location.protocol !== "file:" && (
            <Ext url="/privacy.html">查看完整資料使用說明</Ext>
          )}
          <h3>
            <Monitor /> 共用電腦暫存模式
          </h3>
          <p>
            暫存模式不寫入專案資料，切回本機或重新整理會清除暫存內容。共用電腦建議另開無痕視窗，並妥善保管下載的檔案。
          </p>
          <button
            className="primary wide"
            disabled={!!problem || pending > 0 || !ready}
            onClick={() => {
              if (
                temporary &&
                all.length &&
                !confirm("切換後所有暫存研究將消失，確認已下載備份？")
              )
                return;
              cloud.logout();
              update([]);
              select("");
              temp(!temporary);
              if (temporary) load();
              goto(0);
            }}
          >
            {temporary ? "離開暫存模式" : "切換到暫存模式"}
          </button>
        </Modal>
      )}
      {p && page === 4 && <PrintProject p={p} />}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
