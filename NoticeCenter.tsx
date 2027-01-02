import { Inbox, Mail, X } from "lucide-react";
import { useEffect, useState, useRef } from "react";
import { language, tr } from "./i18n";
type Notice = {
  pinned: boolean;
  priority: number;
  id: string;
  destination?: string | null;
  title?: Record<string, string> | null;
  content: Record<string, string>;
  read: boolean;
  personal: boolean;
  starts: string;
};
export function NoticeCenter({
  idle,
  openPatches,
  renderReports,
}: {
  renderReports: (close: () => void) => React.ReactNode;
  idle: boolean;
  openPatches: () => void;
}) {
  const [urgent, highlight] = useState<{
    id: string;
    destination?: string | null;
    title?: Record<string, string> | null;
    content: Record<string, string>;
    ends: string;
    prompt: boolean;
  } | null>(null);
  const popup = useRef<HTMLDialogElement>(null);
  const attempted = useRef("");
  const [pending, queue] = useState("");
  useEffect(() => {
    if (!urgent) return;
    const timer = setTimeout(
      () => highlight(null),
      Math.min(2147483647, Math.max(0, Date.parse(urgent.ends) - Date.now())),
    );
    return () => clearTimeout(timer);
  }, [urgent]);
  useEffect(() => {
    if (!idle || !urgent?.prompt) return;
    function present() {
      if (
        !urgent ||
        document.hidden ||
        document.querySelector("dialog[open]") ||
        Date.parse(urgent.ends) <= Date.now()
      )
        return;
      if (pending === urgent.id && popup.current) {
        popup.current.showModal();
        queue("");
        return;
      }
      if (attempted.current === urgent.id) return;
      attempted.current = urgent.id;
      fetch("/api/v1/notices/prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: urgent.id }),
      })
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((d) => {
          if (d.shown && attempted.current === urgent.id) queue(urgent.id);
        })
        .catch(() => {
          attempted.current = "";
        });
    }
    present();
    document.addEventListener("close", present, true);
    return () => document.removeEventListener("close", present, true);
  }, [urgent, idle, pending]);
  const [rows, set] = useState<Notice[]>([]);
  const [signed, login] = useState(false);
  const [filter, choose] = useState("全部");
  const [page, turn] = useState(0);
  const [info, update] = useState({ more: false, unread: 0, through: "" });
  const filters = {
    全部: "all",
    未读: "unread",
    公告: "public",
    个人消息: "personal",
    战报: "all",
    已归档: "archive",
  };
  const [error, fail] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  function report(kind: string, ids: string[]) {
    if (!signed || !ids.length) return;
    void fetch("/api/v1/notices/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, ids }),
      keepalive: true,
    }).catch(() => {});
  }
  useEffect(() => {
    if (!signed || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver((entries) => {
      const shown = new Set<string>(),
        opened = new Set<string>();
      for (const e of entries) {
        if (document.hidden || !e.isIntersecting || !e.intersectionRect.height)
          continue;
        const el = e.target as HTMLElement;
        const id = el.dataset.noticeId;
        if (!id) continue;
        shown.add(id);
        if (el.tagName === "P") opened.add(id);
        observer.unobserve(el);
      }
      report("shown", [...shown]);
      report("opened", [...opened]);
    });
    document
      .querySelectorAll("[data-notice-id]")
      .forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [rows, signed, idle, urgent, filter]);
  function action(id: string, destination?: string | null) {
    const patches = destination === "patches";
    if (!patches && !destination?.startsWith("campaign:")) return null;
    return (
      <button
        onClick={() => {
          const card = patches
            ? null
            : document.getElementById("campaign-" + destination?.slice(9));
          if (!patches && !card) {
            alert(tr("活动不可用"));
            return;
          }
          report("clicked", [id]);
          modal.current?.close();
          popup.current?.close();
          if (patches) openPatches();
          else {
            card?.focus();
            card?.scrollIntoView({ block: "center" });
          }
        }}
      >
        {tr(patches ? "更新日志" : "查看活动")}
      </button>
    );
  }
  const generation = useRef(0);
  async function load() {
    const n = ++generation.current;
    try {
      const response = await fetch(
        "/api/v1/notices?page=" + page + "&filter=" + filters[filter],
        { cache: "no-store" },
      );
      if (!response.ok) throw Error();
      const data = await response.json();
      if (n !== generation.current) return;
      login(data.signed);
      if (!data.signed && filter === "战报") choose("全部");
      highlight(data.urgent);
      update(data);
      if (!data.rows.length && page > 0) {
        turn(page - 1);
        return;
      }
      set(
        data.rows.map((r: Notice) =>
          data.signed
            ? r
            : { ...r, read: !!localStorage.getItem("notice." + r.id) },
        ),
      );
      fail(false);
    } catch {
      if (n === generation.current) {
        fail(true);
        set([]);
      }
    }
  }
  useEffect(() => {
    function refresh() {
      if (!document.hidden) void load();
      else {
        generation.current++;
        highlight(null);
        set([]);
      }
    }
    refresh();
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      generation.current++;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [page, filter]);
  async function mark(ids: string[], archive = false, all = false) {
    const version = generation.current;
    try {
      if (signed) {
        const r = await fetch("/api/v1/notices/read", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(
            all
              ? { through: info.through }
              : { ids, archive, restore: filter === "已归档" },
          ),
        });
        if (!r.ok) throw Error();
      } else ids.forEach((id) => localStorage.setItem("notice." + id, "1"));
      if (version === generation.current) await load();
    } catch {
      fail(true);
    }
  }
  const unread = rows.filter((r) => !r.read);
  const items = rows.filter(
    (r) =>
      filter === "全部" ||
      filter === "已归档" ||
      (filter === "未读"
        ? !r.read
        : filter === "个人消息"
          ? r.personal
          : !r.personal),
  );
  return (
    <>
      {idle && urgent && (
        <>
          <button
            data-notice-id={urgent.id}
            className="urgentBanner"
            onClick={() => popup.current?.showModal()}
          >
            {tr("紧急")} ·{" "}
            {urgent.title?.[language] || urgent.content[language]}
          </button>
          <dialog
            key={urgent.id}
            className="noticeCenter urgentPrompt"
            ref={popup}
            aria-label={tr("紧急")}
          >
            <h2>
              {tr("紧急")} · {tr("公告")}
            </h2>
            <strong>{urgent.title?.[language]}</strong>
            <p data-notice-id={urgent.id}>{urgent.content[language]}</p>
            {action(urgent.id, urgent.destination)}
            <button onClick={() => popup.current?.close()}>{tr("关闭")}</button>
          </dialog>
        </>
      )}
      <button
        className="noticeTrigger"
        onClick={() => {
          modal.current?.showModal();
          void load();
        }}
      >
        <Mail size={18} aria-hidden /> {tr("消息中心")}{" "}
        {(signed ? info.unread : unread.length) > 0 && (
          <b>({signed ? info.unread : unread.length})</b>
        )}
      </button>
      <dialog ref={modal} className="noticeCenter" aria-label={tr("消息中心")}>
        <div className="noticeHeading">
          <h2>
            <Mail aria-hidden />
            {tr("消息中心")}
          </h2>
          <button
            aria-label={tr("关闭")}
            onClick={() => modal.current?.close()}
          >
            <X aria-hidden />
          </button>
        </div>
        <div className="noticeTabs" role="group" aria-label={tr("消息中心")}>
          {Object.keys(filters)
            .filter((k) => signed || !["个人消息", "战报", "已归档"].includes(k))
            .map((k) => (
              <button
                key={k}
                aria-pressed={filter === k}
                onClick={() => {
                  if (filter === k) return;
                  set([]);
                  turn(0);
                  choose(k);
                }}
              >
                {k === "公告" && language === "en" ? "Notices" : tr(k)}
              </button>
            ))}
        </div>
        {filter === "战报" && signed ? (
          <div className="noticeList" key="reports">
            {renderReports(() => modal.current?.close())}
          </div>
        ) : <>
        <div className="noticeTools">
          {signed ? (
            <button
              disabled={!info.unread}
              onClick={() => mark([], false, true)}
            >
              {tr("全部标为已读")}
            </button>
          ) : (
            <button
              disabled={!unread.length}
              onClick={() => mark(unread.map((r) => r.id))}
            >
              {tr("本页全部已读")}
            </button>
          )}
          {(page > 0 || info.more) && (
            <nav>
              <button
                disabled={!page}
                onClick={() => {
                  set([]);
                  turn(page - 1);
                }}
              >
                {tr("上一页")}
              </button>{" "}
              {page + 1}{" "}
              <button
                disabled={!info.more}
                onClick={() => {
                  set([]);
                  turn(page + 1);
                }}
              >
                {tr("下一页")}
              </button>
            </nav>
          )}
        </div>
        <div className="noticeList" key={filter + page}>
          {error ? (
            <p role="alert">{tr("消息同步失败")}</p>
          ) : !items.length ? (
            <p className="noticeEmpty">
              <Inbox size={42} aria-hidden />
              {tr("暂无记录")}
            </p>
          ) : (
            items.map((r) => (
              <article data-unread={!r.read} key={r.id} data-notice-id={r.id}>
                {r.pinned && <strong>{tr("置顶")} · </strong>}
                {r.priority > 0 && (
                  <strong>{tr(r.priority === 2 ? "紧急" : "重要")} · </strong>
                )}
                <small>
                  {tr(r.personal ? "个人消息" : "公告")} ·{" "}
                  {new Date(r.starts).toLocaleString(language)}
                </small>
                <h3>{r.title?.[language]}</h3>
                <p data-notice-id={r.id}>{r.content[language]}</p>
                {action(r.id, r.destination)}
                {!r.read && (
                  <button onClick={() => mark([r.id])}>{tr("标为已读")}</button>
                )}
                {signed && (
                  <button onClick={() => mark([r.id], filter !== "已归档")}>
                    {tr(filter === "已归档" ? "移回收件箱" : "归档")}
                  </button>
                )}
              </article>
            ))
          )}
        </div>
        </>}
      </dialog>
    </>
  );
}
