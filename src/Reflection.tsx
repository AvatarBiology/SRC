import { finalProbe } from "./priorities";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Download,
  MessagesSquare,
  ChartNoAxesCombined,
  History,
  CheckCircle2,
  Circle,
} from "lucide-react";
import { type Edit, Field, Check } from "./common";
import { nonempty as ok, today, type Project, stages } from "./model";
import { oral } from "./guide";
import { excerpt } from "./mentor";
import {
  defenseNames,
  contextualProbe,
  question,
  probeAnswer,
  learning,
} from "./learning";

export function Defense({ p, save, set }: Edit) {
  const [i, choose] = useState(0);
  const f = p.f,
    contextKey = "oralcontext" + i,
    deep = "deepask" + i,
    last = "deepreply" + i,
    k = "oral" + i,
    q = "asked" + i,
    r = "reply" + i,
    t = "probe" + i;
  const answer = f[k] || "",
    reply = f[r] || "",
    live = question(p, i);
  const context = !(answer || reply)
    ? contextualProbe(p, i)
    : (f[contextKey] ?? (f[q] && f[q] !== live ? "" : contextualProbe(p, i)));
  const asked = f[q] || (answer ? oral[i] : live),
    follow = f[t] || probeAnswer(answer, i, p, context);
  const locked = !!(reply || answer);
  const extended = !!f[deep];
  const ready = ok(answer) && ok(reply) && (!extended || ok(f[last]));
  const entry =
    "口試練習 · " +
    defenseNames[i] +
    "\n" +
    asked +
    "\n" +
    answer +
    "\n追問　" +
    follow +
    "\n" +
    reply +
    (extended ? "\n第二次追問　" + f[deep] + "\n" + (f[last] || "") : "");
  return (
    <section className="box learningCard" tabIndex={-1} id="defense">
      <div className="bar">
        <h3>
          <MessagesSquare />
          模擬答辯
        </h3>
        <small>
          完成追問{" "}
          {
            oral.filter(
              (_, j) =>
                f["archived" + j] === "yes" ||
                (ok(f["oral" + j]) && ok(f["reply" + j])),
            ).length
          }{" "}
          / {oral.length}
        </small>
      </div>
      <small>
        {p.track === "小論文"
          ? "小論文 · 回答時區分你的觀點和文獻作者的發現，指出對應頁碼。"
          : "科展 · 回答時準備對應的原始紀錄，說明失敗經驗和改動理由。"}
      </small>
      <div className="tabs oralTabs">
        {defenseNames.map((name, j) => (
          <button key={name} aria-pressed={i === j} onClick={() => choose(j)}>
            {name}
            {f["archived" + j] === "yes" ||
            (ok(f["oral" + j]) && ok(f["reply" + j]))
              ? " ✓"
              : ""}
          </button>
        ))}
      </div>
      {(i === 2 || i === 3) && p.claims.length > 1 && !locked && (
        <label className="field">
          指定口試主張
          <select
            value={
              p.claims.some((c) => c.id === f.defenseclaim)
                ? f.defenseclaim
                : p.claims[0].id
            }
            onChange={(e) => set("defenseclaim", e.target.value)}
          >
            {p.claims.map((v, j) => (
              <option key={v.id} value={v.id}>
                {j + 1} · {excerpt(v.statement, 38) || "待填主張"}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="candidate">
        <small>評審提問　{String(i + 1).padStart(2, "0")}</small>
        <strong>{asked}</strong>
      </div>
      {locked &&
        (i === 2 || i === 3) &&
        p.claims.length > 1 &&
        live === asked && (
          <small>本輪已固定主張。保存本輪或清空兩次回答即可換題。</small>
        )}
      {locked && live !== asked && (
        <small>
          目前保留作答時的原題。完成這輪或清空回答後，題目會依最新研究內容更新。
        </small>
      )}
      <Field
        label="我的回答"
        readOnly={extended}
        value={answer}
        on={(v) =>
          save({
            f: {
              ...f,
              [k]: v,
              ...(v || reply ? { [contextKey]: context } : {}),
              [q]: v || reply ? asked : "",
              [t]: reply ? follow : "",
            },
          })
        }
        placeholder="先口頭回答，再記下最重要的觀點和證據。"
      />
      {(ok(answer) || reply) && (
        <>
          <div className="mentorHint">
            <b>評審追問</b>
            <p>{follow}</p>
          </div>
          <Field
            label="回應追問"
            readOnly={extended}
            value={reply}
            on={(v) =>
              save({
                f: {
                  ...f,
                  [r]: v,
                  [t]: v ? follow : "",
                  [q]: v || answer ? asked : "",
                },
              })
            }
          />
          {extended ? (
            <div className="mentorHint">
              <b>第二次追問</b>
              <p>{f[deep]}</p>
              <Field
                label="補充答辯"
                value={f[last]}
                on={(v) => set(last, v)}
              />
              <small>本題沿用上一步的回答。返回修改會清除補充答辯。</small>
              <button
                className="textlink"
                onClick={() => {
                  if (
                    f[last] &&
                    !confirm("清除這次補充答辯，返回修改前兩段回答？")
                  )
                    return;
                  const fields = { ...f };
                  delete fields[deep];
                  delete fields[last];
                  save({ f: fields });
                }}
              >
                返回修改前兩段
              </button>
            </div>
          ) : (
            ready && (
              <button
                className="textlink"
                onClick={() => set(deep, finalProbe(i, reply))}
              >
                再追問一次（選練）
              </button>
            )
          )}
          <button
            className="secondary"
            disabled={!ready || entry.length > 40000}
            onClick={() => {
              const fields = { ...f };
              for (const key of [k, r, q, t, contextKey, deep, last])
                delete fields[key];
              fields["archived" + i] = "yes";
              save({
                decisions: [
                  { date: today(), kind: "defense", text: entry },
                  ...p.decisions,
                ],
                f: fields,
              });
            }}
          >
            <History />
            保存這輪並重新練習
          </button>
          {entry.length > 40000 && (
            <small>請先縮短回應，以便完整存入歷程。</small>
          )}
        </>
      )}
      {f["archived" + i] === "yes" && (
        <small>上一輪已保存在決策紀錄，可回顧不同版本。</small>
      )}
      <div className="bar footer">
        <button disabled={!i} onClick={() => choose(i - 1)}>
          上一題
        </button>
        <button
          className="secondary"
          onClick={() => choose((i + 1) % oral.length)}
        >
          {i === oral.length - 1 ? "回到第一題" : "下一題"}
          <ArrowRight />
        </button>
      </div>
    </section>
  );
}

export function reportText(p: Project, include: boolean) {
  const snapshot = p.milestones?.[0];
  return [
    "SRC　研究討論單",
    today() + "　" + p.track + " · " + p.method,
    "記錄的是學習活動，不代表研究品質或競賽評分。",
    ...(include ? ["研究問題　" + p.f.question] : []),
    ...learning(p).map(
      ({ name, level, next }, i) =>
        name +
        "　" +
        (snapshot ? snapshot.levels[i] + " → " : "") +
        level +
        " / 3　" +
        (next || "可檢視內容"),
    ),
    ...(snapshot
      ? ["上次紀錄　" + snapshot.date + " · " + snapshot.method]
      : []),
    "我想請教老師",
    p.f.askteacher || "（尚未填寫）",
    "老師的建議",
    "＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿",
  ].join("\n");
}
export function Progress({
  p,
  save,
  set,
  go,
}: Edit & { go: (i: number) => void }) {
  const rows = learning(p),
    history = p.milestones || [],
    prior = history[0];
  const [include, mark] = useState(false),
    [show, expand] = useState(-1);
  const handout = reportText(p, include);
  function download() {
    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + handout], { type: "text/plain;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "SRC-研究討論單-" + today() + ".txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section className="box learningCard" id="growth" tabIndex={-1}>
      <div className="bar">
        <h3>
          <ChartNoAxesCombined />
          學習成長報告
        </h3>
        <small>{history.length} 次回顧</small>
      </div>
      <p>
        每格代表一項已留下的學習紀錄。點選面向可查看依據。這裡不評分，也不判斷內容是否正確。
      </p>
      {prior && (
        <small>
          與 {prior.date}（{prior.method}）比較 · {prior.note}
        </small>
      )}
      <div className="growthGrid">
        {rows.map((v, i) => (
          <div className="growthItem" key={v.name}>
            <button
              aria-expanded={show === i}
              onClick={() => expand(show === i ? -1 : i)}
            >
              <b>{v.name}</b>
              <span className="cells" aria-hidden="true">
                {v.checks.map(([key, yes]) => (
                  <i key={key} className={yes ? "filled" : ""} />
                ))}
              </span>
              <span>
                {prior ? prior.levels[i] + " → " : ""}
                {v.level} / 3
              </span>
              <small>
                {v.next ? "下一步　" + v.next : "活動已有紀錄，請核對內容"}
              </small>
            </button>
            {show === i && (
              <div className="checkList">
                {v.checks.map(([label, yes]) => (
                  <div className="row" key={label}>
                    {yes ? (
                      <CheckCircle2 aria-label="已記錄" />
                    ) : (
                      <Circle aria-label="待補" />
                    )}
                    {label}
                  </div>
                ))}
                <button
                  className="textlink"
                  onClick={() =>
                    i === 5
                      ? (set("reviewtab", "口試練習"),
                        requestAnimationFrame(() =>
                          document.getElementById("defense")?.focus(),
                        ))
                      : go(i)
                  }
                >
                  前往{stages[i]}
                  <ArrowUpRight />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
      <Field
        small
        limit={300}
        label="這次做了什麼改變？"
        placeholder="例如重新定義研究指標，並列出一個例外。"
        value={p.f.milestone}
        on={(v) => set("milestone", v)}
      />
      <button
        className="secondary"
        disabled={
          !ok(p.f.milestone) ||
          history.length >= 100 ||
          p.f.milestone.length > 300
        }
        onClick={() =>
          save({
            milestones: [
              {
                date: today(),
                method: p.method,
                note: p.f.milestone,
                levels: rows.map((v) => v.level),
              },
              ...history,
            ],
            f: { ...p.f, milestone: "" },
          })
        }
      >
        保存本次回顧
      </button>
      {history.length >= 100 && (
        <small>已保存 100 次，請先備份再移除舊回顧。</small>
      )}
      {!!history.length && (
        <details className="reviewList">
          <summary>歷次回顧 · {history.length}</summary>
          {history.map((v, i) => (
            <div key={i}>
              <small>
                {v.date} · {v.method}
              </small>
              <p>{v.note}</p>
              <small>
                {v.levels
                  .map((level, j) => rows[j].name + " " + level)
                  .join("　")}
              </small>
              <button
                className="danger"
                onClick={() =>
                  confirm("移除此回顧？原研究內容將保留。") &&
                  save({ milestones: history.filter((_, j) => j !== i) })
                }
              >
                移除此回顧
              </button>
            </div>
          ))}
        </details>
      )}
      <details className="reviewList">
        <summary>製作給老師的研究討論單</summary>
        <p>
          適合帶著一個卡住的問題找老師。下載前先看下方全文，自行移除個資。不會自動傳送。
        </p>
        <Field
          label="我想請教老師"
          limit={1500}
          value={p.f.askteacher}
          on={(v) => set("askteacher", v)}
          placeholder="我試過哪些方式？哪個決定還需要老師的建議？"
        />
        <Check label="討論單附上研究問題" value={include} on={mark} />
        <pre className="handout">{handout}</pre>
        <button className="primary" onClick={download}>
          <Download />
          下載討論單 TXT
        </button>
        <Field
          label="老師給我的建議與後續行動"
          value={p.f.teacherresponse}
          on={(v) => set("teacherresponse", v)}
          placeholder="這段個人紀錄會存入專案備份，不列在討論單中。"
        />
      </details>
    </section>
  );
}
