import { skillActions, skillLabels } from "./controls";
export const readableRules = (rules) =>
  rules.map(({ when, action }) => ({
    when,
    action: skillLabels[skillActions.indexOf(action)] ?? action,
  }));
export const labeledCounts = (m) =>
  m.report.counts.map((row, i) =>
    row.map((s, j) => ({
      ...s,
      label: skillLabels[j] ?? "普攻",
      name: m.input[i].skills[j]?.name ?? "普攻",
    })),
  );
export const readableInput = (m) =>
  m.input.map(({ art, rules, ...f }) => ({
    ...f,
    rules: readableRules(rules),
  }));
