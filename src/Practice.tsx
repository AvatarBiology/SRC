import { gapInLog, logSteps } from "./phase";
import { Drill } from "./Drill";
import { progress } from "./concepts";
import "./deepen.css";
import { useState } from "react";
import { ArrowRight, Lightbulb, ChevronDown, CheckCircle2 } from "lucide-react";
import { Field, type Edit } from "./common";
import {
  lesson,
  nextStep,
  standard,
  ratings,
  skillNames,
  designPrompt,
} from "./study";
import { type Project, stages } from "./model";
import "./study.css";

export function Study(props: Edit & { journal?: string }) {
  const { p } = props;
  return <Practice {...props} key={lesson(p).key} />;
}
function Practice(props: Edit & { journal?: string }) {
  const { p, set } = props;
  const [drill, start] = useState(false);
  const { key, title, story, ask, choices, why, labels, answer } = lesson(p);
  const l =
    p.stage === 3 && (p.logs.find((v) => v.id === props.journal) || p.logs[0]);
  const gap = l && gapInLog(l);
  const [next, target] = gap ? [logSteps[gap], "#log-" + gap] : nextStep(p);
  const [open, toggle] = useState(false),
    [choice, choose] = useState<number>(),
    [hint, show] = useState(false);
  const prompt = p.stage === 2 ? designPrompt(p) : "";
  const hasNotes = labels.some((_, i) => p.f[key + "_" + i]);
  const level = key + "_level",
    question = key + "_ask",
    done = choice === answer;
  function resume() {
    toggle(false);
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(target);
      el?.focus({ preventScroll: true });
      el?.scrollIntoView({ block: "center" });
    });
  }
  return (
    <section className="study">
      <div className="studyLine">
        <button className="goTask" onClick={resume}>
          <span>下一步</span>
          {next}
          <ArrowRight />
        </button>
        <button aria-expanded={open} onClick={() => toggle(!open)}>
          <Lightbulb />
          {open ? "收合練習" : "看例子，試一題"}
          <ChevronDown />
        </button>
      </div>
      {open && (
        <div className="exercise">
          {drill ? (
            <Drill {...props} back={() => start(false)} resume={resume} />
          ) : (
            <>
              <h3>{title}</h3>
              <p>{story}</p>
              <b>{ask}</b>
              {choices.map((v, i) => (
                <button
                  className="answerRow"
                  key={i}
                  aria-pressed={i === choice}
                  onClick={() => choose(i)}
                >
                  <span>{i ? "B" : "A"}</span>
                  {v}
                </button>
              ))}
              {choice === undefined ? (
                <button className="textlink" onClick={() => show(!hint)}>
                  {hint ? "收起線索" : "先給我線索"}
                </button>
              ) : null}
              {hint && choice === undefined && (
                <small>{standard[p.stage]}</small>
              )}
              {choice !== undefined && (
                <div role="status" className={"notice " + (done ? "" : "warn")}>
                  <b>{done ? "抓到關鍵了。" : "再比較兩個選項。"}</b>
                  {why}
                </div>
              )}
              <button className="drillLink" onClick={() => start(true)}>
                觀念診斷與獨立練習
                <ArrowRight />
              </button>
              {(done || hasNotes) && (
                <>
                  <h4>換成我的研究</h4>
                  <small>
                    把剛才的判斷用在自己的題目。以下都是練習筆記，不會改寫正式欄位。
                  </small>
                  <div className="organize">
                    {labels.map((v, i) => (
                      <Field
                        key={i}
                        label={v}
                        small
                        limit={150}
                        value={p.f[key + "_" + i]}
                        on={(x) => set(key + "_" + i, x)}
                      />
                    ))}
                  </div>
                  {prompt && (
                    <div className="notice">
                      <b>想一想　</b>
                      {prompt}
                    </div>
                  )}
                </>
              )}
              <div className="selfCheck">
                <h4>我現在能做到哪裡？</h4>
                <p>{standard[p.stage]}</p>
                <div className="tabs">
                  {ratings.map((r) => (
                    <button
                      key={r}
                      aria-pressed={p.f[level] === r}
                      onClick={() => set(level, p.f[level] === r ? "" : r)}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                {p.f[level] && (
                  <>
                    <Field
                      label="想請教的一件事（選填）"
                      small
                      limit={200}
                      value={p.f[question]}
                      on={(x) => set(question, x)}
                      placeholder="我試過……，但還不確定……"
                    />
                    <small>
                      送審時勾選「附上自評與提問」才會分享。練習筆記只保留在專案和完整備份中。
                    </small>
                  </>
                )}
                <button className="secondary" onClick={resume}>
                  回到研究欄位
                  <ArrowRight />
                </button>
              </div>
            </>
          )}
        </div>
      )}
      {!open && p.f[level] && (
        <small>
          <CheckCircle2 />
          {p.f[level]} · 可重新練習或調整自評
        </small>
      )}
    </section>
  );
}

export function Rubric({ p, go }: { p: Project; go: (s: number) => void }) {
  return (
    <details className="box">
      <summary>回顧六項自評</summary>
      <p>用同一組判準回看研究。自評和活動數分開，練習沒有分數。</p>
      {progress(p).length > 0 && (
        <details>
          <summary>獨立題自評 · {progress(p).length} 項</summary>
          {progress(p).map(({ c, level }) => (
            <div className="summaryItem" key={c.id}>
              {c.title} · {level}
            </div>
          ))}
        </details>
      )}
      {skillNames.map((k, i) => (
        <div className="rubric" key={k}>
          <b>{k}</b>
          <small>{standard[i]}</small>
          <span>{p.f[lesson(p, i).key + "_level"] || "尚未自評"}</span>
          <button
            className="textlink"
            onClick={() =>
              i === 5
                ? document
                    .querySelector<HTMLButtonElement>(
                      ".studyLine button[aria-expanded]",
                    )
                    ?.focus()
                : go(i)
            }
          >
            回到{stages[i]} ↑
          </button>
        </div>
      ))}
    </details>
  );
}
