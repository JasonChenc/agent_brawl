import { strict as assert } from "node:assert";
import { precipitation, position } from "./precipitation";

for (const kind of ["细雨","阵雨","秋雨","花雨","落叶","飞雪","飘雪"]) {
  const particles = precipitation(10, kind, 317);
  assert.deepEqual(particles, precipitation(10, kind, 317));
  assert(particles.length >= 30);
  for (const p of particles) {
    const impact = p.fall - p.offset;
    const before = position(p, impact - 1);
    const at = position(p, impact);
    const resting = position(p, impact + 12);
    assert(before.y < at.y);
    assert(at.y >= 230 && at.y <= 512);
    assert(Math.abs(at.x - p.x) < .001);
    assert(Math.abs(at.y - p.y) < .001);
    if (!p.rain) {
      assert(resting.alpha > 0);
      position(p, impact + 1200);
      assert.deepEqual(resting, position(p, impact + 12));
      assert.equal(resting.y, at.y);
      assert.equal(position(p, impact + 13).x, resting.x);
    }
    assert(position(p, impact + p.rest - .01).alpha < .01);
    assert(position(p, impact + p.rest + .01).y < 0);
  }
}
console.log("Weather contact, retention, fade and replay checks passed");
