import React from "react";

import { secretIconUrl } from "./secretFx";

export function SecretIcon({ id, size = 36 }: { id: number; size?: number }) {
  return (
    <img
      src={secretIconUrl(id)}
      width={size}
      height={size}
      alt=""
      style={{ verticalAlign: "middle", flexShrink: 0 }}
    />
  );
}
