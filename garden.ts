import { sheet } from "./pixel";
export function garden() {
  const { c, rect: r, poly: p } = sheet(540, 260);
  let seed = 97;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const night = "#12132d";
  function glow(x, y, size, col) {
    const g = c.createRadialGradient(x, y, 0, x, y, size);
    g.addColorStop(0, col);
    g.addColorStop(1, col.slice(0, 7) + "00");
    c.fillStyle = g;
    c.fillRect(x - size, y - size, size * 2, size * 2);
  }
  const sky = c.createLinearGradient(0, 0, 0, 90);
  ["#0e1032", "#392972", "#ac589d", "#ffb690"].forEach((col, i) =>
    sky.addColorStop(i / 3, col),
  );
  c.fillStyle = sky;
  c.fillRect(0, 0, 540, 104);
  for (let i = 0; i < 220; i++) r("#fff2df99", rand() * 540, rand() * 69);
  glow(270, 48, 91, "#ffac9999");
  for (let j = -29; j < 29; j++) {
    const u = Math.sqrt(841 - j * j) | 0;
    r(j < 8 ? "#fff1c6" : "#ffdbaf", 270 - u, 49 + j, 2 * u);
  }
  for (let i = 0; i < 60; i++)
    r("#ffc2c546", rand() * 540, 30 + rand() * 40, rand() * 47, rand() * 2);
  for (let layer = 0; layer < 3; layer++) {
    for (let x = 0; x < 540; x++) {
      const y =
        77 +
        layer * 7 -
        7 * Math.sin(x * 0.092 + layer) -
        rand() * 4 -
        Math.abs(270 - x) * 0.125;
      r(["#794f92", "#523e80", "#2d2957"][layer], x, y, 1, 98 - y);
    }
  }
  for (const [x, y] of [
    [102, 44],
    [196, 58],
    [351, 49],
    [415, 55],
    [464, 35],
  ]) {
    r(night, x, y - 14, 1, 28);
    for (let j = 0; j < 4; j++) {
      const v = y + j * 10,
        l = 12 + j * 3;
      r("#231b40", x - l + 6, v, l * 2 - 12, 12);
      for (let z = x - l + 8; z < x + l - 6; z += 4)
        r("#ffae70", z, v + 3, 2, 4);
      p(
        night,
        x - l,
        v - 2,
        x - l + 4,
        v,
        x,
        v - 7,
        x + l - 4,
        v,
        x + l,
        v - 2,
        x + l - 3,
        v + 3,
        x - l + 3,
        v + 3,
      );
    }
  }
  r("#593f78", 0, 84, 540, 12);
  for (let i = 0; i < 450; i++) {
    const x = rand() * 540;
    r(
      Math.abs(x - 270) < 24 ? "#ffcb91aa" : "#e3a7fa45",
      x,
      84 + rand() * 11,
      rand() * 12,
    );
  }
  // Wet stone, tile bevels, reflected light
  r("#15162f", 0, 95, 540, 165);
  for (let j = 0; j < 11; j++)
    for (let i = -1; i < 14; i++) {
      const x = i * 42 + (j % 2) * 21,
        y = 98 + j * 15;
      r(
        ["#25243f", "#292a48", "#24233e", "#2c2a49"][(rand() * 4) | 0],
        x,
        y,
        41,
        14,
      );
      r("#444264", x, y, 40);
      r("#333459", x, y + 1, 1, 12);
      for (let t = 0; t < 11; t++)
        r(
          rand() < 0.5 ? "#12132a44" : "#9787c921",
          x + rand() * 35,
          y + rand() * 12 + 1,
          rand() * 6,
        );
    }
  glow(270, 104, 180, "#ed84bf33");
  for (const size of [93, 89, 68, 31]) {
    c.strokeStyle = "#dc9b985c";
    c.beginPath();
    c.ellipse(270, 173, size, size * 0.62, 0, 0, 7);
    c.stroke();
  }
  for (let i = 0; i < 12; i++) {
    c.save();
    c.translate(270, 173);
    c.scale(1, 0.62);
    c.rotate((i * Math.PI) / 6);
    p("#fbb9aa36", 0, 76, -3, 84, 0, 88, 3, 84);
    p("#fbb9aa26", 0, 12, -6, 39, 0, 65, 6, 39, 0, 47, -3, 39);
    c.restore();
  }
  for (let side = 0; side < 2; side++) {
    c.save();
    if (side) {
      c.translate(540, 0);
      c.scale(-1, 1);
    }
    // stone balustrade
    for (let x = 0; x < 260; x += 42) {
      r(night, x, 86, 42, 3);
      r("#be5964", x, 85, 42);
      r(night, x, 91, 42, 3);
      r(night, x, 81, 5, 18);
      r("#ac5163", x, 81, 2, 14);
      r("#ffb784", x - 1, 80, 7, 2);
    }
    // blossom trees
    p(
      night,
      0,
      105,
      14,
      64,
      6,
      9,
      22,
      23,
      23,
      53,
      42,
      33,
      92,
      23,
      48,
      39,
      32,
      60,
      24,
      85,
      34,
      103,
    );
    for (let j = 0; j < 58; j++) {
      const x = rand() * 113,
        y = rand() * 42 - x * 0.12;
      for (let k = 0; k < 75; k++) {
        const u = rand() * 22 - 11,
          v = rand() * 14 - 7;
        if (u * u + 2 * v * v < 103)
          r(
            ["#53204e", "#932961", "#ca4176", "#ff7397", "#ffc4bd"][
              Math.max(0, Math.min(4, Math.floor(2 - v * 0.29 + rand())))
            ],
            x + u,
            y + v,
            2 + rand() * 4,
            2,
          );
      }
    }
    for (let x of [42, 126, 210]) {
      r(night, x - 3, 78, 11, 19);
      r(night, x - 6, 94, 17, 5);
      p(night, x - 9, 82, x + 2, 74, x + 12, 82);
      r("#ff6b51", x - 2, 82, 9, 9);
      r("#ffe7a2", x, 82, 5, 8);
      glow(x, 86, 24, "#ff824aaa");
      for (let k = 0; k < 40; k++)
        r("#ffa17529", x + rand() * 12 - 6, 100 + rand() * 31, rand() * 7);
    }
    for (let j = 0; j < 300; j++) {
      const x = rand() ** 3 * 233,
        y = rand() * 159 + 99;
      r(j % 2 ? "#fc779877" : "#ffbab966", x, y, rand() * 3 + 1, 1);
    }
    for (let y of [133, 194, 245]) {
      r(night, 0, y, 11, 10);
      r("#ff925b", 1, y + 1, 7, 6);
      glow(5, y, 26, "#ff74459a");
    }
    c.restore();
  }
  r(night, 0, 252, 540, 8);
  r("#905570", 0, 251, 540);
  for (let x = 0; x < 540; x += 30) {
    r("#454065", x, 253, 28, 2);
    r("#ff9886", x + 8, 256, 9);
  }
  return c.canvas;
}
