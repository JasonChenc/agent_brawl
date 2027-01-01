export const themes = {
  checkin: { title: "每日签到", map: "", weather: "" },
  storm: { title: "周末雷暴挑战", map: "雷暴荒原", weather: "雷雨" },
  sakura: { title: "樱雨神社挑战", map: "樱雨神社", weather: "细雨" },
  mist: { title: "雾隐竹林挑战", map: "竹林剑冢", weather: "大雾" },
};
export function themeFor(key: string) {
  return Object.hasOwn(themes, key)
    ? themes[key as keyof typeof themes]
    : undefined;
}
