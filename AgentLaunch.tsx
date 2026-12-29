import { useEffect, useRef, useState, type ReactNode } from "react";
import { tr } from "./i18n";

const agentLinks = new Map([
  ["Codex / ChatGPT", "codex://new?prompt="],
  ["Claude Desktop", "claude://claude.ai/new?q="],
  ["Claude Code", "claude://code/new?q="],
  ["Cursor", "cursor://anysphere.cursor-deeplink/prompt?text="],
]);
const agentKey = "brawl.agent";

type Props = {
  label: string;
  copyLabel: ReactNode;
  prompt: () => string | Promise<string>;
  disabled?: boolean;
  onBusy?: (busy: boolean) => void;
  errorText?: string;
  copiedText?: string;
  analysis?: { label: string; prompt: () => Promise<string>; disabled: boolean };
};

export default function AgentLaunch({
  label, copyLabel, prompt: prepare, disabled = false, onBusy, errorText, copiedText, analysis,
}: Props) {
  const [preferred, prefer] = useState(() => {
    try {
      const name = localStorage.getItem(agentKey);
      if (name && agentLinks.has(name)) return name;
    } catch { /* Storage is optional. */ }
    return "";
  });
  const [choosing, choose] = useState(false);
  const [busy, wait] = useState(false);
  const [manual, show] = useState("");
  const [notice, say] = useState("");
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  async function launch(name = "", build = prepare) {
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    const { signal } = request;
    wait(true);
    onBusy?.(true);
    choose(false);
    say("");
    show("");
    try {
      const prompt = await build();
      if (signal.aborted) return;
      let copied = false;
      try {
        await navigator.clipboard.writeText(prompt);
        copied = true;
      } catch { /* A deep link still works without clipboard permission. */ }
      if (signal.aborted) return;
      const link = agentLinks.get(name);
      function fallback() {
        if (!copied) show(prompt);
        say(!copied ? tr("请手动复制下方提示词，粘贴到 Agent 对话框。") :
          link ? tr("如果没有打开，提示词已复制，请粘贴到 Agent 对话框。") :
          copiedText ?? tr("已复制到剪贴板"));
        clearTimeout(timer);
      }
      let timer: number | undefined;
      if (!link) return fallback();
      prefer(name);
      try { localStorage.setItem(agentKey, name); } catch { /* Session only. */ }

      // Protocol handlers have no success callback. A chooser may also blur
      // the window, so check again on focus unless the page was hidden.
      timer = window.setTimeout(() => {
        if (document.hasFocus()) fallback();
        else window.addEventListener("focus", fallback, { signal, once: true });
      }, 2200);
      signal.addEventListener("abort", () => clearTimeout(timer));
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) request.abort();
      }, { signal });
      const anchor = document.createElement("a");
      try {
        anchor.href = link + encodeURIComponent(prompt);
        anchor.click();
      } catch { fallback(); }
    } catch (error) {
      if (!signal.aborted) say(errorText ?? (error instanceof Error ? error.message : String(error)));
    } finally {
      if (pending.current === request && !signal.aborted) {
        wait(false);
        onBusy?.(false);
      }
    }
  }

  return (
    <div>
      {analysis && <button disabled={busy || analysis.disabled}
        onClick={() => launch("", analysis.prompt)}>{analysis.label}</button>}
      <button className={analysis ? "labCopy" : "yellow"} disabled={busy || disabled} aria-expanded={choosing}
        onClick={() => preferred && !choosing ? launch(preferred) : choose(!choosing)}>
        {label}{preferred && !choosing && " · " + preferred}
      </button>
      {preferred && !choosing && (
        <button disabled={busy || disabled} onClick={() => choose(true)}>{tr("切换 Agent")}</button>
      )}
      <button disabled={busy || disabled} onClick={() => launch()}>{copyLabel}</button>
      {choosing && (
        <div>
          <p>{tr("选择已安装的桌面应用，下次将直接打开。")}</p>
          {Array.from(agentLinks.keys(), name => (
            <button key={name} disabled={busy || disabled} onClick={() => launch(name)}>{name}</button>
          ))}
        </div>
      )}
      <div role="status">{notice}</div>
      {manual && <p className="select-all whitespace-pre-wrap break-all">{manual}</p>}
    </div>
  );
}
