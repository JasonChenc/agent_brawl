import { landscape } from "./landscapes";
import { garden } from "./garden";
export function ground(id: number) {
  return id ? landscape(id) : garden();
}
