import { landscape } from "./landscapes";
import { garden } from "./garden";
import { sheet } from "./pixel";
export function ground(id: number) {
  if (!id) return garden();
  if (id >= 3) return landscape(id);
  const ice = id === 1,
    { c, rect: r, poly: p } = sheet(540, 260);
  const light = ice ? "#80fffa" : "#ffb447",
    mid = ice ? "#337690" : "#a74336",
    dark = ice ? "#102439" : "#2d1625";
  let seed = 45;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sky = c.createLinearGradient(0, 0, 0, 102);
  sky.addColorStop(0, ice ? "#060c27" : "#230e29");
  sky.addColorStop(0.72, mid);
  sky.addColorStop(1, light);
  c.fillStyle = sky;
  c.fillRect(0, 0, 540, 110);
  for (let i = 0; i < 200; i++) r(light, rand() * 540, rand() * 84);
  if (ice)
    for (let x = 0; x < 540; x++) {
      const y = 38 + 11 * Math.sin(x / 54) + 7 * Math.cos(x / 25);
      for (let k = 0; k < 32; k++)
        r(k < 6 ? "#77ffd275" : "#48edcc20", x, y - k, 1, 1);
    }
  for (let x = -40; x < 590; x += 42) {
    const y = 30 + rand() * 40;
    p(mid, x - 70, 97, x, y, x + 74, 97);
    p(dark, x, y, x + 74, 97, x + 18, 97);
    if (ice)
      p(
        "#bbebff",
        x - 20,
        y + 19,
        x,
        y,
        x + 14,
        y + 15,
        x,
        y + 8,
        x - 5,
        y + 16,
        x - 8,
        y + 13,
      );
  }
  for (const x of [22, 95, 398, 471]) {
    const y = 23 + rand() * 30;
    r(dark, x, y, 40, 82);
    r(dark, x - 4, y, 48, 5);
    for (let k = 0; k < 4; k++) r(light, x + 5 + k * 9, y + 10, 3, 15);
    if (ice) {
      p(dark, x - 8, y, x + 20, y - 25, x + 48, y);
      r("#cafaff", x - 6, y, 52, 2);
    } else {
      r(dark, x + 8, y - 26, 13, 26);
      r(light, x + 6, y - 26, 17, 3);
      r("#fd522b", x + 19, y + 29, 6, 54);
    }
  }
  r(dark, 0, 92, 540, 168);
  for (let j = 0; j < 13; j++)
    for (let x = -(j % 2) * 24; x < 540; x += 48) {
      const y = 98 + 12 * j;
      r(ice ? "#20374d" : "#3a2936", x, y, 47, 11);
      r("#ffffff12", x, y, 46);
      for (let k = 0; k < 6; k++)
        r("#ffffff08", x + rand() * 40, y + rand() * 9, 5);
    }
  for (let i = 0; i < 540; i += 30) {
    r(mid, i, 94, 29, 3);
    r(light, i + 7, 94, 15);
    r(light, i + 7, 251, 15, 2);
  }
  for (const x of [4, 532]) r(mid, x, 95, 4, 158);
  c.strokeStyle = light + "60";
  for (const radius of [32, 65, 70]) {
    c.beginPath();
    c.ellipse(270, 173, radius, radius * 0.57, 0, 0, Math.PI * 2);
    c.stroke();
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    r(light + "77", 269 + 58 * Math.cos(a), 172 + 33 * Math.sin(a), 3, 2);
  }
  if (ice) {
    for (let k = 0; k < 38; k++) {
      let x = rand() * 540,
        y = 100 + rand() * 140;
      for (let j = 0; j < 5; j++) {
        const d = rand() * 13 + 3;
        p("#89eaff40", x, y, x + d, y + 4, x + d - 3, y + 4);
        x += d;
        y += 4;
      }
    }
    for (let k = 0; k < 100; k++)
      r("#c6f2ff55", rand() * 540, 100 + rand() * 144, rand() * 7, 1);
  } else {
    for (const x of [0, 490]) {
      r("#601c2c", x, 96, 50, 156);
      for (let i = 0; i < 260; i++)
        r(
          i % 4 ? "#d74022" : "#ffad39",
          x + rand() * 36,
          96 + rand() * 154,
          rand() * 14,
          3,
        );
      for (let i = 0; i < 50; i++)
        r("#2a1928", x + rand() * 34, 99 + rand() * 144, 15, 7);
    }
    for (const x of [50, 480])
      for (let j = 96; j < 250; j += 13) {
        r("#191829", x, j, 10, 13);
        r("#ffac59", x + 1, j, 8, 3);
      }
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6;
      r("#da69476b", 264 + 77 * Math.cos(a), 169 + 44 * Math.sin(a), 12, 8);
    }
  }
  return c.canvas;
}
