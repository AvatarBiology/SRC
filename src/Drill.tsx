import { useState, useRef } from "react";
import { ArrowRight, ChevronLeft } from "lucide-react";
import { optionsFor, keyFor, skillLevels, type Concept } from "./concepts";
import { Field, type Edit } from "./common";

export function Drill({
  p,
  save,
  back,
  resume,
}: { back: () => void; resume: () => void } & Edit) {
  const list = optionsFor(p),
    active = "drill_topic" + p.stage;
  const c = list.find((q) => q.id === p.f[active]) || list[0];
  const k = keyFor(c),
    f = p.f;
  const step = ["show", "guide", "apply"].indexOf(f[k + "step"]);
  const current = step < 0 ? 0 : step;
  const [last, pick] = useState<{ c: Concept; i: number }>();
  const ref = useRef<HTMLHeadingElement>(null);
  const answer = last?.c === c ? last.i : undefined,
    correct = answer === c.correct;
  const level = skillLevels.find((v) => f[k + "level"] === v),
    text = f[k + "text"] || "";
  const checked = !!text.trim() && (f[k + "view"] === "yes" || !!level);
  function patch(values: Record<string, string>) {
    const fields = { ...f };
    for (const [id, v] of Object.entries(values)) fields[k + id] = v;
    save({ f: fields });
  }
  function top() {
    pick(undefined);
    requestAnimationFrame(() => ref.current?.focus());
  }
  function move(step: string) {
    patch({ step });
    top();
  }
  return (
    <div className="drill">
      <div className="bar">
        <button className="textlink" onClick={back}>
          <ChevronLeft />
          回到例題
        </button>
        {list.length > 1 && (
          <label>
            換觀念
            <select
              aria-label="換觀念"
              value={c.id}
              onChange={(e) => {
                save({ f: { ...f, [active]: e.target.value } });
                top();
              }}
            >
              {list.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.title}
                  {f[keyFor(o) + "level"] ? " ✓" : ""}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="steps">
        {["看示範", "試著判斷", "獨立說明"].map((v, i) => (
          <span aria-current={i === current ? "step" : undefined} key={v}>
            {i + 1}　{v}
          </span>
        ))}
      </div>
      <h3 ref={ref} tabIndex={-1}>
        {c.title}
      </h3>
      {current === 0 ? (
        <>
          <p>{c.example}</p>
          <button className="primary" onClick={() => move("guide")}>
            換個例子試試
            <ArrowRight />
          </button>
        </>
      ) : current === 1 ? (
        <>
          <p>{c.ask}</p>
          {c.options.map(([v], i) => (
            <button
              key={i}
              className="answerRow"
              aria-pressed={answer === i}
              onClick={() => pick({ c, i })}
            >
              <span>{"ABC"[i]}</span>
              {v}
            </button>
          ))}
          {answer !== undefined ? (
            <div role="status" className={"notice " + (correct ? "" : "warn")}>
              <b>{correct ? "判斷合理。" : "再想一想。"}</b>
              {c.options[answer][1]}
            </div>
          ) : (
            <details>
              <summary>需要一點提示</summary>
              <p>{c.hint}</p>
            </details>
          )}
          <div className="row">
            <button className="textlink" onClick={() => move("show")}>
              再看示範
            </button>
            {correct && (
              <button className="primary" onClick={() => move("apply")}>
                挑戰獨立題
                <ArrowRight />
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <p>{c.transfer}</p>
          <Field
            label="我的判斷與理由"
            value={text}
            limit={600}
            on={(v) => patch({ text: v, view: "", level: "" })}
            placeholder="先用自己的話解釋。寫完再核對。"
          />
          {!checked ? (
            <button
              className="primary"
              disabled={!text.trim()}
              onClick={() => patch({ view: "yes" })}
            >
              對照判準
            </button>
          ) : (
            <>
              <h4>我的回答有提到這兩點嗎？</h4>
              <ul>
                {c.criteria.map((v) => (
                  <li key={v}>{v}</li>
                ))}
              </ul>
              <small>請自己判斷，系統不會為文字打分。改寫後請重新核對。</small>
              <div className="tabs">
                {skillLevels.map((v) => (
                  <button
                    key={v}
                    aria-pressed={level === v}
                    onClick={() => patch({ level: level === v ? "" : v })}
                  >
                    {v}
                  </button>
                ))}
              </div>
              {level && (
                <small role="status">
                  已記下「{level}
                  」。送審可另勾選「附上觀念練習摘要」，只分享觀念與自評。完整專案備份包含作答。
                </small>
              )}
            </>
          )}
          <div className="row">
            <button className="textlink" onClick={() => move("guide")}>
              回到引導題
            </button>
            <button className="secondary" onClick={resume}>
              回到我的研究
            </button>
          </div>
        </>
      )}
    </div>
  );
}
