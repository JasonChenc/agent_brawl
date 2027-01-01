export function campaignPreview(
  row: {
    starts: string;
    ends: string;
    deadline: string;
    paused: boolean;
    grants: number;
    budget: number;
    goal: number;
  },
  time: number,
  progress: number,
  claimed: boolean,
) {
  const phase =
    time >= Date.parse(row.deadline)
      ? "已归档"
      : row.paused
        ? "暂停"
        : time < Date.parse(row.starts)
          ? "未开始"
          : time < Date.parse(row.ends)
            ? "进行中"
            : "仅领奖";
  const reward = claimed
    ? "已领取"
    : phase !== "进行中" && phase !== "仅领奖"
      ? "不可领取"
      : progress < row.goal
        ? "未达标"
        : row.grants >= row.budget
          ? "奖励已领完"
          : "可领取";
  return { phase, reward };
}
