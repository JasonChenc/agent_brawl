import React from "react";

// Ivory highlights, blue enamel, deep bevels and gold fittings on a 16px grid.
const shapes = {
  blades: [
    "M1 1h3v1h1v1h1v1h1v1h1v1H6v1H5V6H4V5H3V4H2V3H1z M15 1v3h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H8v1H6V9h1V8h1V7h1V6h1V5h1V4h1V3h1V2h1V1z",
    "M1 3h1v1h1v1h1v1h1v1h1v1H4V7H3V6H2V5H1z M12 1h2v1h-1v1h-1v1h-1v1h-1v1H9V5h1V4h1V3h1z M9 9h2v1h1v2h-2v-1H9z",
    "M2 12h2v2H2z M12 12h2v2h-2z M7 10h2v1H7z",
    "M3 8h2v2h1v1h1v2H5v-1H4v-1H3z M11 8h2v3h-1v1h-1v1H9v-2h1v-1h1z M1 13h2v2H1z M13 13h2v2h-2z"
  ],
  quest: [
    "M3 1h10v1h1v2h-2v8H4V3H2V2h1z",
    "M4 3h1v9H4z M11 3h1v9h-1z M3 12h9v2H3z",
    "M6 4h4v1H6z M6 6h3v1H6z M4 14h9v1H4z M2 3h2v2H2z",
    "M3 11h6v2H3z M10 9h3v1h1v3h-1v2l-2-1h-1v-1H9v-3h1z"
  ],
  cup: [
    "M4 2h8v2H4z M5 4h2v4H5z M5 12h6v1H5z",
    "M7 4h5v4h-1v1h-1v1H6V9H5V8h2z M4 13h8v1H4z",
    "M10 4h2v4h-1v1h-1z M5 14h6v1H5z M4 4h1v4H4z",
    "M1 3h3v1H2v2h1v1h1v1H2V7H1z M12 3h3v4h-1v1h-2V7h1V6h1V4h-2z M7 10h2v2H7z M7 5h2v2H7z"
  ],
  invite: [
    "M1 5h14v2h-2v1h-2v1H9v1H7V9H5V8H3V7H1z M1 9h2v2H1z M13 9h2v2h-2z",
    "M1 7h2v1h2v1h2v2h2V9h2V8h2V7h2v6H1z",
    "M1 12h2v-1h2v1H3v1h10v-1h-2v-1h2v1h2v2H1z",
    "M7 1h2v1h2v1H9v1H7V3H5V2h2z M6 9h4v3H6z"
  ],
  paw: [
    "M5 2h2v3H4V3h1z M10 2h1v3H9V3h1z M1 6h2v2H1z M13 6h2v2h-2z M6 8h4v1H6z M5 9h2v1H5z",
    "M4 5h3v1H4z M11 3h1v3H9V5h2z M1 8h2V7h1v3H2V9H1z M12 7h1v1h2v1h-1v1h-2z M7 9h4v1h1v1h1v2H3v-2h1v-1h3z",
    "M3 13h4v1H3z M9 13h4v1H9z M4 6h2v1H4z M10 6h2v1h-2z",
    "M7 10h2v2H7z"
  ],
  wing: [
    "M2 7h2V6h2V5h2V4h2V3h2V2h3v3h-2v1h-2v1H9v1H7v1H5v1H2z",
    "M5 9h2V8h2V7h2V6h2V5h2v2h-2v1h-2v1H9v1H7v1H5z M5 12h2v-1h2v-1h3v1h-2v1H8v1H5z",
    "M7 10h2V9h2V8h2v1h-2v1H9v1H7z M5 13h3v1H5z",
    "M2 10h3v3H2z M1 13h2v2H1z"
  ],
};
const palette = ["#fff9ed","#afcffb","#6685c9","#ffd16d"];
export function ActionIcon({name}:{name:keyof typeof shapes}) {
  const i=Object.keys(shapes).indexOf(name);
  return <svg className="actionGlyph" viewBox={`${i%5*64} ${Math.floor(i/5)*64} 64 64`} aria-hidden="true">
    <image href="/shared/ui.png" width="320" height="320"/>
  </svg>
}
