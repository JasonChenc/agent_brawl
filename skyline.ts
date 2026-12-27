/** Static pixel backdrop for the fighter selection screen. */
export function skyline() {
  const c = document.createElement("canvas");
  c.width = 320;
  c.height = 124;
  const g = c.getContext("2d")!;
  let seed = 123;
  const rand = (n: number) =>
    Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * n);
  function block(x: number, y: number, w: number, h: number, color: string) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }
  const sky = g.createLinearGradient(0, 0, 0, 109);
  ["#100f29", "#403470", "#a55395", "#ff926c"].forEach((v, i) =>
    sky.addColorStop(i / 3, v),
  );
  g.fillStyle = sky;
  g.fillRect(0, 0, 320, 124);
  for (let i = 0; i < 195; i++) block(rand(320), rand(60), 1, 1, "#fff5d990");
  for (let y = -26; y <= 26; y++) {
    const w = Math.round(Math.sqrt(676 - y * y));
    block(236 - w, 40 + y, w * 2, 1, y < 0 ? "#fff1c8" : "#ffcf97");
  }
  for (let i = 0; i < 75; i++)
    block(rand(320), 20 + rand(58), rand(38), 1 + rand(2), "#f391ac55");
  for (let l = 0; l < 3; l++) {
    const ink = ["#694179", "#392955", "#191732"][l];
    for (let x = 0; x < 320; x += 6 + rand(8)) {
      const h =
        57 + 12 * l + rand(22) - (Math.abs(x - 236) > 42 ? rand(32) : 0);
      block(x, h, 12, 108 - h, ink);
      if (rand(3) === 0) {
        for (let i = 0; i < 15; i++)
          block(
            x + Math.floor(i / 2) - 1,
            h - i,
            15 - 2 * Math.floor(i / 2),
            1,
            ink,
          );
        block(x + 6, h - 22, 1, 16, ink);
        block(x + 7, h - 21, 6, 3, "#df5368");
      }
      for (let j = h + 3; j < 99; j += 5)
        block(x + rand(9), j, 1, 2, "#ffbf77aa");
    }
  }
  block(0, 99, 320, 25, "#100e23");
  for (let y = 99; y < 124; y += 6)
    for (let x = -rand(20); x < 320; x += 21) {
      block(x, y, 20, 5, y === 99 ? "#65405e" : "#241d39");
      block(x, y, 20, 1, y === 99 ? "#ffbb86" : "#483050");
    }
  for (let i = 0; i < 40; i++) block(rand(320), 52 + rand(49), 1, 1, "#ffc885");
  return c.toDataURL();
}
