import english from "./locales/en.json";
import traditional from "./locales/zh-TW.json";

export const languages = {
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
  en: "English",
};
export type Language = keyof typeof languages;
export const dictionaries: Record<Language, Record<string, string>> = {
  "zh-CN": {},
  "zh-TW": traditional,
  en: english,
};
export function languageOf(header = ""): Language {
  const tags = header
    .toLowerCase()
    .split(",")
    .map((item) => {
      const [tag, q] = item.trim().split(/;\s*q=/);
      return { tag, priority: q == null ? 1 : Number(q) };
    })
    .sort((a, b) => b.priority - a.priority);
  for (const { tag, priority } of tags) {
    if (!(priority > 0)) continue;
    if (/^en(?:-|$)/.test(tag)) return "en";
    if (/^zh(?:-|$)/.test(tag))
      return /-(hant|tw|hk|mo)(-|$)/.test(tag) && !tag.includes("-hans")
        ? "zh-TW"
        : "zh-CN";
  }
  return "zh-CN";
}
export function translate(text: string, language: Language) {
  const key = text.trim().replace(/\s+/g, " ");
  const dict = dictionaries[language];
  return Object.hasOwn(dict, key)
    ? text.replace(text.trim(), () => dict[key])
    : text;
}
export function codeMail(header: string, purpose: string, code: string) {
  const lang = languageOf(header);
  const t = (s: string) => translate(s, lang);
  return {
    subject: "Agent Brawl · " + t(purpose),
    text:
      t(purpose === "创建账号" ? "注册验证码" : "验证码") +
      " " +
      code +
      t("，10 分钟内有效。请勿分享，如非本人操作请忽略。"),
  };
}
