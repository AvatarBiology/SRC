import { useState } from "react";
import { Field } from "./common";
import { bank, difficult } from "./concepts";
import { stages, uuid } from "./model";
import { stamp, type Attempt, type Entry, type Room } from "./review";
import { second, metrics, pairedRounds } from "./trial";
function Results({ rows, label }: { rows: Attempt[]; label: string }) {
  const m = metrics(rows);
  return (
    m && (
      <>
        <b>{label}</b>
        <div className="aggregate">
          <small>
            找到欄位的時間中位數<b>{m.median} 秒</b>
          </small>
          <small>
            平均重複講解<b>{m.repeats} 次</b>
          </small>
          <small>
            能獨立說明
            <b>
              {m.independent} / {m.n}
            </b>
          </small>
        </div>
      </>
    )
  );
}
type Props = {
  room: Room;
  busy: boolean;
  modify: (r: Room) => Promise<boolean>;
  entries: Entry[];
};
export function Pilot({ room, busy, modify, entries }: Props) {
  const rows = room.attempts || [];
  const [topic, change] = useState(rows[0]?.topic || bank[0].id);
  const c = bank.find((x) => x.id === topic) || bank[0];
  const list = rows.filter((v) => v.topic === c.id),
    pairs = pairedRounds(list);
  const requests = entries.map((e) => difficult(e.packet.sections));
  const counts = bank
    .map((t) => ({ t, count: requests.filter((v) => v.includes(t)).length }))
    .filter((x) => x.count)
    .sort((a, b) => b.count - a.count);
  return (
    <details className="box pilot">
      <summary>
        觀念診斷與課堂試教
        {counts.length ? " · " + counts.length + " 項待練習" : ""}
      </summary>
      {counts.length > 0 && (
        <>
          <p>
            各專案最新送審中，自願分享「需要再練」的份數。未分享的學生不列入。
          </p>
          <div className="row">
            {counts.map(({ t, count }) => (
              <button
                className="mini secondary"
                key={t.id}
                onClick={() => change(t.id)}
              >
                {t.title} · {count}
              </button>
            ))}
          </div>
        </>
      )}
      <label className="field">
        試教觀念
        <select value={c.id} onChange={(e) => change(e.target.value)}>
          {bank.map((o) => (
            <option key={o.id} value={o.id}>
              {o.method || stages[o.stage]} · {o.title}
              {rows.some((x) => x.topic === o.id) ? " ✓" : ""}
            </option>
          ))}
        </select>
      </label>
      <small>
        從「{stages[c.stage]}」{c.method ? "選「" + c.method + "」後" : ""}
        展開「看例子，試一題」，進入觀念診斷。以下只在教師工作台顯示。
      </small>
      <details>
        <summary>15 分鐘試教流程與追問</summary>
        <h4>前 5 分鐘 · 先讓學生自行找欄位</h4>
        <p>
          從進入階段開始計時，到找到能實際作答的欄位為止。卡住時再示範。
          {c.example}
        </p>
        <h4>中間 5 分鐘 · 收起提示，換情境</h4>
        <p>初次　{c.transfer}</p>
        <p>再試　{second[c.id]}</p>
        <small>
          再試安排在下一次課，換題後依相同觀念調整細節。先讓學生獨立說明，再給提示。
        </small>
        <h4>最後 5 分鐘 · 核對理由</h4>
        <p>初次可聽這兩點</p>
        <ul>
          {c.criteria.map((v) => (
            <li key={v}>{v}</li>
          ))}
        </ul>
        <p>需要提示時可以問　{c.hint}</p>
        <details>
          <summary>查看引導題的誤解與回應</summary>
          <p>{c.ask}</p>
          {c.options.map(([v, r], i) => (
            <div className="item" key={v}>
              <b>
                {i === c.correct ? "合理判斷" : "常見誤解"}　{v}
              </b>
              <p>{r}</p>
            </div>
          ))}
        </details>
      </details>
      <Observe
        key={c.id + JSON.stringify(room.roster)}
        room={room}
        busy={busy}
        modify={modify}
        list={list}
        topic={c.id}
      />
      {list.length > 0 && (
        <>
          {pairs.length ? (
            <>
              <p>同一代號、同一觀念的兩輪對照 · {pairs.length} 組</p>
              <Results rows={pairs.map((x) => x[0])} label="初次" />
              <Results rows={pairs.map((x) => x[1])} label="再試" />
              <small>
                只納入兩輪都有紀錄的組別。熟悉操作或題目難度也可能影響結果。
              </small>
            </>
          ) : (
            <>
              <Results rows={list} label="初次觀察" />
              <small>同一組完成再試後，才會顯示兩輪對照。</small>
            </>
          )}
          <details>
            <summary>檢視紀錄 · {list.length} 筆</summary>
            {list.map((v) => (
              <div key={v.id} className="item">
                <b>
                  {v.alias} · {v.round} · {v.result}
                </b>
                <small>
                  {stamp(v.date)}　{v.seconds} 秒　重複 {v.repeats} 次
                </small>
                {v.note && <p>{v.note}</p>}
                <button
                  className="danger mini"
                  disabled={
                    busy ||
                    (v.round === "初次" &&
                      list.some(
                        (l) => l.alias === v.alias && l.round === "再試",
                      ))
                  }
                  onClick={() => {
                    if (confirm("刪除此筆試教紀錄？若有再試，須先移除再試。"))
                      void modify({
                        ...room,
                        attempts: rows.filter((x) => x.id !== v.id),
                      });
                  }}
                >
                  刪除此筆
                </button>
              </div>
            ))}
          </details>
        </>
      )}
    </details>
  );
}
function Observe({
  room,
  busy,
  modify,
  list,
  topic,
}: Omit<Props, "entries"> & { list: Attempt[]; topic: string }) {
  const [alias, setAlias] = useState(room.roster[0]),
    [seconds, time] = useState(""),
    [repeats, times] = useState(""),
    [note, comment] = useState(""),
    [result, judge] = useState<Attempt["result"] | "">("");
  const records = list.filter((x) => x.alias === alias);
  const round = records.length ? "再試" : "初次";
  const full = records.length >= 2;
  function clear() {
    time("");
    times("");
    comment("");
    judge("");
  }
  const valid =
    /^\d+$/.test(seconds) &&
    +seconds <= 3600 &&
    /^\d+$/.test(repeats) &&
    +repeats <= 100;
  return (
    <details>
      <summary>記錄一次觀察</summary>
      <small>
        只用組別代號，手動記錄。儲存後隨教師工作台加密備份。切換觀念或代號會清空未存的表單。
      </small>
      <label className="field">
        觀察代號
        <select
          value={alias}
          onChange={(e) => {
            clear();
            setAlias(e.target.value);
          }}
        >
          {room.roster.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      {full ? (
        <p>這組已完成兩輪，可在下方檢視紀錄。</p>
      ) : (
        <>
          <b>{round}</b>
          <div className="pair">
            <Field
              small
              label="找到欄位秒數（0–3600）"
              value={seconds}
              on={time}
              limit={4}
            />
            <Field
              small
              label="重複講解次數（0–100）"
              value={repeats}
              on={times}
              limit={3}
            />
          </div>
          <label className="field">
            換題後的表現
            <select
              value={result}
              onChange={(e) => judge(e.target.value as Attempt["result"])}
            >
              <option value="">請選擇</option>
              {["能獨立說明", "提示後能說明", "仍需協助"].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          <Field
            small
            label="卡在哪裡（選填，請勿填個資）"
            value={note}
            on={comment}
            limit={200}
          />
          {(room.attempts?.length || 0) >= 3000 ? (
            <p>本班已達紀錄上限。</p>
          ) : (
            <button
              className="primary"
              disabled={!valid || !result || busy || !alias}
              onClick={async () => {
                if (!result || !valid || full) return;
                const v: Attempt = {
                  id: uuid(),
                  date: new Date().toISOString(),
                  alias,
                  round,
                  topic,
                  seconds: +seconds,
                  repeats: +repeats,
                  result,
                  note,
                };
                if (
                  await modify({
                    ...room,
                    attempts: [v, ...(room.attempts || [])],
                  })
                )
                  clear();
              }}
            >
              儲存{round}觀察
            </button>
          )}
        </>
      )}
    </details>
  );
}
