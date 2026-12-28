import i18n from "i18next";
import { initReactI18next, useTranslation } from "react-i18next";
import {
  dictionaries,
  languages,
  languageOf,
  translate,
  type Language,
} from "./locale";

const preference = "brawl.language";
export let language: Language = languageOf(
  navigator.languages.join(",") || navigator.language,
);
try {
  const saved = localStorage.getItem(preference);
  if (saved && Object.hasOwn(languages, saved)) language = saved as Language;
} catch {
  /* Storage can be disabled. */
}
i18n.use(initReactI18next).init({
  lng: language,
  fallbackLng: false,
  keySeparator: false,
  nsSeparator: false,
  interpolation: { escapeValue: false },
  resources: Object.fromEntries(
    Object.entries(dictionaries).map(([k, translation]) => [
      k,
      { translation },
    ]),
  ),
});
function apply(lang: Language) {
  language = lang;
  document.documentElement.lang = lang;
  document.title = "Agent Brawl · " + translate("像素竞技场", lang);
}
apply(language);

export function LanguagePicker() {
  const { t } = useTranslation();
  return (
    <select
      className="languagePicker"
      aria-label={t("选择语言")}
      value={language}
      onChange={(e) => {
        const next = e.target.value as Language;
        try {
          localStorage.setItem(preference, next);
        } catch {
          /* In-memory selection still works. */
        }
        apply(next);
        void i18n.changeLanguage(next);
      }}
    >
      {Object.entries(languages).map(([key, name]) => (
        <option key={key} value={key} lang={key}>
          {name}
        </option>
      ))}
    </select>
  );
}

// Only for authored labels and generated summaries. Never translate stored game data.
export function tr(value: string): string;
export function tr<T>(value: T): T;
export function tr(value: unknown) {
  if (
    typeof value !== "string" ||
    language === "zh-CN" ||
    !/\p{Script=Han}/u.test(value)
  )
    return value;
  const translated = translate(value, language);
  if (
    translated !== value ||
    Object.hasOwn(dictionaries[language], value.trim())
  )
    return translated;
  return value
    .replace(/第 (\d+) 套方案/g, (_, n) =>
      language === "en" ? "Build " + n : "第 " + n + " 套方案",
    )
    .replace(
      /技能 (\d+)/g,
      (_, n) => (language === "en" ? "Skill " : "技能 ") + n,
    )
    .replace(parts, (key) => dictionaries[language][key]);
}
const parts = new RegExp(
  Object.keys(dictionaries.en)
    .filter((key) => key.length > 1)
    .sort((a, b) => b.length - a.length)
    .map((key) => key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|"),
  "gu",
);
