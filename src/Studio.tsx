import { Portfolio, RuleGuide } from "./Portfolio";
import { Preparation } from "./Preparation";
import { Audit, Ideas, type Jump } from "./TraceTools";
import { openAt } from "./Library";
import { alignment } from "./phase";
import { History, Original, versionName } from "./History";
import { Study, Rubric } from "./Practice";
import { Submission } from "./Submission";
import { useState } from "react";
import {
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Circle,
  Sparkles,
  Plus,
  Printer,
  RotateCw,
  NotebookPen,
} from "lucide-react";
import { type Edit, Field, Check, Ext, icons } from "./common";
import { methods, planKey, stages, desc, today, type Project } from "./model";
import {
  plans,
  safety,
  integrity,
  tasks,
  warnings,
  links,
  oral,
  paperLabels,
  fairLabels,
} from "./guide";
import { Literature, Journal, Analysis } from "./Research";
import { diagnose, lens, mentor, followUp } from "./mentor";
import { Preflight } from "./Preflight";
import "./studio.css";
import "./learning.css";
import { DesignCheck } from "./LearningTools";
import { Progress, Defense } from "./Reflection";
import { learning } from "./learning";
type StageProps = Edit & { go: (stage: number) => void };
function Start({
  p,
  set,
  go,
  save,
  axis: open,
  select,
}: StageProps & { axis?: number; select: (i: number) => void }) {
  const cues = diagnose(p);

  const current =
    open ??
    Math.max(
      0,
      cues.findIndex((v) => !v.ready),
    );
  const { target, tip } = cues[current];
  return (
    <>
      <Field
        label="我想研究的問題"
        id="topic-question"
        value={p.f.question}
        on={(v) => set("question", v)}
        placeholder="試著用一句話，說出你想了解的現象或差異。"
      />
      <section className="diagnosis">
        <div className="bar">
          <h3>主題診斷</h3>
          <small>依內容提示，未評分</small>
        </div>
        <div className="tabs">
          {cues.map((c, i) => (
            <button
              key={c.name}
              aria-pressed={current === i}
              onClick={() => select(i)}
            >
              {c.ready ? <CheckCircle2 /> : <Circle />}
              {c.name}
            </button>
          ))}
        </div>
        <p>{tip}</p>
        <button
          className="textlink"
          onClick={() =>
            target === "literature"
              ? go(1)
              : target === "method"
                ? go(2)
                : document.getElementById("topic-" + target)?.focus()
          }
        >
          {target === "literature"
            ? "到文獻探究"
            : target === "method"
              ? "到方法設計"
              : "前往對應欄位"}
          <ArrowRight />
        </button>
        <History p={p} set={set} save={save} kind="問題" />
      </section>
      <Field
        label="什麼觀察引起了你的好奇？"
        id="topic-why"
        value={p.f.why}
        on={(v) => set("why", v)}
        placeholder="回想生活、課堂或閱讀中令你意外的事。"
      />
      <Field
        label="研究範圍與對象"
        id="topic-scope"
        value={p.f.scope}
        on={(v) => set("scope", v)}
        placeholder="把範圍縮小到特定的對象、場所或期間。"
      />
      <Field
        id="topic-indicator"
        label={lens[p.method][0]}
        value={p.f.indicator}
        on={(v) => set("indicator", v)}
        placeholder={lens[p.method][1]}
      />
      <div className="pair">
        <Field
          label="可用時間、設備與資料"
          id="topic-resource"
          value={p.f.resource}
          on={(v) => set("resource", v)}
        />
        <Field
          label="我和既有研究的差異"
          id="topic-gap"
          value={p.f.gap}
          on={(v) => set("gap", v)}
        />
      </div>
      <Field
        id="topic-fallback"
        label="資源不足時的備案"
        value={p.f.fallback}
        on={(v) => set("fallback", v)}
        small
      />
      <Field
        label="預計完成日期"
        type="date"
        id="topic-deadline"
        value={p.f.deadline}
        on={(v) => set("deadline", v)}
      />
      {p.f.deadline && p.f.deadline < today() && (
        <p className="warn notice">
          已超過原定日期。請重新評估研究範圍與時間。
        </p>
      )}
      <div className="notice">
        {safety} <Ext url={links.safe}>科展安全規則</Ext>
      </div>
    </>
  );
}
function Method({ p, set, save, go }: StageProps) {
  const [index, question] = alignment[p.method];
  const target = planKey(p, index);
  return (
    <>
      <label className="field">
        研究方法
        <select
          aria-label="研究方法"
          value={p.method}
          onChange={(e) =>
            save({ method: e.target.value as Project["method"] })
          }
        >
          {methods.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </label>
      <small>
        會保留各方法的草稿。修改研究問題或方法後，需重新確認安全與投稿檢核。
      </small>
      <details className="versions">
        <summary>這個方法能回答我的問題嗎？</summary>
        <div className="draftDiff">
          <div>
            <small>主題探索 · {lens[p.method][0]}</small>
            {p.f.indicator || "尚未寫下判斷依據"}
          </div>
          <div>
            <small>方法設計 · {plans[p.method][index]}</small>
            {p.f[target] || "尚未填寫"}
          </div>
        </div>
        <p>{question}</p>
        <div className="bar">
          <button className="textlink" onClick={() => go(0)}>
            回主題核對
          </button>
          <button
            className="textlink"
            onClick={() => document.getElementById(target)?.focus()}
          >
            調整對應規劃 ↓
          </button>
        </div>
      </details>
      {[...plans[p.method], "為何選擇這個方法？"].map((q, i) => (
        <Field
          id={planKey(p, i)}
          key={planKey(p, i)}
          label={q}
          value={p.f[planKey(p, i)]}
          on={(v) => set(planKey(p, i), v)}
        />
      ))}
      {p.f.hide_ideas !== "yes" && <Ideas p={p} save={save} set={set} />}
      <DesignCheck p={p} set={set} save={save} />
      <History p={p} set={set} save={save} kind="設計" />
      <div className="notice warn" id="safety-review" tabIndex={-1}>
        {safety} <Ext url={links.safe}>查閱安全規則</Ext>
      </div>
      <Check
        value={p.f[planKey(p, 4)] === "yes"}
        on={(v) => set(planKey(p, 4), v ? "yes" : "")}
        label="我已與指導老師確認適用的安全與倫理要求。"
      />
    </>
  );
}
function Review({ p, set, go, save }: StageProps) {
  const tabs = ["文件檢查", "送審回饋", "口試練習", "學習回顧"];
  const current = tabs.includes(p.f.reviewtab)
    ? tabs.indexOf(p.f.reviewtab)
    : 0;
  const paper = p.track === "小論文",
    issues = warnings(p);

  return (
    <>
      <div
        className="tabs reviewTabs"
        id="review-tools"
        aria-label="成果發表任務"
        role="group"
      >
        {tabs.map((v, i) => (
          <button
            key={v}
            aria-pressed={i === current}
            onClick={() => set("reviewtab", v)}
          >
            {v}
          </button>
        ))}
      </div>
      <Preparation p={p} set={set} save={save} />
      <div hidden={current !== 1}>
        <Submission p={p} set={set} save={save} />
      </div>
      <div hidden={current !== 0}>
        <Preflight p={p} set={set} go={go} />
        <div className="box">
          <h3>投稿前自評</h3>
          <p>
            {paper
              ? integrity
              : "科展請核對本屆簡章與地方競賽規範，備妥實體紀錄。"}
          </p>
          <Ext url={paper ? links.paper : links.fair}>
            {paper ? "115 學年度格式與評審要點" : "全國科展實施要點"}
          </Ext>
          {paper && (
            <Field
              label="投稿 PDF 總頁數（含附錄）"
              type="number"
              value={p.f.pages}
              on={(v) => set("pages", v)}
            />
          )}
          {issues.map((v) => (
            <div className="notice warn" key={v}>
              {v}
            </div>
          ))}
          {!issues.length && (
            <div className="notice">
              目前填寫的資料未觸發提醒，仍須人工確認正式文件。
            </div>
          )}
          <RuleGuide p={p} />
          <h4>待人工核對</h4>
          <small>
            變更研究內容、書目、主張或頁數後，系統會清除勾選，請依最新版本重查。
          </small>
          {(paper ? paperLabels : fairLabels).map((s, i) => (
            <Check
              key={s}
              label={s}
              value={p.f["check" + i] === "yes"}
              on={(v) => set("check" + i, v ? "yes" : "")}
            />
          ))}
          <small>
            自評依工作室欄位與自行勾選的項目計算。請以當屆簡章和校方審查為準。
          </small>
        </div>
      </div>
      <div hidden={current !== 2}>
        <Defense p={p} set={set} save={save} />
      </div>
      <div hidden={current !== 3}>
        <Portfolio key={p.id} p={p} />
        <Rubric p={p} go={go} />
        <Field
          label="學習反思與個人貢獻"
          value={p.f.reflect}
          on={(v) => set("reflect", v)}
          placeholder="如果重來一次，我會改變哪個決定？為什麼？"
        />
        <Progress p={p} save={save} set={set} go={go} />
        <button className="secondary" onClick={() => window.print()}>
          <Printer />
          列印研究歷程
        </button>
      </div>
    </>
  );
}
function Coach({
  p,
  set,
  save,
  active,
  axis,
}: Edit & { active: string; axis?: number }) {
  const stage = p.stage,
    todo = tasks(p)[stage],
    [mode, change] = useState(0),
    [note, write] = useState("");
  const target = todo.find((t) => !t[1])?.[0];
  const [angle, turn] = useState(0);
  const base = "thought" + stage + "_" + mode;
  const id = p.logs.find((l) => l.id === active)?.id || p.logs[0]?.id;
  const suffix =
    stage === 2
      ? "_m" + methods.indexOf(p.method)
      : stage === 3 && id
        ? "_" + id
        : "";
  const key = p.f[base]?.trim() ? base : base + suffix,
    parent = key + "q",
    hintKey = key + "h";
  const { focus, question, hint, count } = mentor(p, mode, active, angle, axis);
  const prompt = (focus ? "「" + focus + "」\n" : "") + question,
    asked = p.f[parent] || prompt;
  const [help, show] = useState(false);
  const [saved, record] = useState(false);
  const answer = p.f[key] || "";
  return (
    <aside className="coach" id="mentor" tabIndex={-1}>
      <section className="panel">
        <div className="row">
          <span className="avatar">
            <Sparkles />
          </span>
          <div>
            <h3>阿凡達老師</h3>
            <small>本機題庫 · 依研究內容提問</small>
          </div>
        </div>
        <button
          className="textlink mobileCoach"
          onClick={() => document.getElementById("step")?.focus()}
        >
          返回研究欄位 ↑
        </button>
        <div className="tabs">
          {["引導", "概念", "挑戰"].map((name, i) => (
            <button
              aria-pressed={mode === i}
              key={i}
              onClick={() => {
                change(i);
                turn(0);
                show(false);
                record(false);
              }}
            >
              {name}
            </button>
          ))}
        </div>
        {asked !== prompt && (
          <small>保留你正在回答的問題。存入歷程後會依新內容更新。</small>
        )}
        <p className="coachtext">{asked}</p>
        <div className="coachNav">
          <button
            className="textlink"
            aria-expanded={help}
            onClick={() => show(!help)}
          >
            {help ? "收起提示" : "給我一個提示"}
          </button>
          {count > 1 && !p.f[key] && (
            <button
              className="textlink"
              onClick={() => {
                turn((angle + 1) % count);
                show(false);
                record(false);
              }}
            >
              換個角度 {(angle % count) + 1}/{count}
            </button>
          )}
        </div>
        {help && (
          <p className="mentorHint">
            {p.f[hintKey] ||
              (asked === prompt
                ? hint
                : "回到原題，先指出支持你想法的一項依據。")}
          </p>
        )}
        <Field
          label="我的思考"
          value={p.f[key]}
          on={(v) => {
            record(false);
            save({
              f: {
                ...p.f,
                [key]: v,
                [parent]: v ? asked : "",
                [hintKey]: v
                  ? p.f[hintKey] ||
                    (asked === prompt ? hint : "先指出支持你想法的一項依據。")
                  : "",
              },
            });
          }}
          placeholder="慢慢想，隨時回來補充。"
        />
        {answer.trim() && (
          <>
            <div className="mentorHint">
              <b>再想一步</b>
              <p>{followUp(answer, stage)}</p>
            </div>
            <button
              className="secondary wide"
              disabled={answer.length + asked.length > 39900}
              onClick={() => {
                save({
                  decisions: [
                    {
                      date: today(),
                      kind: "mentor",
                      text:
                        stages[stage] + " · " + asked + "\n我的思考　" + answer,
                    },
                    ...p.decisions,
                  ],
                  f: { ...p.f, [key]: "", [parent]: "", [hintKey]: "" },
                });
                turn(0);
                record(true);
                show(false);
              }}
            >
              將問答加入歷程
            </button>
            {answer.length + asked.length > 39900 && (
              <small>請先縮短回答，方便存入歷程。</small>
            )}
          </>
        )}
        {saved && <small role="status">問答已保存，可在決策紀錄回顧。</small>}
      </section>
      <section className="panel">
        <h3>本階段任務</h3>
        {todo.map(([item, ok]) => (
          <div key={item} className={"todo " + (ok ? "done" : "")}>
            {ok ? <CheckCircle2 /> : <Circle />}
            {item}
          </div>
        ))}
        <small>
          {target
            ? "下一步，" + target + "。"
            : "已填寫本階段任務，請再檢視內容品質。"}
        </small>
        <details className="versions">
          <summary>調整本專案的工具</summary>
          <small>
            依教學進度選擇要顯示的工具。隱藏會保留資料，仍會進入完整備份與歷程列印。
          </small>
          {[
            ["search", "檢索紀錄"],
            ["synthesis", "研究缺口整理"],
            ["ideas", "研究假說"],
            ["quality", "資料品質圖表"],
            ["infer", "進階檢定與區間估計"],
            ["audit", "研究一致性檢查"],
          ].map(([k, label]) => (
            <Check
              key={k}
              value={p.f["hide_" + k] !== "yes"}
              label={label}
              on={(v) => set("hide_" + k, v ? "" : "yes")}
            />
          ))}
        </details>
      </section>
      <section className="panel">
        <h3>
          <NotebookPen /> 決策紀錄
        </h3>
        <Field
          label="我改變了什麼？為什麼？"
          limit={39900}
          value={p.f["memo" + stage]}
          on={(v) => set("memo" + stage, v)}
        />
        <button
          className="secondary"
          disabled={
            !p.f["memo" + stage]?.trim() || p.f["memo" + stage].length > 39900
          }
          onClick={() => {
            save({
              decisions: [
                {
                  date: today(),
                  kind: "decision",
                  text: stages[stage] + " · " + p.f["memo" + stage],
                },
                ...p.decisions,
              ],
              f: { ...p.f, ["memo" + stage]: "" },
            });
            write("已加入歷程");
          }}
        >
          <Plus />
          加入歷程
        </button>{" "}
        <small>{note}</small>
        {p.decisions.map((d, i) => (
          <p className="decision" key={i}>
            <small>{d.date}</small>
            <br />
            {d.text}
          </p>
        ))}
      </section>
    </aside>
  );
}
const pages = [Start, Literature, Method, Journal, Analysis, Review];
export function Studio(props: Edit & { go: (i: number) => void }) {
  const { p, go } = props,
    s = p.stage,
    Page = pages[s],
    Icon = icons[s];
  const [active, activate] = useState("");
  const [journal, chooseLog] = useState("");
  const [axis, select] = useState<number>();
  const focusId =
    s === 3
      ? (p.logs.find((v) => v.id === journal) || p.logs[0])?.id || ""
      : s === 4
        ? active
        : "";
  const jump: Jump = (v) => {
    if (
      s === 4 &&
      v.stage !== 4 &&
      document.querySelector("#step .lab [data-unsaved]") &&
      !confirm("離開會清除尚未存入日誌的分析，仍要前往嗎？")
    )
      return;
    if (v.claim) activate(v.claim);
    if (v.log) chooseLog(v.log);
    if (s !== v.stage) go(v.stage);
    requestAnimationFrame(() => requestAnimationFrame(() => openAt(v.target)));
  };
  const pageProps = {
    ...props,
    jump,
    active: focusId,
    activate: s === 3 ? chooseLog : activate,
    axis,
    select,
  };
  return (
    <>
      <div className="studioHeading">
        <div>
          <div className="eyebrow">
            {p.track}　/　{p.method}{" "}
            {p.f.sample === "yes" ? "　·　範例副本" : ""}
          </div>
          <h1>{p.title}</h1>
        </div>
        <button className="secondary" onClick={() => window.print()}>
          <Printer />
          列印歷程
        </button>
        {s !== 5 && (
          <button
            className="secondary"
            onClick={() => {
              props.save({ stage: 5, f: { ...p.f, reviewtab: "送審回饋" } });
              window.scrollTo(0, 0);
            }}
          >
            送審與回饋{p.reviews?.length ? " · " + p.reviews.length : ""}
          </button>
        )}
      </div>
      {s > 0 && p.f.question && (
        <div className="question">研究問題　{p.f.question}</div>
      )}
      {p.track === "小論文" && s !== 5 && (
        <div className="notice">{integrity}</div>
      )}
      <div className="stageTabs">
        {stages.map((v, i) => (
          <button key={v} aria-pressed={s === i} onClick={() => go(i)}>
            {i + 1} {v}
          </button>
        ))}
      </div>
      <div className="columns">
        <div className="panel workspace" id="step" tabIndex={-1}>
          <div className="row lead">
            <span className="tile">
              <Icon />
            </span>
            <div>
              <h2>
                {s + 1}. {stages[s]}
              </h2>
              <small>{desc[s]}</small>
            </div>
          </div>
          <div className="jump">
            {s === 1 && (
              <button
                className="textlink"
                onClick={() => document.getElementById("matrix")?.focus()}
              >
                前往文獻對照 ↓
              </button>
            )}
            {s === 4 && (
              <button
                className="textlink"
                onClick={() => document.getElementById("map")?.focus()}
              >
                前往證據地圖 ↓
              </button>
            )}
            <button
              className="textlink mobileCoach"
              onClick={() => document.getElementById("mentor")?.focus()}
            >
              查看老師的追問 ↓
            </button>
          </div>
          <Study {...props} journal={journal} />
          {p.f.hide_audit !== "yes" && (s === 4 || s === 5) && (
            <Audit p={p} jump={jump} />
          )}
          <Page {...pageProps} />
          <div className="bar footer">
            <button disabled={s === 0} onClick={() => go(s - 1)}>
              <ArrowLeft />
              上一步
            </button>
            <button className="primary" onClick={() => go(s < 5 ? s + 1 : 0)}>
              {s === 5 ? (
                <>
                  <RotateCw />
                  回顧研究
                </>
              ) : (
                <>
                  {stages[s + 1]}
                  <ArrowRight />
                </>
              )}
            </button>
          </div>
        </div>
        <Coach
          key={[s, p.method, focusId, axis].join("_")}
          {...props}
          active={focusId}
          axis={axis}
        />
      </div>
    </>
  );
}
export function PrintProject({ p }: { p: Project }) {
  return (
    <article className="print">
      <h1>{p.title}</h1>
      <p>
        {p.track} · {p.method} · 研究歷程（非投稿稿件）
      </p>
      <h2>研究問題</h2>
      <p>{p.f.question}</p>
      {[
        "why",
        "scope",
        "indicator",
        "resource",
        "fallback",
        "gap",
        "deadline",
      ].map((k) => (
        <p key={k}>{p.f[k]}</p>
      ))}
      {!!p.searches?.length && (
        <>
          <h2>檢索紀錄</h2>
          {p.searches.map((v) => (
            <p key={v.id}>
              {[v.date, v.place, v.query, v.decision].join(" · ")}
            </p>
          ))}
        </>
      )}
      <h2>文獻筆記</h2>
      {p.sources.map((s) => (
        <section key={s.id}>
          <h3>{s.title}</h3>
          <p>
            {s.author} {s.year} {s.doi}
          </p>
          <p>
            {[
              s.approach,
              s.locator,
              s.finding,
              s.limit,
              s.relation,
              s.credibility,
            ].join("\n")}
          </p>
        </section>
      ))}
      {p.comparisons?.map((v, i) => (
        <p key={i}>
          {[
            v.lens,
            ...[v.left, v.right].map(
              (id) => p.sources.find((s) => s.id === id)?.title,
            ),
            v.verdict,
            v.reason,
            v.gap,
            v.stale ? "待重新核對" : "",
          ].join("\n")}
        </p>
      ))}
      <p>{p.f.compare}</p>
      {p.ideas?.map((h) => (
        <section key={h.id}>
          <h3>
            {h.timing} · {h.method}
          </h3>
          <p>{h.text}</p>
          <p>檢驗依據　{h.challenge}</p>
          <p>
            {p.sources
              .filter((v) => h.basis.includes(v.id))
              .map((v) => v.title)
              .join("、")}
          </p>
        </section>
      ))}
      <h2>方法設計</h2>
      {[...plans[p.method], "方法選擇理由"].map((v, i) => (
        <p key={v}>
          {v}
          <br />
          {p.f[planKey(p, i)]}
        </p>
      ))}
      <p>{p.f[planKey(p, 5)]}</p>
      <p>{p.f.stat_reason}</p>
      {!!p.drafts?.length && (
        <>
          <h2>問題與設計版本</h2>
          {p.drafts
            .slice()
            .reverse()
            .map((d) => (
              <section key={d.id}>
                <h3>{versionName(p, d)}</h3>
                <Original d={d} />
              </section>
            ))}
        </>
      )}
      <h2>日誌</h2>
      {p.logs
        .slice()
        .reverse()
        .map((l) => (
          <p key={l.id}>
            {p.drafts
              ?.filter((v) => v.id === l.draftId)
              .map((v) => (
                <span key={v.id}>
                  {versionName(p, v)}
                  <br />
                </span>
              ))}
            {[
              l.date,
              l.goal,
              l.raw,
              l.table?.plan?.filter(Boolean).join(" · "),
              l.table?.review,
              l.change,
              l.next,
            ]
              .filter(Boolean)
              .join("\n")}
          </p>
        ))}
      <h2>分析與詮釋</h2>
      <p>{p.f.result}</p>
      {p.claims.map((c) => (
        <section key={c.id}>
          <h3>{c.statement}</h3>
          {c.observation && <p>對應結果　{c.observation}</p>}
          {c.ideaId && (
            <p>
              {p.ideas?.find((h) => h.id === c.ideaId)?.text} ·{" "}
              {c.verdict || "待判斷"}
            </p>
          )}
          <p>{c.response}</p>
          {c.stale && <p>依據有變動，待重新核對</p>}
          <p>{c.reason}</p>
          <p>限制　{c.limit}</p>
          {[...p.sources, ...p.logs]
            .filter((v) => c.support.includes(v.id) || c.against.includes(v.id))
            .map((v) => (
              <p key={v.id}>
                {c.support.includes(v.id) ? "支持" : "反證"}　
                {"title" in v ? v.title : v.date + " " + v.goal}　
                {c.links?.[v.id]}
              </p>
            ))}
        </section>
      ))}
      <h2>決策與反思</h2>
      {p.decisions.map((d, i) => (
        <p key={i}>
          {d.date}　{d.text}
        </p>
      ))}
      <p>{p.f.reflect}</p>
      {oral.map(
        (v, i) =>
          p.f["oral" + i] && (
            <p key={v}>
              {p.f["asked" + i] || v}
              <br />
              {p.f["oral" + i]}
              <br />
              {p.f["probe" + i]}
              <br />
              {p.f["reply" + i]}
            </p>
          ),
      )}
      <h2>學習成長報告 · 活動紀錄</h2>
      {learning(p).map((v) => (
        <p key={v.name}>
          {v.name}　{v.level}/3　{v.next || "可檢視內容"}
        </p>
      ))}
      {p.milestones?.map((v, i) => (
        <p key={i}>
          {v.date}　{v.method}　{v.note}　{v.levels.join(" / ")}
        </p>
      ))}
    </article>
  );
}
