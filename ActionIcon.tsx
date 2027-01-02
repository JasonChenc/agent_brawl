import React from "react";

// Cell indices in the shared 5 × 5 atlas. Keep independent of declaration order.
const cells = {
  blades:0, quest:1, cup:2, invite:3, arena:7,
  crown:9, roster:10, agent:12, crystal:13, chart:15,
  chest:19, tree:20, shield:21,
};

export function ActionIcon({name}:{name:keyof typeof cells}) {
  const i = cells[name];
  return <svg className="actionGlyph" width="24" height="24" viewBox={`${i%5*64} ${Math.floor(i/5)*64} 64 64`} aria-hidden="true">
    <image href="/shared/ui.png" width="320" height="320"/>
  </svg>
}
