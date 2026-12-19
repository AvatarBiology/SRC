import { sharedTopics, topics, coaching } from "./priorities";
import { oralLabel } from "./review";
import { Pilot } from "./Pilot";
import {
  needs,
  hints,
  skillNames,
  ratings,
  standard,
  helpLabel,
} from "./study";
import { useState, useEffect, useRef } from "react";
import {
  GraduationCap,
  LockKeyhole,
  Download,
  Plus,
  Users,
  ArrowLeft,
  Trash2,
} from "lucide-react";
import { Field, Modal } from "./common";
import { uuid, stages, today } from "./model";
import { Preview, Comments } from "./Submission";
import {
  stored,
  persistBook,
  derive,
  unlock,
  lock,
  envelope,
  latest,
  readFile,
  packet,
  insert,
  sendFile,
  outcomes,
  differences,
  stamp,
  type Locked,
  type Book,
  type Access,
  type Room,
  type Entry,
  type Packet,
  type Response,
} from "./review";
import "./teacher.css";

function ReviewDesk({
  versions,
  update,
  back,
  busy,
}: {
  versions: Entry[];
  update: (x: Entry | null, key: string) => void;
  back: () => void;
  busy: boolean;
}) {
  const [index, select] = useState(0),
    [compare, pick] = useState(1);
  const current = versions[index] || versions[0],
    v = current.packet,
    old = versions[compare]?.packet;
  const delta = differences(v, old);
  return (
    <>
      <button className="textlink" onClick={back}>
        <ArrowLeft />
        班級總覽
      </button>
      <div className="panel">
        <span className="eyebrow">
          {v.alias}　/　{v.track}　/　共 {versions.length} 版
        </span>
        <h2>{v.title}</h2>
        <div className="pair">
          <label className="field">
            檢視版本
            <select
              value={index}
              onChange={(e) => {
                const i = +e.target.value;
                select(i);
                pick(i + 1);
              }}
            >
              {versions.map(({ packet: x }, i) => (
                <option key={x.key} value={i}>
                  第 {versions.length - i} 版 · {stamp(x.date)} ·{" "}
                  {x.key.slice(0, 8)}
                </option>
              ))}
            </select>
          </label>
          {index + 1 < versions.length && (
            <label className="field">
              比較基準
              <select value={compare} onChange={(e) => pick(+e.target.value)}>
                {versions.map(
                  ({ packet: x }, i) =>
                    i > index && (
                      <option key={x.key} value={i}>
                        第 {versions.length - i} 版 · {stamp(x.date)}
                      </option>
                    ),
                )}
              </select>
            </label>
          )}
        </div>
        {old && (
          <details className="box" open>
            <summary>
              版本差異 · {delta.filter((x) => x.changed).length} 個欄位變動
            </summary>
            <p>依送審檔的建立時間排序。未附上的片段可能仍保留在學生端。</p>
            <div className="miniLevels">
              {v.levels.map((n, i) => (
                <span key={i}>
                  {stages[i]} {old.levels[i]} → {n}
                </span>
              ))}
            </div>
            {delta
              .filter((x) => x.changed)
              .map((x) => (
                <div key={x.name}>
                  <h4>{x.name}</h4>
                  <div className="pair">
                    <div className="reviewPreview">
                      <small>先前</small>
                      <p>{x.old || "此版未附"}</p>
                    </div>
                    <div className="reviewPreview">
                      <small>本版</small>
                      <p>{x.current || "此版未附"}</p>
                    </div>
                  </div>
                </div>
              ))}
            {versions[compare].reply && (
              <>
                <h4>前次指導</h4>
                <Comments v={versions[compare].reply!} />
              </>
            )}
          </details>
        )}
        <details open={!old || undefined} className="box">
          <summary>本次送審全文</summary>
          <Preview v={v} />
        </details>
        <Respond
          key={v.key}
          entry={current}
          update={(x) => update(x, v.key)}
          busy={busy}
        />
        <button
          className="danger"
          disabled={busy}
          onClick={() => {
            if (confirm("刪除本版送審資料和回饋？")) update(null, v.key);
          }}
        >
          <Trash2 />
          刪除此版本
        </button>
      </div>
    </>
  );
}
function Respond({
  entry,
  update,
  busy,
}: {
  entry: Entry;
  update: (v: Entry) => void;
  busy: boolean;
}) {
  const [criterion, check] = useState(0);
  const v = entry.packet,
    r = entry.reply;
  const [status, change] = useState<Response["status"]>(r?.status || "請修訂"),
    [action, act] = useState(r?.action || ""),
    [comment, write] = useState(r?.comment || ""),
    [due, date] = useState(r?.due || "");
  const clean =
    r &&
    status === r.status &&
    action.trim() === r.action &&
    comment.trim() === r.comment &&
    due === r.due;
  return (
    <section className="box">
      <h3>個別指導</h3>
      {sharedTopics(v.sections).length > 0 && (
        <details className="versions">
          <summary>依核對方向加入下一步</summary>
          <small>
            以下為學生選擇分享的系統提示。請先核對送審內容，再選取建議加入行動草稿。
          </small>
          {sharedTopics(v.sections).map((topic) => {
            const line = coaching[topic];
            return (
              <div key={topic}>
                <b>{topic}</b>
                <button
                  className="textlink"
                  disabled={
                    action.includes(line) ||
                    action.length + line.length + 1 > 4000
                  }
                  onClick={() => act([action, line].filter(Boolean).join("\n"))}
                >
                  {line}
                </button>
              </div>
            );
          })}
        </details>
      )}
      {v.sections.some((s) => s.name === oralLabel) && (
        <details className="versions">
          <summary>回看答辯，指定下一輪練習</summary>
          <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {v.sections.find((s) => s.name === oralLabel)?.text}
          </p>
          <small>選取一項加入下一步草稿，可再編輯。</small>
          {[
            "指出一筆可查證的紀錄，分開說明觀察與推論。",
            "用最強的反例重寫結論，說明適用範圍。",
            "比較兩種可能解釋，說明還缺哪項證據。",
          ].map((line) => (
            <button
              className="textlink"
              key={line}
              disabled={
                action.includes(line) || action.length + line.length + 1 > 4000
              }
              onClick={() => act([action, line].filter(Boolean).join("\n"))}
            >
              {line}
            </button>
          ))}
        </details>
      )}
      <details className="box">
        <summary>按研究判準給回饋</summary>
        {v.sections.find((s) => s.name === helpLabel) && (
          <p style={{ whiteSpace: "pre-line" }}>
            {v.sections.find((s) => s.name === helpLabel)?.text}
          </p>
        )}
        <label className="field">
          評閱面向
          <select value={criterion} onChange={(e) => check(+e.target.value)}>
            {skillNames.map((k, i) => (
              <option key={i} value={i}>
                {k}
              </option>
            ))}
          </select>
        </label>
        <p>{standard[criterion]}</p>
        <small>點選判斷即可加入下方草稿，請再補充這份作品的具體依據。</small>
        <div className="row">
          {ratings.map((r) => {
            const line = skillNames[criterion] + " · " + r;
            return (
              <button
                className="secondary"
                key={r}
                disabled={comment.includes(line) || comment.length > 3950}
                onClick={() =>
                  write([comment, line].filter(Boolean).join("\n"))
                }
              >
                {r}
              </button>
            );
          })}
        </div>
        <p>{hints[criterion]}</p>
        <button
          className="textlink"
          disabled={action.includes(hints[criterion]) || action.length > 3900}
          onClick={() =>
            act([action, hints[criterion]].filter(Boolean).join("\n"))
          }
        >
          加入下一步草稿
        </button>
      </details>
      <div className="pair">
        <label className="field">
          審閱結果
          <select
            value={status}
            onChange={(e) => change(e.target.value as Response["status"])}
          >
            {outcomes.slice(1).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <Field type="date" label="回覆期限（選填）" value={due} on={date} />
      </div>
      <Field
        label="給學生的回饋"
        value={comment}
        limit={4000}
        on={write}
        placeholder="指出一個有依據的優點，再提出一個學生可以檢驗的問題。"
      />
      <Field label="下一步行動" value={action} limit={4000} on={act} />
      <small>
        切換版本或離開前請先儲存。修改後重新儲存會更新本版回饋。下載檔只含回饋、行動、狀態、期限與版本識別資料，未加密。
      </small>
      <div className="bar">
        <button
          className="primary"
          disabled={busy || !action.trim() || !comment.trim() || !!clean}
          onClick={() =>
            update({
              packet: v,
              reply: {
                type: "SRC-feedback-1",
                date: new Date().toISOString(),
                project: v.project,
                key: v.key,
                status,
                comment: comment.trim(),
                action: action.trim(),
                due,
              },
            })
          }
        >
          儲存回饋
        </button>
        {clean && (
          <button
            className="secondary"
            onClick={() => sendFile("SRC-回饋-" + v.key.slice(0, 8), r)}
          >
            <Download />
            下載回饋檔
          </button>
        )}
      </div>
    </section>
  );
}
type BoardProps = {
  book: Book;
  save: (next: Book) => Promise<boolean>;
  busy: boolean;
};
function Board({ book, save, busy }: BoardProps) {
  const [active, choose] = useState(""),
    [project, inspect] = useState(""),
    [filter, limit] = useState("全部"),
    [term, find] = useState("");
  const [setup, configure] = useState<"new" | "edit">(),
    [name, label] = useState(""),
    [roster, list] = useState("");
  const [pending, preview] = useState<Packet>(),
    [error, tell] = useState("");
  const room = book.rooms.find((v) => v.id === active) || book.rooms[0];
  const modify = (value: Room) =>
    save({ rooms: book.rooms.map((v) => (v.id === value.id ? value : v)) });
  function reset(id: string) {
    choose(id);
    inspect("");
    limit("全部");
    find("");
    tell("");
    preview(undefined);
  }
  const entries = room ? latest(room) : [],
    versions = room?.entries.filter((e) => e.packet.project === project) || [];
  const absent =
    room?.roster.filter((s) => !entries.some((e) => e.packet.alias === s)) ||
    [];
  function state(e: Entry) {
    return e.reply?.status || "待審閱";
  }
  function overdue(e: Entry) {
    return e.reply?.due && e.reply.due < today() && state(e) !== "本輪完成";
  }
  const waiting = entries.filter(
    (e) => !e.reply && needs(e.packet.sections).length,
  );
  const currentTopics = new Map(
    entries.map((e) => [e, sharedTopics(e.packet.sections)]),
  );
  const groups = topics
    .map((topic) => ({
      topic,
      count: entries.filter((e) => currentTopics.get(e)?.includes(topic))
        .length,
    }))
    .filter((v) => v.count)
    .sort((a, b) => b.count - a.count);
  const visible = entries.filter(
    (e) =>
      (filter === "全部" ||
        filter === state(e) ||
        currentTopics.get(e)?.some((t) => filter === "核對 · " + t) ||
        (filter === "主動求助" && waiting.includes(e)) ||
        (filter === "已逾期" && overdue(e))) &&
      (e.packet.alias + " " + e.packet.title)
        .toLowerCase()
        .includes(term.toLowerCase()),
  );
  const codes = roster.split(/[\s,，、]+/).filter(Boolean);
  const invalid =
    !name.trim() ||
    !codes.length ||
    codes.some((c) => c.length > 36) ||
    new Set(codes).size !== codes.length ||
    book.rooms.some(
      (r) => r.name === name.trim() && (setup === "new" || r !== room),
    );
  const missing =
    setup === "edit" &&
    (entries.some((v) => !codes.includes(v.packet.alias)) ||
      room.attempts?.some((v) => !codes.includes(v.alias)));
  if (versions.length)
    return (
      <ReviewDesk
        versions={versions}
        busy={busy}
        back={() => inspect("")}
        update={async (x, key) => {
          if (
            await modify({
              ...room,
              entries: room.entries.flatMap((v) =>
                v.packet.key !== key ? [v] : x ? [x] : [],
              ),
            })
          )
            if (!x) inspect("");
        }}
      />
    );
  return (
    <>
      <div className="bar">
        <h2>
          <Users /> 班級總覽
        </h2>
        <button
          className="primary"
          disabled={busy}
          onClick={() => {
            label("");
            list("");
            configure("new");
          }}
        >
          <Plus />
          建立班級
        </button>
      </div>
      {!room ? (
        <div className="box">
          <h3>開始第一次審閱</h3>
          <p>
            建立班級，分配不含姓名的代號。學生從「成果發表」下載送審檔後，自行交給你。你可以匯入檔案、比較修訂，再下載個別回饋交回學生。
          </p>
        </div>
      ) : (
        <>
          <div className="bar">
            <select
              aria-label="選擇班級"
              value={room.id}
              onChange={(e) => reset(e.target.value)}
            >
              {book.rooms.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
            <button
              className="secondary"
              onClick={() => {
                label(room.name);
                list(room.roster.join("\n"));
                configure("edit");
              }}
            >
              管理名單
            </button>
          </div>
          <div className="classPulse">
            {[
              [
                "已交代號",
                room.roster.length - absent.length + " / " + room.roster.length,
              ],
              ["待審閱", entries.filter((e) => !e.reply).length],
              [
                "需跟進",
                entries.filter((e) => !!e.reply && state(e) !== "本輪完成")
                  .length,
              ],
              ["已逾期", entries.filter(overdue).length],
            ].map(([k, v]) => (
              <div key={k}>
                <small>{k}</small>
                <b>{v}</b>
              </div>
            ))}
          </div>
          <small>按各專案最新一版計算，逾期項目包含在需跟進內。</small>
          <Pilot
            key={room.id}
            room={room}
            busy={busy}
            modify={modify}
            entries={entries}
          />
          {entries.length > 0 && (
            <details className="box">
              <summary>全班研究活動分布 · {entries.length} 份專案</summary>
              <p>
                每個專案只取最新送審版本。每階段有 3
                項活動，未記錄的項目仍可能在別處完成。數量不代表成績。
              </p>
              <div className="stageChart">
                {stages.map((s, i) => {
                  const count = entries.filter(
                    (e) => e.packet.levels[i] > 0,
                  ).length;
                  const empty = entries
                    .filter((e) => e.packet.levels[i] === 0)
                    .map((e) => e.packet.alias);
                  return (
                    <div key={s}>
                      <b>{s}</b>
                      <progress value={count} max={entries.length} />
                      <span>
                        {count} / {entries.length}
                      </span>
                      {!!empty.length && (
                        <small>
                          尚無紀錄　{[...new Set(empty)].join("、")}
                        </small>
                      )}
                    </div>
                  );
                })}
              </div>
            </details>
          )}
          {!!waiting.length && (
            <div className="notice">
              <b>主動求助 · {waiting.length} 份待審</b>
              <p>
                {skillNames
                  .map(
                    (k) =>
                      [
                        k,
                        waiting.filter((e) =>
                          needs(e.packet.sections).includes(k),
                        ).length,
                      ] as const,
                  )
                  .filter((v) => v[1])
                  .sort((a, b) => b[1] - a[1])
                  .map(([k, n]) => k + " " + n)
                  .join("　")}
              </p>
              <small>
                只統計最新送審檔中自願附上的「還需要引導」，每份可有多個面向。
              </small>
              <button
                className="textlink"
                onClick={() => {
                  limit(filter === "主動求助" ? "全部" : "主動求助");
                  find("");
                }}
              >
                {filter === "主動求助" ? "顯示全部" : "只看求助專案"}
              </button>
            </div>
          )}
          {groups.length > 0 && (
            <details className="box">
              <summary>
                全班優先核對方向 ·{" "}
                {entries.filter((e) => currentTopics.get(e)?.length).length}{" "}
                份有分享
              </summary>
              <p>
                只統計各專案最新送審版本，可能同時列入多個方向。未分享或未列出不代表已掌握。點選方向篩選下方專案。
              </p>
              {groups.map(({ topic, count }) => (
                <button
                  key={topic}
                  className="secondary"
                  aria-pressed={filter === "核對 · " + topic}
                  onClick={() => {
                    find("");
                    limit(
                      filter === "核對 · " + topic ? "全部" : "核對 · " + topic,
                    );
                  }}
                >
                  {topic} · {count} 份
                </button>
              ))}
            </details>
          )}
          {absent.length > 0 && (
            <details className="box">
              <summary>尚未送審 · {absent.length}</summary>
              <p>{absent.join("、")}</p>
            </details>
          )}
          <label className="field">
            匯入學生送審檔
            <input
              type="file"
              accept=".json"
              disabled={busy}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                tell("");
                preview(undefined);
                try {
                  const v = packet.parse(await readFile(file));
                  insert(room, v);
                  preview(v);
                } catch (ex) {
                  tell(
                    ex instanceof Error &&
                      ex.message.length < 45 &&
                      ex.message.includes("。")
                      ? ex.message
                      : "請確認選擇的是 SRC 送審檔。",
                  );
                }
              }}
            />
          </label>
          {error && (
            <div role="alert" className="notice warn">
              {error}
            </div>
          )}
          {pending && (
            <Modal
              title={"匯入至 " + room.name}
              close={() => preview(undefined)}
            >
              <Preview v={pending} />
              <p>代號和檔案無法驗證學生身分，請確認交件來源及班級。</p>
              <button
                disabled={busy}
                className="primary"
                onClick={async () => {
                  if (await modify(insert(room, pending))) reset(room.id);
                }}
              >
                確認匯入本班
              </button>
            </Modal>
          )}
          <div className="pair">
            <input
              aria-label="搜尋送審專案"
              placeholder="搜尋代號或專案"
              value={term}
              onChange={(e) => find(e.target.value)}
            />
            <select
              aria-label="審閱狀態"
              value={filter}
              onChange={(e) => limit(e.target.value)}
            >
              {[
                "全部",
                ...outcomes,
                "已逾期",
                "主動求助",
                ...groups.map((g) => "核對 · " + g.topic),
              ].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </div>
          {visible.map((e) => (
            <button
              key={e.packet.key}
              className="submissionRow"
              onClick={() => {
                tell("");
                inspect(e.packet.project);
                window.scrollTo(0, 0);
              }}
            >
              <b>{e.packet.alias}</b>
              <span>
                {e.packet.title}
                <small>
                  {e.packet.method} · {stamp(e.packet.date)} ·{" "}
                  {
                    room.entries.filter(
                      (x) => x.packet.project === e.packet.project,
                    ).length
                  }{" "}
                  版
                </small>
                <span className="stageDots">
                  {stages.map((s, i) => (
                    <span
                      key={s}
                      title={s + " · " + e.packet.levels[i] + " / 3"}
                    >
                      {s.slice(0, 2)} {e.packet.levels[i]}
                    </span>
                  ))}
                </span>
                {!!currentTopics.get(e)?.length && (
                  <small>優先核對　{currentTopics.get(e)?.join("、")}</small>
                )}
                {!e.reply && !!needs(e.packet.sections).length && (
                  <small>希望協助　{needs(e.packet.sections).join("、")}</small>
                )}
                {e.packet.help && (
                  <small>提問　{e.packet.help.slice(0, 72)}</small>
                )}
              </span>
              <span className={"tag " + (overdue(e) ? "warn" : "")}>
                {state(e)}
                {overdue(e) ? " · 已逾期" : ""}
              </span>
            </button>
          ))}
          {!visible.length && <p>目前沒有符合的送審專案。</p>}
        </>
      )}
      {setup && (
        <Modal
          title={setup === "new" ? "建立班級" : "管理名單"}
          close={() => configure(undefined)}
        >
          <Field label="班級名稱" small limit={36} value={name} on={label} />
          <Field
            label="學生或小組代號"
            placeholder="用逗號或換行分隔，例如 A01、A02"
            value={roster}
            on={list}
          />
          <small>
            代號不可重複，單一代號最多 36 字。請勿輸入學生姓名、學號或聯絡方式。
          </small>
          {missing && <p>名單須保留已有送審或試教資料的代號。</p>}
          <button
            className="primary"
            disabled={invalid || missing || busy}
            onClick={async () => {
              const next = {
                id: setup === "edit" ? room.id : uuid(),
                name: name.trim(),
                roster: codes,
                entries: setup === "edit" ? room.entries : [],
                attempts: setup === "edit" ? room.attempts : [],
              };
              if (
                await (setup === "edit"
                  ? modify(next)
                  : save({ rooms: [next, ...book.rooms] }))
              ) {
                reset(next.id);
                configure(undefined);
              }
            }}
          >
            儲存班級
          </button>
          {setup === "edit" && (
            <button
              className="danger"
              disabled={busy}
              onClick={async () => {
                if (
                  confirm("刪除本班及全部送審與回饋紀錄？請先備份。") &&
                  (await save({ rooms: book.rooms.filter((v) => v !== room) }))
                ) {
                  reset("");
                  configure(undefined);
                }
              }}
            >
              刪除班級
            </button>
          )}
        </Modal>
      )}
    </>
  );
}

export function Teacher({ temporary }: { temporary: boolean }) {
  const [vault, store] = useState<Locked>(),
    [imported, restore] = useState<Locked>(),
    [data, open] = useState<Book>(),
    [pass, type] = useState(""),
    [repeat, again] = useState("");
  const [status, report] = useState(""),
    [busy, wait] = useState(false),
    [ready, enable] = useState(false);
  const key = useRef<Access | undefined>(undefined);
  useEffect(() => {
    if (!temporary)
      stored()
        .then((v) => {
          store(v);
          enable(true);
        })
        .catch(() => report("無法開啟本機儲存。"));
  }, [temporary]);
  function exit() {
    key.current = undefined;
    open(undefined);
    type("");
    again("");
    report("");
  }
  async function save(next: Book) {
    if (busy || !key.current) return false;
    wait(true);
    report("");
    try {
      const v = await lock(next, key.current);
      await persistBook(v, vault?.iv);
      store(v);
      open(next);
      report("已加密保存於本機");
      return true;
    } catch {
      report("未能保存。請檢查容量及其他分頁，重新開啟後再試。");
      return false;
    } finally {
      wait(false);
    }
  }
  async function enter() {
    wait(true);
    report("");
    try {
      const file = imported || vault,
        a = await derive(pass, file?.salt),
        b = file ? await unlock(file, a) : { rooms: [] };
      const v = file || (await lock(b, a));
      if (!vault) await persistBook(v);
      key.current = a;
      store(v);
      open(b);
      restore(undefined);
      type("");
      again("");
    } catch {
      report("無法開啟，請檢查密碼、備份與其他分頁。");
    } finally {
      wait(false);
    }
  }
  if (temporary)
    return (
      <div className="notice">
        暫存模式不會讀取班級資料。請在教師自己的裝置使用一般模式。
      </div>
    );
  return (
    <section className="teacher">
      <div className="bar">
        <h1>
          <GraduationCap /> 教師工作台
        </h1>
        {data && vault && (
          <div className="row">
            <button
              className="secondary"
              onClick={() => sendFile("SRC-班級備份-" + today(), vault)}
            >
              <Download />
              下載加密備份
            </button>
            <button disabled={busy} onClick={exit}>
              <LockKeyhole />
              鎖定
            </button>
          </div>
        )}
      </div>
      <p>
        本機獨立管理，與 Google 帳號分開。請在私人裝置使用，切換到其他 SRC
        頁面時自動鎖定。僅保存已按下儲存的資料。
      </p>
      {status && (
        <div className="notice" role="status">
          {status}
        </div>
      )}
      {ready &&
        (data ? (
          <div className="panel">
            <Board book={data} save={save} busy={busy} />
            <details className="box">
              <summary>本機資料管理</summary>
              <p>
                還原其他備份前，請先下載加密備份。移除後會清空這個瀏覽器的所有班級和工作台密碼。學生工作室及已下載的檔案會保留。
              </p>
              <button
                disabled={busy}
                className="danger"
                onClick={async () => {
                  if (
                    prompt(
                      "確定已有備份？輸入「移除所有班級」以清空本機教師空間。",
                    ) !== "移除所有班級"
                  )
                    return;
                  wait(true);
                  try {
                    await persistBook(undefined, vault?.iv);
                    store(undefined);
                    exit();
                  } catch {
                    report("未移除，請確認其他分頁。");
                  } finally {
                    wait(false);
                  }
                }}
              >
                移除本機教師空間
              </button>
            </details>
          </div>
        ) : (
          <div className="panel gate">
            <h2>
              {vault
                ? "解鎖教師工作台"
                : imported
                  ? "還原加密備份"
                  : "建立本機教師空間"}
            </h2>
            <p>
              班級與審閱紀錄使用獨立密碼加密。無法代為找回密碼，請保留密碼及加密備份。清除瀏覽器資料會移除本機紀錄。
            </p>
            {!vault && (
              <label className="field">
                從班級備份還原（選填）
                <input
                  type="file"
                  accept=".json"
                  disabled={busy}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    restore(undefined);
                    report("");
                    if (file)
                      try {
                        restore(envelope.parse(await readFile(file, 17000000)));
                      } catch {
                        report("備份格式不符。");
                      }
                  }}
                />
              </label>
            )}
            <Field
              label="工作台密碼"
              type="password"
              value={pass}
              on={type}
              limit={200}
            />
            {!vault && !imported && (
              <Field
                label="再次輸入密碼"
                type="password"
                value={repeat}
                on={again}
                placeholder="至少 12 個字元，請勿使用 Google 密碼"
                limit={200}
              />
            )}
            <button
              className="primary"
              disabled={
                busy ||
                !pass ||
                (!vault &&
                  !imported &&
                  (pass.trim().length < 12 || pass !== repeat))
              }
              onClick={enter}
            >
              <LockKeyhole />
              {vault ? "解鎖" : imported ? "解密並還原" : "建立教師空間"}
            </button>
          </div>
        ))}
    </section>
  );
}
