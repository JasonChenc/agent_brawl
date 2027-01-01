import { createPortal } from "react-dom";
import { imageBase } from "./providerAddress";
import { Users, History, Megaphone, SlidersHorizontal, Images, CalendarDays, ListChecks, ChartColumn, Receipt, FlaskConical, ChevronRight } from "lucide-react";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { dictionaries, languageOf } from "./locale";
import "./admin.css";
import { campaignPreview } from "./campaignPreview";
import { ranks } from "./career";
import { themes, themeFor } from "./campaignThemes";
const lang = languageOf(navigator.language);
document.documentElement.lang = lang;
const t = (key: string) => dictionaries[lang][key] ?? key;
const BattleLab = React.lazy(() => import("./BattleLab"));
const roleNames = {
  root: "超级管理员",
  publisher: "公告发布人",
  editor: "运营编辑",
  audit: "审计员",
  support: "客服",
  service: "服务管理员",
  tester: "测试人员",
};
function Admin() {
  const [identity, update] = useState<any>(null);
  useEffect(() => {
    let generation = 0,
      timer;
    async function refresh() {
      const n = ++generation;
      clearTimeout(timer);
      try {
        const response = await fetch("/api/admin/identity", {
          cache: "no-store",
        });
        if (!response.ok) throw Error();
        const d = await response.json();
        if (generation !== n) return;
        update({ ...d, received: Date.now() });
        const delay = Math.min(
          60000,
          ...d.roles
            .filter((r) => r.expiresAt)
            .map((r) => Date.parse(r.expiresAt) - d.serverTime),
        );
        timer = setTimeout(refresh, Math.max(100, delay));
      } catch {
        if (n === generation) update(false);
      }
    }
    void refresh();
    window.addEventListener("focus", refresh);
    return () => {
      generation++;
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  if (!identity)
    return (
      <main>
        {identity === null ? (
          "…"
        ) : (
          <p role="alert">{t("无法读取，请检查登录状态和后台权限")}</p>
        )}
      </main>
    );
  return (
    <Dashboard
      identity={identity}
      key={JSON.stringify([
        identity.actor,
        identity.environment,
        identity.roles,
        identity.writable,
      ])}
    />
  );
}
function ServerTime({ identity }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <time>
      {t("服务器时间")}{" "}
      {new Date(identity.serverTime + now - identity.received)
        .toISOString()
        .slice(0, 19)
        .replace("T", " ")}{" "}
      UTC
    </time>
  );
}
async function adminWrite(url: string, options: RequestInit) {
  const response = await fetch(url, options);
  const id = response.headers.get("X-Request-Id");
  if (response.ok && id)
    window.dispatchEvent(new CustomEvent("admin-write", { detail: id }));
  return response;
}
const modules = {
  users: ["用户检索", Users], audit: ["访问审计", History], notices: ["公告", Megaphone],
  flags: ["功能开关", SlidersHorizontal], providers: ["生图服务", Images], campaigns: ["活动", CalendarDays],
  jobs: ["生图任务", ListChecks], reports: ["运营报表", ChartColumn], ledger: ["额度流水", Receipt], lab: ["测试实验室", FlaskConical]
} as const;
function accountName(a) {
  return a?.nickname || a?.providerName || a?.username || a?.id?.slice(0,8);
}
const results={win:"胜利",loss:"战败",draw:"平局"};
const filters: Record<string,{hint:string,options:string[][]}> = {
  users:{hint:"昵称、战士名、账号、ID 或完整邮箱",options:[["named","已设置昵称"],["unnamed","未设置昵称"]]},
  jobs:{hint:"账号或任务 ID",options:[["running","生图中"],["queued","排队中"],["failed","最近一次失败"],["review","待核对"],["idle","空闲"]]},
  reports:{hint:"战士名或战士 ID",options:[["wins","按胜率排序"]]},
  ledger:{hint:"账号或任务 ID",options:[["reserve","预留"],["release","释放"],["settle","扣减"],["refund","退回"],["campaign","活动奖励"],["compensation","定向补偿"]]},
  notices:{hint:"消息、批次或收件人 ID",options:[["public","公告"],["personal","个人消息"],["scheduled","待生效"],["live","投放中"],["expired","已过期"],["withdrawn","已撤回"]]},
  flags:{hint:"账号 ID，留空表示全服",options:[]}
};
function Dashboard({ identity }) {
  const [copies, setCopies] = useState<any[]>([null, null]);
  const [lastWrite, rememberWrite] = useState("");
  useEffect(() => {
    const listener = (e: CustomEvent) => rememberWrite(e.detail);
    window.addEventListener("admin-write", listener);
    return () => window.removeEventListener("admin-write", listener);
  }, []);
  const [query, change] = useState<{
    view: string;
    page: number;
    q: string;
    id: string;
    replay?: {from:string;until:string;mode:string;outcome:string;fighter:string};
    filter?: string;
    result?: string;
    anchor?: string;
  }>({
    view: identity.views[0],
    page: 0,
    q: "",
    id: "",
  });
  function set(next: typeof query) {
    show(null);
    change(next);
  }
  const [data, show] = useState<any>(null);
  const { view, page, q, id } = query;
  const [previous, remember] = useState(query);
  useEffect(() => {
    const controller = new AbortController();
    show(null);
    const email = view === "users" && q.includes("@");
    fetch(
      email
        ? "/api/admin/users/email"
        : "/api/admin/" +
            view +
            "?" +
            new URLSearchParams({
              q,
              id,
              page: String(page),
              filter:query.filter || "",
              ...(view==="detail" && query.replay ? {...query.replay,
                from:query.replay.from ? String(Date.parse(query.replay.from)):"",
                until:query.replay.until ? String(Date.parse(query.replay.until)):""}:{}),
              ...(view === "audit"
                ? { result: query.result || "", anchor: query.anchor || "" }
                : {}),
            }),
      {
        signal: controller.signal,
        ...(email
          ? {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email: q }),
            }
          : {}),
      },
    )
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        if (!controller.signal.aborted) show(d);
      })
      .catch(() => {
        if (!controller.signal.aborted) show({ error: true });
      });
    return () => controller.abort();
  }, [query]);
  useEffect(()=>{
    if(view==="detail" && data?.matches && (query.replay || page)) document.getElementById("replays")?.scrollIntoView();
  },[data,query]);
  const active = view === "detail" ? "users" : view;
  const jobProof = useAdminProof(identity);
  const writable = identity.writable.includes(active);
  return (
    <main className="consoleShell">
      <header>
        <strong>AGENT BRAWL <span> / {t("管理后台")}</span></strong>
        <span className={identity.environment}>
          {t(identity.environment === "production" ? "正式环境" : "测试环境")} ·{" "}
          {location.host}
        </span>
        <ServerTime identity={identity} />
        <small className="operator">
          {t("当前账号")} · {accountName(identity.self)} <span className="actorId">{identity.actor}</span>
        </small>
        {identity.roles.map((r) => (
          <small key={r.role}>
            {t(roleNames[r.role])} ·{" "}
            {r.expiresAt ? new Date(r.expiresAt).toISOString() : t("长期有效")}
          </small>
        ))}
      </header>
      <nav className="sideMenu">
        {Object.entries(modules).filter(([key]) => identity.views.includes(key)).map(([key, [label, Icon]]) => (
          <button key={key} aria-pressed={key === active}
            onClick={() => set({ view: key, page: 0, q: "", id: "" })}>
            <Icon size={18} aria-hidden />{t(label)}
          </button>
        ))}
      </nav>
      <section className="workspace">
        <header>
          <h1>{t(modules[active][0])}</h1>
          {data?.environment && <b>{t(writable ? "可写入" : "只读")}</b>}
        </header>
        {data?.environment && !writable && ["flags","providers","campaigns","notices","jobs"].includes(active) &&
          <p className="reason">{t("当前环境未开放此模块的写入权限。")}</p>}
      {lastWrite && identity.views.includes("audit") && view !== "audit" && (
        <button
          onClick={() => set({ view: "audit", q: lastWrite, id: "", page: 0 })}
        >
          {t("查看上次操作的审计记录")}
        </button>
      )}
      {view === "audit" && (
        <form
          key={q + ":" + query.result}
          className="compose"
          onSubmit={(e) => {
            e.preventDefault();
            const fields = new FormData(e.currentTarget);
            set({
              view,
              page: 0,
              id: "",
              q: String(fields.get("q")).trim(),
              result: String(fields.get("result")),
            });
          }}
        >
          <label>
            {t("账号、目标、操作或请求 ID")}
            <input name="q" maxLength={80} defaultValue={q} />
          </label>
          <label>
            {t("操作结果")}
            <select name="result" defaultValue={query.result || ""}>
              <option value="">{t("全部")}</option>
              {Object.entries(auditLabels).map(([key, value]) => (
                <option key={key} value={key}>
                  {t(value)}
                </option>
              ))}
            </select>
          </label>
          <button>{t("检索")}</button>
        </form>
      )}
      {filters[view] && (
        <form className="searchBar" key={JSON.stringify(query)} onSubmit={e=>{
          e.preventDefault();
          const fields=new FormData(e.currentTarget);
          const q=String(fields.get("q")).trim();
          set({...query,page:0,q,filter:q.includes("@") && view==="users" ? "" : String(fields.get("filter")||"")});
        }}>
          <input name="q" defaultValue={q} maxLength={view==="users"?254:80}
            aria-label={t("检索")} placeholder={t(filters[view].hint)} />
          {filters[view].options.length>0 && <select name="filter" defaultValue={query.filter||""} aria-label={t("筛选条件")}>
            <option value="">{t(view==="reports"?"按场次排序":"全部")}</option>
            {filters[view].options.map(([value,label])=><option key={value} value={value}>{t(label)}</option>)}
          </select>}
          <button type="submit">{t("检索")}</button>
          {(query.filter || q) && <button type="button" onClick={()=>set({view,q:"",page:0,id:""})}>{t("重置筛选")}</button>}
        </form>
      )}
      {!data ? (
        "…"
      ) : data.error ? (
        <p role="alert">{t("无法读取，请检查登录状态和后台权限")}</p>
      ) : view === "lab" ? (
        <React.Suspense fallback="…">
          <BattleLab
            t={t}
            copies={copies}
            clear={() => setCopies([null, null])}
          />
        </React.Suspense>
      ) : (
        <>
          {view === "ledger" ? (
            data.rows.map((r) => (
              <article key={r.job + r.action}>
                {new Date(r.createdAt).toLocaleString()} ·{" "}
                {t(
                  {
                    reserve: "预留",
                    release: "释放",
                    settle: "扣减",
                    campaign: "活动奖励",
                    compensation: "定向补偿",
                    refund: "退回",
                  }[r.action],
                )}{" "}
                {r.delta} · v{r.version}
                <small>
                  {r.accountId} · {r.job}
                </small>
              </article>
            ))
          ) : view === "reports" ? (
            <>
              <h2>{t("对战活跃与留存")}</h2>
              <small>
                {t("首条记录")} · {data.firstBattle?.slice(0, 10) ?? "—"} UTC
              </small>
              <p>
                {t(
                  "近 14 天按 UTC 统计主动发起对战的账号，留存为当日玩家在对应日期再次出战的比例。未结束的日期显示横线。",
                )}
              </p>
              {!data.activity.length && <p>{t("暂无记录")}</p>}
              {data.activity.map((r) => (
                <article key={r.day}>
                  <strong>
                    {r.day.slice(0, 10)} · {t("出战账号")} {r.active}
                  </strong>
                  {[
                    [t("次日留存"), r.next],
                    [t("第七日留存"), r.week],
                  ].map(([label, n]) => (
                    <small key={label}>
                      {label} ·{" "}
                      {n == null
                        ? "—"
                        : n +
                          " / " +
                          r.active +
                          " (" +
                          ((100 * n) / r.active).toFixed(1) +
                          "%)"}
                    </small>
                  ))}
                </article>
              ))}
              <h2>{t("活动参与和领奖")}</h2>
              <small>{t("按账号去重，达到各活动要求的有效场次即达标。")}</small>
              {!data.events.length && <p>{t("暂无记录")}</p>}
              {data.events.map((r) => (
                <article key={r.id}>
                  <small>
                    {t(r.theme === "checkin" ? "签到天数" : "达标场次")}{" "}
                    {r.goal}
                  </small>
                  <strong>
                    {t(campaignPreview(r, data.at, 0, false).phase)} ·{" "}
                    {new Date(r.starts).toLocaleString()}
                  </strong>
                  <small>{r.id}</small>
                  <p>
                    {t("有效挑战次数")} {r.games} · {t("参与人数")}{" "}
                    {r.participants} → {t("达标人数")} {r.qualified} →{" "}
                    {t("领奖人数")} {r.claimed}
                  </p>
                  <p>
                    {t("达标率")}{" "}
                    {r.participants
                      ? ((100 * r.qualified) / r.participants).toFixed(1) + "%"
                      : "—"}{" "}
                    · {t("达标后领奖率")}{" "}
                    {r.qualified
                      ? ((100 * r.claimed) / r.qualified).toFixed(1) + "%"
                      : "—"}{" "}
                    · {t("奖励总份数")} {r.grants}/{r.budget}
                  </p>
                  {(r.claimed !== r.grants ||
                    r.claimed > r.qualified ||
                    r.grants > r.budget) && (
                    <strong role="status">{t("奖励记录不一致，请核对")}</strong>
                  )}
                  <RewardLookup id={r.id} />
                </article>
              ))}
              <h2>{t("生图任务概览")}</h2>
              <p>
                {t("近 24 小时未完成占比")}{" "}
                {data.completed
                  ? ((100 * data.released) / data.completed).toFixed(1) + "%"
                  : "—"}{" "}
                ({data.released}/{data.completed})
              </p>
              <small>
                {t("按释放次数除以结算与释放总次数计算，含人工释放。")}{" "}
                {data.firstOutcome &&
                  new Date(data.firstOutcome).toLocaleString()}
              </small>
              {data.releaseAlerts?.length > 0 && (
                <section className="releaseAlerts" role="status">
                  <strong>{t("生图额度释放率偏高")}</strong>
                  <small>{t("近一小时同一配置释放至少 3 次且占比达到 20%，含人工释放。最多显示最近 10 个版本。")}</small>
                  {data.releaseAlerts.map(row => (
                    <div key={row.version}>
                      <b>v{row.version} · {(100 * row.released / row.total).toFixed(1)}% ({row.released}/{row.total})</b>
                      <time dateTime={row.last}>{new Date(row.last).toLocaleString()}</time>
                      <button onClick={() => set({view:"ledger", q:row.job, page:0, id:""})}>
                        {t("查看最近释放任务")}
                      </button>
                    </div>
                  ))}
                </section>
              )}
              {data.review > 0 && (
                <p role="status">
                  <button
                    onClick={() =>
                      set({ view: "jobs", page: 0, q: "review", id: "" })
                    }
                  >
                    {t("任务租约已过期，点击核对")} ({data.review})
                  </button>
                </p>
              )}
              <h2>
                {t("排位胜率与样本量")} · {data.ranked}
              </h2>
              <small>
                {t("按战士和 Build 统计留存排位战报，平局计入总场次。")}
              </small>
              <p>
                {data.since ? new Date(data.since).toLocaleString() : "—"} →{" "}
                {new Date(data.at).toLocaleString()} · #{data.revision}
              </p>
              <p>
                {t("生图中")} {data.active} · {t("最近一次失败")} {data.failed}
              </p>
              {data.rows.map((r) => (
                <article key={r.id + "@" + r.version}>
                  {r.name} · Build {r.version} ·{" "}
                  {((100 * r.wins) / r.games).toFixed(1)}% ({r.wins}/{r.games})
                  <small>{r.id}</small>
                </article>
              ))}
            </>
          ) : view === "jobs" ? (
            <>
              {data.writable && jobProof.field}
              <h2>
                {t("全服生图并发")} {data.occupied} / {data.capacity.limit}
              </h2>
              {data.worker && (
                <p role="status">
                  <strong>
                    {t(
                      data.worker.healthy
                        ? "独立进程扫描正常"
                        : "过去 30 秒未收到扫描记录，请检查独立进程",
                    )}
                  </strong>
                  <small>
                    {t("最近扫描")} ·{" "}
                    {data.worker.last
                      ? new Date(data.worker.last).toLocaleString()
                      : "—"}
                  </small>
                  <button onClick={() => set({ ...query })}>{t("刷新")}</button>
                </p>
              )}
              <p>{t("设为 0 暂停新任务，已有任务继续处理。")}</p>
              {data.writable && (
                <form
                  className="compose"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const values = new FormData(e.currentTarget);
                    const limit = Number(values.get("limit"));
                    if (
                      !confirm(
                        t("全服生图并发") +
                          " " +
                          data.capacity.limit +
                          " → " +
                          limit + " · " + t("等待队列上限") + " " + (data.capacity.queue ?? 0) + " → " + values.get("queue"),
                      )
                    )
                      return;
                    try {
                      const auth = await jobProof.read();
                      if (!auth) return;
                      const res = await adminWrite("/api/admin/jobs/capacity", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          ...auth,
                          version: data.capacity.version,
                          queue: Number(values.get("queue")),
                          limit,
                          reason: values.get("reason"),
                        }),
                      });
                      if (!res.ok) throw Error();
                      set({ ...query });
                    } catch {
                      alert(t("保存失败，请刷新重试"));
                    }
                  }}
                >
                  <label>
                    {t("并发上限")}
                    <input
                      required
                      type="number"
                      name="limit"
                      min={0}
                      max={32}
                      defaultValue={data.capacity.limit}
                    />
                  </label>
                  <label>
                    {t("等待队列上限")} ({data.waiting})
                    <input
                      type="number"
                      min={0}
                      max={100}
                      required
                      name="queue"
                      defaultValue={data.capacity.queue ?? 0}
                    />
                  </label>
                  <label>
                    {t("操作原因")}
                    <input required name="reason" maxLength={160} />
                  </label>
                  <button>{t("保存")}</button>
                </form>
              )}
              {data.rows.map((r) => (
                <article key={r.accountId}>
                  {r.job && (
                    <button
                      onClick={() =>
                        set({ view: "ledger", q: r.job, page: 0, id: "" })
                      }
                    >
                      {t("额度流水")}
                    </button>
                  )}
                  {r.accountId} · v{r.version ?? 0} · {t("剩余额度")}{" "}
                  {r.remaining}
                  <small>
                    {r.start ? new Date(r.start).toLocaleString() : "—"} ·{" "}
                    {t(
                      r.queued
                        ? "排队中"
                        : r.review
                          ? "待核对"
                          : r.running
                            ? "生图中"
                            : r.failed
                              ? "最近一次失败"
                              : "空闲",
                    )}
                    {r.job && <small>{r.job}</small>}
                  </small>
                  {(r.review || r.queued) && data.writable && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const reason = new FormData(e.currentTarget).get(
                          "reason",
                        );
                        if (
                          !confirm(
                            t(
                              r.queued
                                ? "取消排队任务？"
                                : "确认上游已失败并释放任务？",
                            ),
                          )
                        )
                          return;
                        try {
                          const auth = await jobProof.read();
                          if (!auth) return;
                          const res = await adminWrite(
                            r.queued
                              ? "/api/admin/jobs/cancel"
                              : "/api/admin/jobs/reconcile",
                            {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                ...auth,
                                accountId: r.accountId,
                                job: r.job,
                                reason,
                              }),
                            },
                          );
                          if (!res.ok) throw Error();
                          set({ ...query });
                        } catch {
                          alert(t("保存失败，请刷新重试"));
                        }
                      }}
                    >
                      <input
                        name="reason"
                        required
                        maxLength={160}
                        placeholder={t("操作原因")}
                      />
                      <button>{t(r.queued ? "取消排队" : "确认失败")}</button>
                    </form>
                  )}
                </article>
              ))}
            </>
          ) : view === "campaigns" ? (
            <Campaigns data={data} refresh={() => set({ ...query })} />
          ) : view === "providers" ? (
            <Providers
              data={data}
              refresh={() => set({ ...query })}
              page={page}
            />
          ) : view === "flags" ? (
            <Flags
              data={data}
              subject={q || "*"}
              choose={(q) => set({ ...query, page: 0, q })}
              refresh={() => set({ ...query })}
            />
          ) : view === "notices" ? (
            <Publisher data={data} refresh={() => set({ ...query })} />
          ) : (
            <div className="records">
            {view==="users" && <div className="rowHeader"><span>{t("公开昵称")} / {t("登录账号")}</span><span>ID</span></div>}
            {data.rows?.map((r) =>
              view === "users" ? (
                <button
                  className="row"
                  key={r.id}
                  onClick={() => {
                    remember(query);
                    set({ view: "detail", page: 0, id: r.id, q: "" });
                  }}
                >
                  <span className="initial">{Array.from(String(accountName(r)))[0]}</span>
                  <span>{accountName(r)}{r.nickname && r.username && r.username !== r.nickname && <small>{r.username}</small>}</span>
                  <small title={r.id}>ID · {r.id.slice(0,8)}</small><ChevronRight size={18} aria-hidden />
                </button>
              ) : (
                <article key={r.id}>
                  {new Date(r.createdAt).toLocaleString()} · {r.action} ·{" "}
                  {t(auditLabels[r.result] || r.result)}
                  <small>
                    {r.actor || "—"} → {r.target || "—"}
                  </small>
                  <details>
                    <summary>
                      {t("请求 ID")} · {r.requestId}
                    </summary>
                    <p>
                      {t("操作原因")} · {r.reason || "—"}
                    </p>
                    <small>{r.id}</small>
                    <button
                      onClick={() =>
                        set({ view, id: "", q: r.requestId, page: 0 })
                      }
                    >
                      {t("查看同一请求")}
                    </button>
                  </details>
                </article>
              ),
            )}
            </div>
          )}
          {data.account && (
            <>
              <button onClick={() => set(previous)}>{t("返回检索结果")}</button>
              {identity.views.includes("audit") && (
                <button
                  onClick={() => set({ view: "audit", q: id, page: 0, id: "" })}
                >
                  {t("查看账号审计")}
                </button>
              )}
              <h2>
                {accountName(data.account)} <small>{id}</small>
              </h2>
              {identity.views.includes("flags") && <button onClick={() => set({view:"flags", q:id, page:0, id:""})}>{t("功能开关")}</button>}
              <p>
                {t("剩余生图额度")} {data.quota.remaining} · {t("已用")}{" "}
                {data.quota.used} · {t("额外额度")} {data.quota.bonus}
              </p>
              {data.canCompensate && (
                <Compensation data={data} refresh={() => set({ ...query })} />
              )}
              <details>
                <summary>
                  {t("账号限制")} ({data.restrictions.length})
                </summary>
                {data.restrictions.map((r, i) => (
                  <p key={i}>
                    {t(featureNames[r.feature])} ·{" "}
                    {r.expiresAt
                      ? new Date(r.expiresAt).toLocaleString()
                      : t("长期有效")}
                  </p>
                ))}
              </details>
              <details>
                <summary>{t("最近 10 条领奖记录")}</summary>
                {!data.rewards.length && <p>{t("暂无记录")}</p>}
                {data.rewards.map((r) => (
                  <p key={r.campaignId}>
                    {new Date(r.createdAt).toLocaleString()} · {r.campaignId}
                  </p>
                ))}
              </details>
              {data.grants && (
                <Roles data={data} refresh={() => set({ ...query })} />
              )}
              <h2>{t("战士与构筑")}</h2>
              {data.fighters.map((f) => (
                <article key={f.id}>
                  <strong>{f.versions.at(-1)?.name}</strong> · Elo {f.elo} · Build {f.versions.length}
                  <small>{f.id}</small>
                  {f.versions
                    .map((v, i) => (
                      <details key={i}>
                        <summary>Build {i + 1}</summary>
                        {identity.views.includes("lab") && (
                          <div className="labCopies">
                            {["复制到左方", "复制到右方"].map((label, side) => (
                              <button
                                type="button"
                                key={label}
                                onClick={() => {
                                  const copy = {
                                    build: structuredClone(v),
                                    label: v.name + " · Build " + (i + 1),
                                    id: f.id,
                                  };
                                  setCopies((old) =>
                                    old.map((item, j) =>
                                      j === side ? copy : item,
                                    ),
                                  );
                                }}
                              >
                                {t(label)}
                              </button>
                            ))}
                            <small>
                              {t("实验室副本")} ·{" "}
                              {copies.map((c) => c?.label ?? "—").join(" × ")}
                            </small>
                          </div>
                        )}
                        <BuildReader value={v} previous={f.versions[i-1]} index={i} />
                      </details>
                    ))
                    .reverse()}
                </article>
              ))}
              <h2 id="replays">{t("对局回放")} · {data.matchCount}</h2>
              <form className="replaySearch" onSubmit={e=>{
                e.preventDefault();
                const values = new FormData(e.currentTarget);
                const get=(key:string)=>String(values.get(key)||"");
                if(get("until") && get("from")>=get("until")) return alert(t("结束时间须晚于开始时间"));
                set({view,id,page:0,q:get("opponent").trim(),replay:{
                  from:get("from"),until:get("until"),mode:get("mode"),fighter:get("fighter"),outcome:get("outcome")
                }});
              }}>
                <label>{t("对手")}<input name="opponent" maxLength={80} defaultValue={q} placeholder={t("战士名或战士 ID")} /></label>
                <label>{t("己方战士")}<select name="fighter" defaultValue={query.replay?.fighter}>
                  <option value="">{t("全部")}</option>
                  {data.fighters.map(f=><option key={f.id} value={f.id}>{f.versions.at(-1)?.name || f.id}</option>)}
                </select></label>
                <label>{t("开始时间")}<input name="from" type="datetime-local" defaultValue={query.replay?.from}/></label>
                <label>{t("结束时间（不含）")}<input name="until" type="datetime-local" defaultValue={query.replay?.until}/></label>
                <label>{t("对局模式")}<select name="mode" defaultValue={query.replay?.mode}>
                  <option value="">{t("全部")}</option>
                  {data.modes.map(m=><option key={m} value={m}>{t(m)}</option>)}
                </select></label>
                <label>{t("胜负")}<select name="outcome" defaultValue={query.replay?.outcome}>
                  <option value="">{t("全部")}</option>
                  {Object.entries(results).map(([key,label])=><option key={key} value={key}>{t(label)}</option>)}
                </select></label>
                <button type="submit">{t("检索")}</button>
                <button type="button" onClick={()=>set({view,id,q:"",page:0,replay:{from:"",until:"",mode:"",fighter:"",outcome:""}})}>{t("重置筛选")}</button>
              </form>
              <div className="matchList">
              {data.matches.map(m=>(
                <a key={m.id} href={"/?match="+encodeURIComponent(m.id)} target="_blank" rel="noreferrer">
                  <time>{new Date(m.at).toLocaleString()}</time>
                  <span>{m.names[m.side]} <small>Build {m.versions[m.side]}</small></span>
                  <span>VS</span><span>{m.names[1-m.side]} <small>Build {m.versions[1-m.side]}</small></span>
                  <small>{m.mode?t(m.mode):"—"}</small>
                  <b className={m.result}>{m.result?t(results[m.result]):"—"}</b>
                  <span>↗</span>
                </a>
              ))}
              </div>
            </>
          )}
          {!(data.matches ?? data.rows).length && <p>{t("暂无记录")}</p>}
          <nav>
            <button
              disabled={!page}
              onClick={() =>
                set({ ...query, page: page - 1, anchor: data.anchor })
              }
            >
              ←
            </button>
            {page + 1}
            <button
              disabled={
                view === "detail" ? (page+1)*25>=data.matchCount : view === "audit"
                  ? !data.more
                  : Math.max(
                      (data.matches ?? data.rows).length,
                      data.drafts?.length ?? 0,
                      data.events?.length ?? 0,
                    ) < 25
              }
              onClick={() =>
                set({ ...query, page: page + 1, anchor: data.anchor })
              }
            >
              →
            </button>
          </nav>
        </>
      )}
      </section>
    </main>
  );
}
function buildFields(value, path="", fields=new Map<string,string>()) {
  if (value && typeof value === "object" && Object.keys(value).length) {
    for (const [k,v] of Object.entries(value)) buildFields(v,path ? path+"."+k : k,fields);
  } else fields.set(path,JSON.stringify(value));
  return fields;
}
function BuildReader({value,previous,index}) {
  const [search,find]=useState("");
  const [changes,compare]=useState(false);
  const [status,feedback]=useState("");
  const json=JSON.stringify(value,null,2);
  const current=buildFields(value), before=previous?buildFields(previous):new Map();
  const keys=[...new Set([...current.keys(),...before.keys()])].filter(k=>
    (!changes || before.get(k)!==current.get(k)) &&
    [k,current.get(k),before.get(k)].join(" ").toLowerCase().includes(search.toLowerCase()));
  return <section className="buildReader">
    <div className="buildTools">
      <input type="search" placeholder={t("搜索字段或值")} aria-label={t("搜索字段或值")} value={search} onChange={e=>find(e.target.value)} />
      {previous && <button aria-pressed={changes} onClick={()=>compare(!changes)}>{t("仅看变更")}</button>}
      <button onClick={async()=>{try{await navigator.clipboard.writeText(json);feedback("已复制")}catch{feedback("复制失败")}}}>{t("复制 JSON")}</button>
      <span role="status">{t(status)}</span>
    </div>
    <div className="buildTable"><table>
      <thead><tr><th>{t("字段")}</th>{previous && <th>Build {index}</th>}<th>Build {index+1}</th></tr></thead>
      <tbody>{keys.map(k=><tr key={k} className={previous && before.get(k)!==current.get(k)?"changed":""}>
        <th scope="row">{k}</th>{previous && <td>{before.get(k)??"—"}</td>}<td>{current.get(k)??"—"}</td>
      </tr>)}</tbody></table>{!keys.length && <p>{t("暂无记录")}</p>}</div>
    <details><summary>JSON</summary><pre>{json.split(/("(?:[^"\\]|\\.)*"(?=\s*:))/g).map((part,i)=>i%2?<b key={i}>{part}</b>:part)}</pre></details>
  </section>
}
function Roles({ data, refresh }) {
  const proof = useAdminProof(data);
  const [error, fail] = useState(false);
  const names = roleNames;
  return (
    <details>
      <summary>{t("后台权限")}</summary>
      {data.canGrant && proof.field}
      {Object.keys(names).map((role) => {
        if (data.environment === "production" && role === "tester") return null;
        const current = data.grants.find((g) => g.role === role);
        return (
          <article key={role}>
            {t(names[role])} · {t(current ? "已授权" : "未授权")}{" "}
            {current?.expiresAt && new Date(current.expiresAt).toLocaleString()}
            {data.canGrant && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const fields = new FormData(e.currentTarget);
                  if (
                    !confirm(
                      [
                        data.account.id,
                        t(names[role]),
                        t(current ? "撤销授权" : "授予权限"),
                      ].join(" · "),
                    )
                  )
                    return;
                  try {
                    const auth = await proof.read();
                    if (!auth) return;
                    const result = await adminWrite("/api/admin/grants", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        id: data.account.id,
                        role,
                        grant: !current,
                        ...auth,
                        reason: fields.get("reason"),
                        expires: fields.get("expires")
                          ? new Date(
                              String(fields.get("expires")),
                            ).toISOString()
                          : null,
                      }),
                    });
                    if (!result.ok) throw Error();
                    refresh();
                  } catch {
                    fail(true);
                  }
                }}
              >
                <input
                  name="reason"
                  placeholder={t("操作原因")}
                  maxLength={160}
                  required
                />
                {!current && role !== "root" && (
                  <input
                    name="expires"
                    type="datetime-local"
                    aria-label={t("结束时间")}
                  />
                )}
                <button>{t(current ? "撤销授权" : "授予权限")}</button>
              </form>
            )}
          </article>
        );
      })}
      {error && <p role="alert">{t("保存失败，请刷新重试")}</p>}
    </details>
  );
}
function RewardLookup({ id }) {
  const [result, setResult] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  async function lookup(q: string, page = 0) {
    setBusy(true);
    try {
      const response = await fetch(
        "/api/admin/rewards?" +
          new URLSearchParams({ q, id, page: String(page) }),
      );
      if (!response.ok) throw Error();
      setResult({ ...(await response.json()), q, page });
    } catch {
      setResult({ error: true });
    } finally {
      setBusy(false);
    }
  }
  return (
    <details>
      <summary>{t("核对挑战与领奖记录")}</summary>
      <form
        className="compose"
        onSubmit={(e) => {
          e.preventDefault();
          void lookup(
            String(new FormData(e.currentTarget).get("account")).trim(),
          );
        }}
      >
        <label>
          {t("账号 ID")}
          <input
            name="account"
            required
            maxLength={80}
            disabled={busy}
            onChange={() => setResult(null)}
          />
        </label>
        <button disabled={busy}>{t("查询")}</button>
      </form>
      {result &&
        (result.error ? (
          <p role="alert">{t("查询失败")}</p>
        ) : (
          <>
            <p>
              {t("有效挑战次数")} {result.total} ·{" "}
              {result.grant
                ? t("已领取") +
                  " " +
                  new Date(result.grant.createdAt).toLocaleString()
                : t("无领奖记录")}
            </p>
            {result.rows.map((r) => (
              <div key={r.matchId}>
                {r.day} UTC · {r.matchId}
              </div>
            ))}
            {result.page > 0 && (
              <button
                disabled={busy}
                onClick={() => lookup(result.q, result.page - 1)}
              >
                {t("上一页")}
              </button>
            )}
            {(result.page + 1) * 25 < result.total && (
              <button
                disabled={busy}
                onClick={() => lookup(result.q, result.page + 1)}
              >
                {t("下一页")}
              </button>
            )}
          </>
        ))}
    </details>
  );
}
function CampaignLab({ row }) {
  const [clock, setClock] = useState("");
  const [progress, setProgress] = useState(row.goal);
  const [claimed, setClaimed] = useState(false);
  const result = campaignPreview(
    row,
    clock ? Date.parse(clock) : Date.now(),
    progress,
    claimed,
  );
  return (
    <details>
      <summary>{t("活动试算（不发奖）")}</summary>
      <div className="compose">
        <label>
          {t("模拟时间（本地）")}
          <input
            type="datetime-local"
            value={clock}
            onChange={(e) => setClock(e.target.value)}
          />
        </label>
        <label>
          {t("有效挑战次数")}
          <input
            type="number"
            min="0"
            value={progress}
            onChange={(e) =>
              setProgress(Math.max(0, Math.floor(Number(e.target.value))))
            }
          />
        </label>
        <label>
          <input
            style={{ width: "auto", display: "inline" }}
            type="checkbox"
            checked={claimed}
            onChange={(e) => setClaimed(e.target.checked)}
          />
          {t("已领取")}
        </label>
      </div>
      <output>
        {t(result.phase)} · {t(result.reward)}
      </output>
    </details>
  );
}
function CampaignCalendar() {
  const [month, move] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const [rows, show] = useState<any[]>([]);
  const [error, fail] = useState(false);
  const day = (n: number) => new Date(month.getFullYear(), month.getMonth(), n);
  const count = new Date(
    month.getFullYear(),
    month.getMonth() + 1,
    0,
  ).getDate();
  useEffect(() => {
    const c = new AbortController();
    show([]);
    fail(false);
    fetch(
      "/api/admin/campaigns?q=" +
        month.getTime() +
        "," +
        day(count + 1).getTime(),
      { signal: c.signal },
    )
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        if (!c.signal.aborted) show(d.rows);
      })
      .catch(() => {
        if (!c.signal.aborted) fail(true);
      });
    return () => c.abort();
  }, [month]);
  return (
    <details className="calendar">
      <summary>
        {t("活动日历")} · {Intl.DateTimeFormat().resolvedOptions().timeZone}
      </summary>
      <button
        onClick={() =>
          move(new Date(month.getFullYear(), month.getMonth() - 1, 1))
        }
      >
        ←
      </button>
      <strong>
        {month.toLocaleDateString(lang, { year: "numeric", month: "long" })}
      </strong>
      <button onClick={() => move(day(count + 1))}>→</button>
      {error && <p role="alert">{t("查询失败")}</p>}
      <div className="days">
        {Array.from({ length: count }, (_, i) => {
          const from = day(i + 1),
            to = day(i + 2);
          const events = rows.filter(
            (r) => Date.parse(r.starts) < +to && Date.parse(r.deadline) > +from,
          );
          return (
            <div
              key={i}
              style={
                i === 0 ? { gridColumnStart: from.getDay() + 1 } : undefined
              }
            >
              <small>
                {from.toLocaleDateString(lang, {
                  day: "numeric",
                  weekday: "short",
                })}
              </small>
              {events.map((r) => (
                <span
                  key={r.id}
                  className={
                    r.paused
                      ? "paused"
                      : Date.parse(r.ends) <= +from
                        ? "claim"
                        : "active"
                  }
                >
                  {t(
                    r.paused
                      ? "暂停"
                      : Date.parse(r.ends) <= +from
                        ? "仅领奖"
                        : "挑战",
                  )}
                </span>
              ))}
            </div>
          );
        })}
      </div>
      {rows.map((r) => (
        <article key={r.id}>
          <strong>{t(themeFor(r.theme)?.title ?? "活动")}</strong>
          <p>
            {new Date(r.starts).toLocaleString()} —{" "}
            {new Date(r.ends).toLocaleString()}
          </p>
          <small>
            {t("领奖截止")} {new Date(r.deadline).toLocaleString()}
          </small>
        </article>
      ))}
    </details>
  );
}
function Compensation({ data, refresh }) {
  const proof = useAdminProof(data);
  const [busy, wait] = useState(false);
  const [failed, fail] = useState(false);
  return (
    <details className="compensation">
      <summary>{t("定向补偿")}</summary>
      <form
        className="compose"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const accountId = data.account.id,
            ticket = f.get("ticket"),
            reason = f.get("reason");
          if (
            !confirm(
              [
                data.account.nickname,
                accountId,
                t("补发 1 次生图额度"),
                t("永久"),
                ticket,
                reason,
              ].join(" · "),
            )
          )
            return;
          wait(true);
          try {
            const auth = await proof.read();
            if (!auth) return;
            const r = await adminWrite("/api/admin/compensation", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                accountId,
                ticket,
                reason,
                ...auth,
              }),
            });
            if (!r.ok) throw Error();
            alert(
              t(
                (await r.json()).duplicate
                  ? "该工单已补发"
                  : "补偿已到账，已增加 1 次生图额度。",
              ),
            );
            refresh();
          } catch {
            fail(true);
          } finally {
            wait(false);
          }
        }}
      >
        <label>
          {t("工单编号")}
          <input
            name="ticket"
            required
            maxLength={64}
            pattern="[A-Za-z0-9_\-]+"
          />
        </label>
        <label>
          {t("操作原因")}
          <input name="reason" required maxLength={160} />
        </label>
        {proof.field}
        <button disabled={busy}>{t("补发 1 次生图额度")}</button>
      </form>
      {failed && <p role="alert">{t("保存失败，请刷新重试")}</p>}
    </details>
  );
}
function useAdminProof(data) {
  const dialog = React.useRef<HTMLDialogElement>(null);
  const input = React.useRef<HTMLInputElement>(null);
  function cancel() {
    if (input.current) input.current.value = "";
    dialog.current?.close();
  }
  async function read(): Promise<{ password?: string } | null> {
    if (data.environment !== "production") return {};
    const modal = dialog.current;
    const field = input.current;
    if (!modal || !field || modal.open) return null;
    modal.returnValue = "";
    modal.showModal();
    field.focus();
    await new Promise<void>(resolve =>
      modal.addEventListener("close", () => resolve(), { once: true }),
    );
    const password = field.value;
    field.value = "";
    return modal.returnValue === "submit" && password ? { password } : null;
  }
  return {
    read,
    field: data.environment === "production" && createPortal(
      <dialog ref={dialog} onCancel={cancel} className="adminProof" aria-label={t("重新输入管理员密码")}>
        <form method="dialog" onSubmit={event => event.stopPropagation()}>
          <label>
            {t("重新输入管理员密码")}
            <input required type="password" ref={input} autoComplete="current-password" />
          </label>
          <div>
            <button type="button" onClick={cancel}>{t("取消")}</button>
            <button type="submit" value="submit">{t("验证并提交")}</button>
          </div>
        </form>
      </dialog>, document.body,
    ),
  };
}
function Campaigns({ data, refresh }) {
  const proof = useAdminProof(data);
  const [daily, setDaily] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [editing, edit] = useState<any>(null);
  const [error, fail] = useState(false);
  async function send(body) {
    if (!confirm(t("确认操作？"))) return;
    try {
      const auth = body.action === "save" ? {} : await proof.read();
      if (!auth) return;
      const res = await adminWrite("/api/admin/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, ...auth }),
      });
      if (!res.ok) {
        setConflict((await res.json()).error === "schedule");
        throw Error();
      }
      refresh();
    } catch {
      fail(true);
    }
  }
  return (
    <>
      <h2>{t("活动主题")}</h2>
      <CampaignCalendar />
      {data.enabled && proof.field}
      <p>
        {t(
          daily
            ? "每天签到一次，UTC 零点重置，达标可领取一次生图机会。"
            : "指定玩家挑战，每名对手每天计一次，达标可领取一次生图机会。",
        )}
      </p>
      {data.enabled && (
        <form
          key={editing?.id ?? "new"}
          className="compose"
          onSubmit={(e) => {
            e.preventDefault();
            const fields = new FormData(e.currentTarget);
            const direct =
              (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
                "value",
              ) === "publish";
            void send({
              id: editing?.id ?? crypto.randomUUID(),
              version: editing?.version ?? 0,
              action: direct ? undefined : "save",
              theme: fields.get("theme"),
              goal: Number(fields.get("goal")),
              durationHours: Number(fields.get("durationHours")),
              claimHours: Number(fields.get("claimHours")),
              start: fields.get("start")
                ? new Date(String(fields.get("start"))).toISOString()
                : direct
                  ? Date.now()
                  : null,
              budget: Number(fields.get("budget")),
              rollout: Number(fields.get("rollout")),
            });
          }}
        >
          <label>
            {t("活动主题")}
            <select
              name="theme"
              defaultValue={editing?.theme ?? "storm"}
              onChange={(e) => {
                const checkin = e.target.value === "checkin";
                setDaily(checkin);
                const form = e.currentTarget.form!;
                const goal = form.elements.namedItem(
                  "goal",
                ) as HTMLInputElement;
                const duration = form.elements.namedItem(
                  "durationHours",
                ) as HTMLInputElement;
                if (checkin && +goal.value > Math.ceil(+duration.value / 24))
                  goal.value = String(Math.ceil(+duration.value / 24));
              }}
            >
              {Object.entries(themes).map(([key, v]) => (
                <option key={key} value={key}>
                  {t(v.title)} {v.weather ? " · " + t(v.weather) : " · UTC"}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("达标场次或签到天数")}
            <input
              name="goal"
              type="number"
              min={1}
              max={50}
              required
              defaultValue={editing?.goal ?? 3}
            />
          </label>
          <label>
            {t("挑战时长（小时）")}
            <input
              name="durationHours"
              type="number"
              required
              min={6}
              max={720}
              defaultValue={editing?.durationHours ?? 48}
            />
          </label>
          <label>
            {t("额外领奖时间（小时）")}
            <input
              name="claimHours"
              type="number"
              required
              min={0}
              max={24}
              defaultValue={editing?.claimHours ?? 24}
            />
          </label>
          <label>
            {t("开始时间，留空在发布时开始")}
            <input
              type="datetime-local"
              name="start"
              defaultValue={
                editing?.starts
                  ? new Date(
                      Date.parse(editing.starts) -
                        new Date(editing.starts).getTimezoneOffset() * 60000,
                    )
                      .toISOString()
                      .slice(0, 16)
                  : ""
              }
            />
          </label>
          <label>
            {t("奖励总份数")}
            <input
              type="number"
              name="budget"
              min={1}
              max={10000}
              defaultValue={editing?.budget}
              required
            />
          </label>
          <label>
            {t("开放比例（%）")}
            <input
              type="number"
              name="rollout"
              min={0}
              max={100}
              defaultValue={editing?.rollout ?? 100}
              required
            />
          </label>
          <button>{t("保存草稿")}</button>
          {editing ? (
            <button
              type="button"
              onClick={() => {
                setDaily(false);
                edit(null);
              }}
            >
              {t("取消")}
            </button>
          ) : (
            !data.dual && <button value="publish">{t("发布活动")}</button>
          )}
        </form>
      )}
      {data.enabled && data.dual && (
        <p>{t("双人审核已开启，需另一位管理员批准。")}</p>
      )}
      {data.drafts.map((d) => {
        const own = d.owner === data.actor;
        const act = (action) => send({ id: d.id, version: d.version, action });
        return (
          <article key={d.id}>
            <strong>
              {t(d.status === "draft" ? "草稿" : "待审核")} · v{d.version} ·{" "}
              {t(themeFor(d.theme)?.title ?? "活动")} · {d.owner}·{" "}
              {t(d.theme === "checkin" ? "签到天数" : "达标场次")} {d.goal}·{" "}
              {t("挑战时长（小时）")} {d.durationHours} ·{" "}
              {t("额外领奖时间（小时）")} {d.claimHours}
            </strong>
            <p>
              {d.starts ? new Date(d.starts).toLocaleString() : t("发布时开始")}{" "}
              · {t("奖励总份数")} {d.budget} · {t("开放比例（%）")} {d.rollout}
            </p>
            {d.status === "draft" ? (
              <>
                <button
                  onClick={() => {
                    setDaily(d.theme === "checkin");
                    edit(d);
                  }}
                >
                  {t("编辑草稿")}
                </button>
                <button disabled={!!editing} onClick={() => act("submit")}>
                  {t("提交审核")}
                </button>
              </>
            ) : (
              (!own || !data.dual) && (
                <>
                  <button onClick={() => act("approve")}>
                    {t("批准并发布")}
                  </button>
                  <button onClick={() => act("reject")}>{t("退回修改")}</button>
                </>
              )
            )}
            {own && (
              <button onClick={() => act("cancel")}>{t("取消草稿")}</button>
            )}
          </article>
        );
      })}
      {error && (
        <p role="alert">
          {t(
            conflict
              ? "开始时间已过或与其他挑战重叠，请调整排期。"
              : "保存失败，请刷新重试",
          )}
        </p>
      )}
      {data.rows.map((r) => (
        <article key={r.id}>
          {new Date(r.starts).toLocaleString()} —{" "}
          {new Date(r.ends).toLocaleString()} · {r.grants}/{r.budget}
          <strong>{t(themeFor(r.theme)?.title ?? "活动")}</strong>
          <small>
            {t(r.theme === "checkin" ? "签到天数" : "达标场次")} {r.goal}
          </small>
          <small>
            v{r.version} · {r.id} · {t("开放比例（%）")} {r.rollout}
          </small>
          <p>
            {t(campaignPreview(r, Date.now(), 0, false).phase)} ·{" "}
            {t("领奖截止")} {new Date(r.deadline).toLocaleString()}
          </p>
          {data.enabled && <CampaignLab row={r} />}
          <RewardLookup id={r.id} />
          {data.enabled && r.change && (
            <article>
              <strong>
                {t("待审核")} · v{r.change.version} · {r.change.owner}
              </strong>
              {r.change.source && (
                <p>
                  {t("回滚到此版本")} v{r.change.source}
                </p>
              )}
              <p>
                {t("奖励总份数")} {r.budget} → {r.change.budget}
              </p>
              <p>
                {t("开放比例（%）")} {r.rollout} → {r.change.rollout}
              </p>
              <p>
                {t(r.paused ? "暂停" : "启用")} →{" "}
                {t(r.change.paused ? "暂停" : "启用")}
              </p>
              {r.change.owner === data.actor ? (
                <button
                  onClick={() =>
                    send({ action: "cancelChange", id: r.change.id })
                  }
                >
                  {t("撤销申请")}
                </button>
              ) : (
                <>
                  <button
                    disabled={r.grants > r.change.budget}
                    onClick={() =>
                      send({ action: "acceptChange", id: r.change.id })
                    }
                  >
                    {t("批准变更")}
                  </button>
                  <button
                    onClick={() =>
                      send({ action: "rejectChange", id: r.change.id })
                    }
                  >
                    {t("拒绝变更")}
                  </button>
                </>
              )}
            </article>
          )}
          {data.enabled && (
            <details>
              <summary>{t("预算与版本记录")}</summary>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void send({
                    id: r.id,
                    version: r.version,
                    rollout: Number(
                      new FormData(e.currentTarget).get("rollout"),
                    ),
                  });
                }}
              >
                <label>
                  {t("开放比例（%）")}
                  <input
                    type="number"
                    name="rollout"
                    min={0}
                    max={100}
                    defaultValue={r.rollout}
                    required
                  />
                </label>
                <button disabled={!!r.change}>
                  {t(data.dual ? "提交审核" : "保存")}
                </button>
                <p>{t("缩小范围后，已有进度的玩家仍可继续挑战和领奖。")}</p>
              </form>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void send({
                    id: r.id,
                    version: r.version,
                    budget: Number(new FormData(e.currentTarget).get("budget")),
                  });
                }}
              >
                <label>
                  {t("奖励总份数")}
                  <input
                    type="number"
                    min={Math.max(1, r.grants)}
                    max={10000}
                    name="budget"
                    required
                    defaultValue={r.budget}
                  />
                </label>
                <button disabled={!!r.change}>
                  {t(data.dual ? "提交审核" : "保存")}
                </button>
              </form>
              {r.revisions.map((v) => (
                <article key={v.version}>
                  v{v.version} · {new Date(v.createdAt).toLocaleString()} ·{" "}
                  {v.paused ? t("暂停") : t("启用")} · {t("奖励总份数")}{" "}
                  {v.budget} · {t("开放比例（%）")} {v.rollout}
                  {v.version !== r.version && (
                    <button
                      disabled={!!r.change || v.budget < r.grants}
                      onClick={() =>
                        send({
                          id: r.id,
                          version: r.version,
                          rollback: v.version,
                        })
                      }
                    >
                      {t("回滚到此版本")}
                      {data.dual && " · " + t("提交审核")}
                    </button>
                  )}
                </article>
              ))}
            </details>
          )}
          {data.enabled && (
            <button
              disabled={r.paused && !!r.change}
              onClick={() =>
                send({ id: r.id, version: r.version, paused: !r.paused })
              }
            >
              {t(r.paused ? "恢复" : "暂停")}
              {r.paused && data.dual && " · " + t("提交审核")}
              {!r.paused && r.change && " · " + t("撤销申请")}
            </button>
          )}
        </article>
      ))}
    </>
  );
}
function Providers({ data, refresh, page }) {
  const proof = useAdminProof(data);
  const [error, fail] = useState(false);
  const current = data.rows[0];
  const [base, setBase] = useState(
    current?.base || "https://token-link.net/v1/images",
  );
  const [models,list]=useState<string[]>([]);
  const [loading,loadingModels]=useState(false);
  const [manual,manualMode]=useState(false);
  const [model,setModel]=useState(current?.model || "gpt-image-2.6-sunburst");
  const [lookupError,setLookupError]=useState("");
  const [search,searchModels]=useState("");
  function clearModels(){
    list([]);searchModels("");setLookupError("");manualMode(false);setModel("");
  }
  async function discover(form:HTMLFormElement){
    const fields=new FormData(form);
    loadingModels(true);setLookupError("");
    try {
      const res=await adminWrite("/api/admin/providers",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:"models",base,key:fields.get("key")})});
      const {models,error}=await res.json();
      if (!res.ok) {
        const hints: Record<string,string> = {
          base: t("地址未获批准，请检查 IMAGE_APPROVED_BASES。"),
          key: t("请检查 API Key 和模型访问权限。"),
          endpoint: t("找不到模型接口，请检查地址前缀。"),
          limit: t("请求过于频繁，请稍后重试。"),
          format: t("模型列表格式不受支持，可手动填写。"),
          empty: t("未找到可选模型，请检查密钥权限。"),
          network: t("无法连接模型服务，请稍后重试。"),
          session: t("请检查登录状态和生图管理权限。"),
        };
        setLookupError(res.status === 403 ? hints.session : hints[error] || hints.network);
        return;
      }
      list(models);searchModels("");manualMode(false);
      setModel(models.includes(model)?model:"");
    }catch{setLookupError(t("无法连接模型服务，请稍后重试。"))}finally{loadingModels(false)}
  }
  async function publish(fields?: FormData, action?: string, source?: number) {
    if (
      !confirm(
        t(
          action === "revoke"
            ? "清除该密钥版本及其回退副本？在途任务可能无法继续查询。"
            : action === "rollback"
              ? "使用此版本的地址、模型和密钥发布新版本？"
              : fields
                ? "发布生图配置？"
                : "停止新生图任务？",
        ) + (source ? " v" + source : ""),
      )
    )
      return;
    try {
      const auth = await proof.read();
      if (!auth) return;
      const res = await adminWrite("/api/admin/providers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...auth,
          expected: data.latest,
          ...(action ? { action, source } : { enabled: !!fields }),
          ...(fields ? Object.fromEntries(fields) : {}),
        }),
      });
      if (!res.ok) throw Error();
      refresh();
    } catch {
      fail(true);
    }
  }
  return (
    <>
      {data.enabled && data.writable && proof.field}
      {data.usage?.length > 0 && (
        <section>
          <strong>{t("仍有任务的配置版本")}</strong>
          {data.usage.map(row => (
            <p key={row.version}>
              v{row.version} · {t("生图中")} {row.running} · {t("排队中")} {row.queued}
            </p>
          ))}
          <small>{t("撤销密钥会影响使用同一密钥的所有版本，请先核对未完成任务。")}</small>
        </section>
      )}
      {data.enabled && data.writable && !page && (
        <form
          className="compose"
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault();
            const values = new FormData(e.currentTarget);
            void publish(values);
          }}
        >
          <label>
            URL
            <input
              required
              type="url"
              name="base"
              value={base}
              disabled={loading} onChange={(e) => {setBase(e.target.value);clearModels()}}
            />
          </label>
          <details>
            <summary>{t("请求地址预览")}</summary>
            <small>GET {imageBase(base).replace(/\/images$/, "/models")}</small>
            {["generations/async", "edits/async", "tasks/{id}"].map((path) => (
              <small key={path}>
                {imageBase(base)}/{path}
              </small>
            ))}
          </details>
          <label>API Key
            <small>{t("更换服务地址后请重新填写密钥。")}</small>
            <input key={imageBase(base)} type="password" autoComplete="new-password" name="key" required minLength={8} maxLength={1024} disabled={loading} onChange={clearModels}/>
          </label>
          <button type="button" disabled={loading} onClick={e=>discover(e.currentTarget.form!)}>{loading?"…":t("获取模型")}</button>
          {lookupError && <p role="alert">{lookupError}</p>}
          {models.length>0 && <>
            <small>{t("服务商模型列表，部分模型可能不支持生图。")}</small>
            <label><input type="checkbox" checked={manual} onChange={e=>{manualMode(e.target.checked);setModel("")}}/>{t("手动填写")}</label>
          </>}
          {models.length>0 && !manual ? <>
            <input type="search" aria-label={t("搜索模型")} placeholder={t("搜索模型")} value={search} onChange={e=>searchModels(e.target.value)}/>
            <label>{t("模型")}<select name="model" required value={model} onChange={e=>setModel(e.target.value)}>
              <option value="">{t("选择模型")}</option>
              {models.filter(m=>m===model || m.toLowerCase().includes(search.toLowerCase())).map(m=><option key={m}>{m}</option>)}
            </select></label>
          </> : <label>{t("模型")}<input name="model" required value={model} onChange={e=>setModel(e.target.value)}/></label>}
          <button disabled={loading}>{t("保存")}</button>
          <button type="button" onClick={() => publish()}>
            {t("紧急停用")}
          </button>
        </form>
      )}
      {error && <p role="alert">{t("保存失败，请刷新重试")}</p>}
      {data.rows.map((r) => (
        <article key={r.version}>
          v{r.version} · {new Date(r.createdAt).toLocaleString()} ·{" "}
          {r.enabled ? r.model : t("紧急停用")}
          <small>{r.base}</small>
          {r.enabled && (
            <small>
              API Key v{r.keyVersion ?? r.version} ·{" "}
              {t(r.revokedAt ? "已撤销" : "已配置")}
            </small>
          )}
          {data.enabled && data.writable && r.enabled && !r.revokedAt && (
            <>
              {r.version !== data.latest && (
                <button
                  onClick={() => publish(undefined, "rollback", r.version)}
                >
                  {t("回滚到此版本")}
                </button>
              )}
              <button onClick={() => publish(undefined, "revoke", r.version)}>
                {t("撤销密钥")}
              </button>
            </>
          )}
        </article>
      ))}
    </>
  );
}
function BatchRules({ features }) {
  const [plan, setPlan] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function send(payload) {
    setBusy(true);
    setError(false);
    try {
      const response = await adminWrite("/api/admin/flags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw Error();
      setPlan(await response.json());
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="batchRules">
      <summary>{t("批量账号规则")}</summary>
      <p>{t("每批最多 20 个账号，停止后保留已执行的修改。")}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const expires = String(f.get("expires"));
          send({
            batch: "preview",
            feature: f.get("feature"),
            decision: f.get("override"),
            reason: f.get("reason"),
            ids: String(f.get("ids")).trim().split(/\s+/),
            expires: expires ? new Date(expires).toISOString() : null,
          });
        }}
      >
        <fieldset
          disabled={busy || (plan && !plan.closed && !error)}
          className="compose"
        >
          <label>
            {t("账号 ID，每行一个，最多 200 个")}
            <textarea name="ids" required />
          </label>
          <select name="feature" defaultValue="ranked">
            {features
              .filter((k) => k !== "register")
              .map((k) => (
                <option key={k} value={k}>
                  {t(featureNames[k])}
                </option>
              ))}
          </select>
          <select name="override">
            {["inherit", "allow", "deny"].map((k) => (
              <option key={k} value={k}>
                {t(featureNames[k])}
              </option>
            ))}
          </select>
          <label>
            {t("操作原因")}
            <input name="reason" required maxLength={200} />
          </label>
          <label>
            {t("到期时间")}
            <input name="expires" type="datetime-local" />
          </label>
          <button>{t("试算规则")}</button>
        </fieldset>
      </form>
      {error && <p role="alert">{t("保存失败，请刷新重试")}</p>}
      {plan && (
        <section>
          <strong>
            {t(featureNames[plan.feature])} · {plan.cursor} /{" "}
            {plan.targets.length} · {plan.reason} ·{" "}
            {plan.expiresAt
              ? new Date(plan.expiresAt).toLocaleString()
              : t("永久")}
          </strong>
          {plan.targets.map((r, i) => (
            <small key={r.subject}>
              {i < plan.cursor ? "✓ " : ""}
              {r.subject} · {t(featureNames[r.previous])} →{" "}
              {t(featureNames[plan.decision])}
            </small>
          ))}
          {plan.closed ? (
            <output>{t("已结束")}</output>
          ) : (
            ["apply", "stop"].map((batch) => (
              <button
                key={batch}
                disabled={busy || error}
                onClick={() =>
                  send({ batch, id: plan.id, cursor: plan.cursor })
                }
              >
                {t(batch === "apply" ? "确认下一批" : "停止后续批次")}
              </button>
            ))
          )}
        </section>
      )}
    </details>
  );
}
function Flags({ data, subject, refresh, choose }) {
  const proof = useAdminProof(data);
  const locked = subject.startsWith("@lock:");
  const label = (s) =>
    s === "*"
      ? t("全部")
      : s.startsWith("@group:")
        ? t("灰度分组") + " " + s.slice(7)
        : s.startsWith("@lock:")
          ? t("账号限制") + " " + s.slice(6)
          : s;
  const [failed, fail] = useState(false);
  const names = featureNames;
  if (!data.enabled) return <p>{t("该功能暂不可用")}</p>;
  return (
    <>
      {proof.field}
      <h2>{label(subject)}</h2>
      {subject === "*" && data.environment === "test" && (
        <BatchRules features={data.features} />
      )}
      <label>
        {t("规则范围")}{" "}
        <select
          value={subject}
          onChange={(e) => choose(e.target.value === "*" ? "" : e.target.value)}
        >
          <option value="*">{t("全部")}</option>
          {data.user && <option value={data.user}>{t("单账号设置")}</option>}
          {data.user && (
            <option value={"@lock:" + data.user}>{t("账号限制")}</option>
          )}
          {Array.from({ length: 10 }, (_, i) => "@group:" + (i + 1)).map(
            (s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ),
          )}
        </select>
      </label>
      {data.group && <p>{label(data.group)}</p>}
      {failed && <p role="alert">{t("保存失败，请刷新重试")}</p>}
      {data.features
        .filter((k) => subject === "*" || k !== "register")
        .map((feature) => {
          const row = data.rows.find((r) => r.feature === feature);
          const result = data.effective?.[feature];
          return (
            <article key={feature}>
              <strong>{t(names[feature])}</strong>
              {result && (
                <p>
                  {t("当前生效")} · {t(result.blocked ? "禁止" : "允许")} ·{" "}
                  {t(names[result.feature])} ·{" "}
                  {result.rule
                    ? label(result.rule.subject) +
                      " · " +
                      t(names[result.rule.decision]) +
                      " · " +
                      result.rule.reason
                    : t("系统默认")}
                </p>
              )}
              <small>
                {row?.reason}{" "}
                {row?.expiresAt && new Date(row.expiresAt).toLocaleString()}
              </small>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const values = new FormData(e.currentTarget);
                  if (
                    !confirm(
                      [
                        label(subject),
                        t(names[feature]),
                        t(names[String(values.get("decision"))]),
                        String(values.get("reason")),
                        String(values.get("expires") || t("永久")),
                      ].join(" · "),
                    )
                  )
                    return;
                  try {
                    const auth = await proof.read();
                    if (!auth) return;
                    const r = await adminWrite("/api/admin/flags", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        feature,
                        subject,
                        ...auth,
                        version: row?.version || 0,
                        decision: values.get("decision"),
                        reason: values.get("reason"),
                        expires: values.get("expires")
                          ? new Date(
                              String(values.get("expires")),
                            ).toISOString()
                          : null,
                      }),
                    });
                    if (!r.ok) throw Error();
                    refresh();
                  } catch {
                    fail(true);
                  }
                }}
              >
                <select
                  name="decision"
                  disabled={!data.writable}
                  defaultValue={row?.decision || "inherit"}
                >
                  {[
                    "inherit",
                    ...(locked ? [] : ["allow"]),
                    "deny",
                    ...(subject === "*" ? ["stop"] : []),
                  ].map((v) => (
                    <option key={v} value={v}>
                      {t(names[v])}
                    </option>
                  ))}
                </select>
                {data.writable && (
                  <>
                    <input
                      name="reason"
                      placeholder={t("操作原因")}
                      required
                      maxLength={200}
                    />
                    <input
                      name="expires"
                      aria-label={t("结束时间")}
                      type="datetime-local"
                    />
                    <button>{t("保存")}</button>
                  </>
                )}
              </form>
            </article>
          );
        })}
    </>
  );
}
const noticeLanguages = ["zh-CN", "zh-TW", "en"];
const languageLabels = { "zh-CN": "简体中文", "zh-TW": "繁體中文", en: "English" };
function messageFields(fields: FormData) {
  const pairs = noticeLanguages.map(k => ({
    k, title: String(fields.get("title-" + k) ?? "").trim(),
    body: String(fields.get(k) ?? "").trim(),
  }));
  const fallback = pairs.find(p => p.title && p.body);
  if (!fallback || pairs.some(p => !!p.title !== !!p.body)) return null;
  return {
    title: Object.fromEntries(pairs.map(p => [p.k, p.title || fallback.title])),
    content: Object.fromEntries(pairs.map(p => [p.k, p.body || fallback.body])),
  };
}
function NoticeCopy({ source }) {
  const first = noticeLanguages.find(k => source?.content?.[k]);
  const [active, change] = useState<string>(first ?? lang);
  const [filled, mark] = useState<Record<string, boolean>>({});
  return <section className="noticeCopy">
    <h3>{t("公告内容")}</h3>
    <div className="copyLanguages">
      {noticeLanguages.map(k => <button key={k} type="button" data-language={k}
        aria-pressed={active === k} onClick={() => change(k)}>
        {languageLabels[k]}{filled[k] ? " ✓" : ""}
      </button>)}
    </div>
    <small>{t("只需填写一种语言的标题和正文。其他语言留空时显示原文。")}</small>
    {noticeLanguages.map(k => {
      const inherited = first && k !== first && source.title?.[k] === source.title?.[first] &&
        source.content[k] === source.content[first];
      return <div key={k} hidden={active !== k} onInput={e => {
        const fields = new FormData((e.target as HTMLInputElement).form!);
        mark({...filled, [k]: !!String(fields.get(k)).trim() && !!String(fields.get("title-"+k)).trim()});
      }}>
        <label>{t("消息标题")}
          <input maxLength={80} name={"title-"+k} defaultValue={inherited ? "" : source?.title?.[k]} />
        </label>
        <label>{t("消息正文")}
          <textarea name={k} defaultValue={inherited ? "" : source?.content?.[k]} maxLength={2000} />
        </label>
      </div>;
    })}
  </section>;
}
function readNotice(form: HTMLFormElement) {
  const fields = new FormData(form);
  const result = messageFields(fields);
  if (!result) {
    const missing = noticeLanguages.find(k => !!String(fields.get(k)).trim() !== !!String(fields.get("title-"+k)).trim());
    if (missing) form.querySelector<HTMLButtonElement>('[data-language="'+missing+'"]')?.click();
    alert(t("请在同一种语言下填写标题和正文，其他语言可全部留空。"));
  }
  return result;
}
function Publisher({ data, refresh }) {
  const [scope, chooseScope] = useState("");
  const [targets, setTargets] = useState("");
  const recipients = scope === "accounts"
    ? [...new Set(targets.split(/[\s,，]+/).filter(Boolean))]
    : [];
  const [editing, edit] = useState<any>(null);
  const [preview, show] = useState<any>(null);
  const localTime = (iso) =>
    iso
      ? new Date(Date.parse(iso) - new Date(iso).getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 16)
      : "";
  const [busy, wait] = useState(false);
  const [error, fail] = useState(false);
  const writable = data.enabled && data.writable;
  const proof = useAdminProof(data);
  async function submit(body) {
    if (
      busy ||
      (!body.resolveAudience &&
        !["save", "self", "batchRevise"].includes(body.action) &&
        !confirm(
          t(
            body.action === "handoff" ? "移交后将无法继续编辑，确认移交？" : body.action === "revise"
              ? "发布修订版？原接收范围不变，已读玩家会收到新提醒。"
              : body.action === "stop"
                ? "停止后续投放？已发送的消息仍然可见。"
                : body.action === "deliver" && body.targeted
                  ? "确认发送下一批？"
                  : body.action === "withdraw"
                    ? "确认撤回？"
                    : body.recipient
                      ? "确认发送给指定账号？"
                      : body.existingOnly || body.restrictedDraft
                        ? "确认仅向公告开始前已注册的账号发布？"
                        : "确认向全服发布？",
          ) + (body.action === "publish" && body.recipient ? "\n" + body.recipient : ""),
        ))
    )
      return;
    wait(true);
    try {
      if (body.resolveAudience) {
        const response = await fetch("/api/admin/notices", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "deliveryPreview",
            id: body.id,
            version: body.version,
          }),
        });
        if (!response.ok) throw Error();
        const { count, sample, snapshot } = await response.json();
        if (
          !confirm(
            [
              t("收件人数") + " · " + count,
              sample.join(", "),
              t("确认发送下一批？"),
            ].join("\n"),
          )
        )
          return;
        body.snapshot = snapshot;
      }
      if (body.action === "batchRevise") {
        const response = await fetch("/api/admin/notices", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...body, action: "batchPreview" }),
        });
        if (!response.ok) throw Error();
        const { snapshot, count, remaining } = await response.json();
        if (
          !confirm(
            [
              t("确认整批修订？已撤回的消息不会重发。"),
              t("替换现有消息并重新提醒") + " " + count,
              t("后续投放改用新版，不立即发送") + " " + remaining,
            ].join("\n"),
          )
        )
          return;
        body.snapshot = snapshot;
      }
      if (!["save", "self"].includes(body.action)) {
        const auth = await proof.read();
        if (!auth) return;
        body = { ...body, ...auth };
      }
      const res = await adminWrite("/api/admin/notices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw Error();
      fail(false);
      if (body.action === "self") {
        alert(t("已发给自己"));
        return;
      }
      chooseScope(""); setTargets("");
      edit(null);
      show(null);
      refresh();
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      {writable && proof.field}
      {writable ? (
        <form
          className="compose noticeEditor"
          key={editing?.id ?? "new"}
          onChange={() => show(null)}
          onSubmit={(e) => {
            e.preventDefault();
            const fields = new FormData(e.currentTarget);

            const audience =
              scope === "registered"
                ? "@registered:" +
                  ["from", "until"]
                    .map((key) => Date.parse(String(fields.get(key))))
                    .join(":")
                : scope === "campaign"
                  ? "@campaign:" + String(fields.get("campaign")).trim()
                  : scope === "existing" || scope === "accounts"
                    ? null
                    : scope || null;
            if (scope === "accounts" && !recipients.length) {
              fail(true);
              return;
            }
            const action =
              (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ||
              "save";
            const copy = readNotice(e.currentTarget);
            if (!copy) return;
            if (action === "preview") {
              show(copy);
              return;
            }
            void submit({
              action:
                action === "publish" && (audience || recipients.length > 1)
                  ? "save"
                  : action,
              existingOnly: action !== "self" && scope === "existing",
              audience: action === "self" ? null : audience,
              id:
                action === "save" && editing ? editing.id : crypto.randomUUID(),
              version: action === "save" && editing ? editing.version : 0,
              recipients,
              recipient: recipients[0] || null,
              destination: fields.get("destination") || null,
              pinned: fields.has("pinned"),
              priority: Number(fields.get("priority")),
              starts: fields.get("starts")
                ? new Date(String(fields.get("starts"))).toISOString()
                : new Date().toISOString(),
              ends: new Date(String(fields.get("ends"))).toISOString(),
              ...copy,
            });
          }}
        >
          <NoticeCopy source={editing} />
          <section className="noticeSettings">
          <h3>{t("投放设置")}</h3>
          <label>
            {t("投放范围")}
            <select
              name="scope"
              value={scope}
              onChange={(e) => chooseScope(e.target.value)}
            >
              <option value="">{t("全服公告")}</option>
              <option value="accounts">{t("指定账号")}</option>
              {Array.from({ length: 10 }, (_, i) => (
                <option key={i} value={"@group:" + (i + 1)}>
                  {t("灰度组")} {i + 1}
                </option>
              ))}
              <option value="existing">
                {t("仅限公告开始前已注册的账号")}
              </option>
              <option value="campaign">{t("活动参与者")}</option>
              <option value="registered">{t("注册时间")}</option>
              <optgroup label={t("战士当前段位")}>
                {ranks.map((name) => (
                  <option key={name} value={"@rank:" + name}>
                    {t("战士当前段位")} · {t(name)}
                  </option>
                ))}
              </optgroup>
            </select>
          </label>
          {scope.startsWith("@rank:") && (
            <p>{t("任一战士符合即可，每个账号只收一次。")}</p>
          )}
          {scope === "registered" && (
            <>
              <p>{t("仅包含有注册时间记录的账号。")}</p>
              {["from", "until"].map((key, i) => (
                <label key={key}>
                  {t(i ? "注册截止（不含）" : "注册起点（含）")}
                  <input
                    name={key}
                    type="datetime-local"
                    required
                    defaultValue={
                      editing?.audience?.startsWith("@registered:")
                        ? localTime(Number(editing.audience.split(":")[i + 1]))
                        : ""
                    }
                  />
                </label>
              ))}
            </>
          )}
          {scope === "campaign" && (
            <label>
              {t("活动 ID")}
              <input
                name="campaign"
                required
                defaultValue={editing?.audience?.slice(10)}
              />
            </label>
          )}
          {scope === "existing" ? (
            <p>{t("游客及注册时间未知的账号不可见。")}</p>
          ) : !scope ? (
            <p>{t("所有玩家可见，包括游客和新注册玩家。")} · {t("当前账号数")} {data.population}</p>
          ) : scope !== "accounts" ? (
            <p>{t("到开始时间后确认名单并发送，每批最多 50 人。")}</p>
          ) : (
            <label>
              {t("账号 ID")}
              <input
                name="recipient"
                required
                value={targets}
                onChange={e => setTargets(e.target.value)}
              />
              <small>{t("用逗号分隔账号 ID。多人请保存草稿后分批发送。")} · {t("收件人数")} {recipients.length}</small>
            </label>
          )}
          <div className="noticeDates">
          <label>
            {t("开始时间，留空立即发送")}
            <input
              type="datetime-local"
              name="starts"
              defaultValue={localTime(editing?.starts)}
            />
          </label>
          <label>
            {t("可见截止时间")}
            <input
              type="datetime-local"
              name="ends"
              defaultValue={localTime(editing?.ends)}
              required
            />
          </label>
          </div>
          <small>{t("到期后公告从消息中心消失，包括已读和归档记录。未上线的玩家不会收到补发。")}</small>
          <div className="noticeOptions">
          <label>
            {t("消息跳转")}
            <select
              name="destination"
              defaultValue={editing?.destination ?? ""}
            >
              <option value="">{t("仅展示正文")}</option>
              <option value="patches">{t("更新日志")}</option>
            </select>
          </label>
          <label>
            {t("消息优先级")}
            <select name="priority" defaultValue={editing?.priority ?? 0}>
              {["普通", "重要", "紧急"].map((key, i) => (
                <option key={key} value={i}>
                  {t(key)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <input
              style={{ width: "auto", display: "inline" }}
              type="checkbox"
              name="pinned"
              defaultChecked={editing?.pinned ?? false}
            />
            {t("置顶")}
          </label>
          </div>
          </section>
          {preview && <section className="noticePreview">
            {noticeLanguages.map(k => <p key={k}>
              <small>{languageLabels[k]}</small>
              <strong>{preview.title[k]}</strong>
              {preview.content[k]}
            </p>)}
          </section>}
          <footer className="noticeActions">
          <button value="preview" formNoValidate>{t("三语预览")}</button>
          <button value="self" disabled={busy}>
            {t("仅发给自己")}
          </button>
          <button value="save" disabled={busy}>
            {t("保存草稿")}
          </button>
          {editing ? (
            <button
              type="button"
              onClick={() => {
                chooseScope(""); setTargets("");
                edit(null);
                show(null);
              }}
            >
              {t("取消")}
            </button>
          ) : !data.canPublish || (scope === "accounts" ? recipients.length !== 1 : scope && scope !== "existing") ? null : (
            <button value="publish" disabled={busy}>
              {t("发布公告")}
            </button>
          )}
          </footer>
        </form>
      ) : (
        <p>{t("公告发布未开启")}</p>
      )}
      {error && <p role="alert">{t("消息同步失败")}</p>}
      {error && scope && (
        <p>{t("请检查名单是否有变动，收件人数须为 1 至 1000 人。")}</p>
      )}
      {writable &&
        data.drafts.map((d) => (
          <article key={d.id}>
            <strong>
              {t("草稿")} · {d.pinned && t("置顶") + " · "}
              {t(["普通", "重要", "紧急"][d.priority])} ·{" "}
              {d.existingOnly
                ? t("仅限公告开始前已注册的账号")
                : d.recipients.length
                  ? d.sent + " / " + d.recipients.length
                  : t("全部") + " · " + data.population}
            </strong>
            <p>
              {new Date(d.starts).toLocaleString()} —{" "}
              {new Date(d.ends).toLocaleString()}
            </p>
            <details>
              <summary>{t("三语预览")}</summary>
              {d.audience?.startsWith("@registered:")
                ? t("注册时间") +
                  " · " +
                  d.audience
                    .split(":")
                    .slice(1)
                    .map((v) => new Date(Number(v)).toLocaleString())
                    .join(" — ")
                : d.audience?.startsWith("@rank:")
                  ? t("战士当前段位") + " · " + t(d.audience.slice(6))
                  : d.audience || d.recipients.join(", ")}
              {Object.entries(d.content).map(([k, v]) => (
                <p key={k}>
                  {k} ·{" "}
                  <strong>
                    {d.title?.[k]}
                    {d.destination === "patches" && " · " + t("更新日志")}
                  </strong>
                  <br />
                  {String(v)}
                </p>
              ))}
            </details>
            {!d.sent && (
              <button
                disabled={busy}
                onClick={() => {
                  chooseScope(
                    d.audience?.startsWith("@registered:")
                      ? "registered"
                      : d.audience?.startsWith("@campaign:")
                        ? "campaign"
                        : d.existingOnly
                          ? "existing"
                          : d.audience || (d.recipients.length ? "accounts" : ""),
                  );
                  setTargets(d.recipients.join(","));
                  edit(d);
                  show(null);
                }}
              >
                {t("编辑草稿")}
              </button>
            )}
            {!data.canPublish ? (
              <form onSubmit={e => {
                e.preventDefault();
                const publisher = new FormData(e.currentTarget).get("publisher");
                void submit({action:"handoff", id:d.id, version:d.version, publisher});
              }}>
                <select name="publisher" required aria-label={t("公告发布人")} defaultValue="">
                  <option value="" disabled>{t("公告发布人")}</option>
                  {data.publishers.map(p => <option key={p.accountId} value={p.accountId}>
                    {p.account.nickname} · {p.accountId.slice(0,8)}
                  </option>)}
                </select>
                <button disabled={busy || !!editing || !data.publishers.length}>{t("移交草稿")}</button>
              </form>
            ) : <>
            <button
              disabled={busy || !!editing}
              onClick={() =>
                submit({
                  action: "deliver",
                  restrictedDraft: d.existingOnly,
                  resolveAudience: !!d.audience && !d.sent,
                  id: d.id,
                  version: d.version,
                  targeted: !!d.recipients.length,
                })
              }
            >
              {d.recipients.length
                ? t("发送下一批（最多 50 人）")
                : t("发布公告")}
            </button>
            <button
              disabled={busy}
              onClick={() =>
                submit({ action: "stop", id: d.id, version: d.version })
              }
            >
              {t("停止投放")}
            </button></>}
          </article>
        ))}
      {data.batches.map((b) => (
        <details key={b.id}>
          <summary>
            {t("定向投放汇总")} · {b.sent} / {b.target} · {b.id}
          </summary>
          <p>
            {t("目标人数")} {b.target} · {t("已写入人数")} {b.sent} ·{" "}
            {t("展示人数")} {b.shown} · {t("正文可见人数")} {b.opened} ·{" "}
            {t("已读人数")} {b.reads} · {t("跳转人数")} {b.clicked}
          </p>
        </details>
      ))}
      {data.rows.map((r) => (
        <article key={r.id}>
          <small>
            <b>{t({scheduled:"待生效",live:"投放中",expired:"已过期",withdrawn:"已撤回"}[r.status])}</b> · {r.recipient || t("全部")} · {new Date(r.starts).toLocaleString()} —{" "}
            {new Date(r.ends).toLocaleString()}
          </small>
          {r.destination === "patches" && <small>{t("更新日志")}</small>}
          <strong>{r.title?.[lang]}</strong>
          <small>
            {t("展示人数")} {r.metrics.shown ?? 0} · {t("正文可见人数")}{" "}
            {r.metrics.opened ?? 0} · {t("已读人数")} {r._count.reads} ·{" "}
            {t("跳转人数")} {r.metrics.clicked ?? 0}
          </small>
          <p>{r.content[lang]}</p>
          <small>
            {r.registeredBefore && t("仅限公告开始前已注册的账号") + " · "}
            {r.pinned && t("置顶") + " · "}
            {t(["普通", "重要", "紧急"][r.priority])}
          </small>
          <small>
            v{r.revision} · {r.id}
          </small>
          {r.previousId && (
            <small>
              {t("上一版")} · {r.previousId}
            </small>
          )}
          {writable && !r.withdrawn && Date.parse(r.ends) > Date.now() && (
            <details>
              <summary>{t("修订公告")}</summary>
              <form
                className="compose"
                onSubmit={(e) => {
                  e.preventDefault();
                  const copy = readNotice(e.currentTarget);
                  if (!copy) return;
                  void submit({
                    action:
                      (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
                        "value",
                      ) === "batchRevise"
                        ? "batchRevise"
                        : "revise",
                    id: r.id,
                    ...copy,
                  });
                }}
              >
                <NoticeCopy source={r} />
                <button disabled={busy}>{t("发布修订版")}</button>
                {r.batchId && r.recipient && (
                  <button value="batchRevise" disabled={busy}>
                    {t("预览整批修订")}
                  </button>
                )}
              </form>
            </details>
          )}
          {!r.withdrawn && r.status !== "expired" && (
            writable && (
              <button
                disabled={busy}
                onClick={() => submit({ action: "withdraw", id: r.id })}
              >
                {t("撤回")}
              </button>
            )
          )}
        </article>
      ))}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Admin />);

const auditLabels = { ok: "操作成功", allowed: "授权通过", denied: "拒绝访问" };
const featureNames = {
  maintenance: "游戏写入",
  register: "注册",
  matches: "开战",
  ranked: "排位赛",
  challenge: "挑战",
  generate: "生图",
  bind: "绑定",
  research: "战术研究室",
  create: "创建战士",
  allow: "允许",
  deny: "禁止",
  stop: "紧急停用",
  inherit: "继承",
};
