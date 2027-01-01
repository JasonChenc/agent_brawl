import type { Prisma } from "@prisma/client";
import { dictionaries } from "./locale";
type Entry = {
  accountId: string;
  job: string;
  action:
    "reserve" | "settle" | "release" | "refund" | "compensation" | "campaign";
  version: number;
  delta: number;
};
const entries = new WeakMap<object, Entry>();
export function recordQuota(
  state: object,
  accountId: string,
  job: string,
  action: Entry["action"],
  version = 0,
) {
  entries.set(state, {
    accountId,
    job,
    action,
    version,
    delta: action === "settle" ? -1 : action === "refund" ? 1 : 0,
  });
}
export async function flushQuota(
  tx: Prisma.TransactionClient,
  state: object,
  environment: string,
) {
  const entry = entries.get(state);
  if (entry) await writeQuota(tx, environment, entry);
}

const updates = {
  settle: "生图完成，已使用 1 次额度。请在草稿中确认效果。",
  release: "生图任务未完成，本次未扣除额度。",
  campaign: "活动奖励已到账，已增加 1 次生图额度。",
  compensation: "补偿已到账，已增加 1 次生图额度。",
  refund: "已退回 1 次生图额度，草稿已恢复到生成前的状态。",
};
export async function writeQuota(
  tx: Prisma.TransactionClient,
  environment: string,
  entry: Entry,
) {
  await tx.quotaLedger.create({ data: { environment, ...entry } });
  if (process.env.NOTICES_ENABLED !== "1" || entry.action === "reserve") return;
  const message = updates[entry.action];
  const starts = new Date();
  await tx.announcement.create({
    data: {
      environment,
      recipient: entry.accountId,
      starts,
      ends: new Date(+starts + 30 * 86400000),
      content: {
        "zh-CN": message,
        "zh-TW": dictionaries["zh-TW"][message],
        en: dictionaries.en[message],
      },
    },
  });
}
