import {
  mkdirSync,
  readdirSync,
  statSync,
  unlinkSync,
  writeFileSync,
  createReadStream,
} from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
// Single server cache. Never put raw files under dist or into the battle database.
export function originals(
  dir = ".local/atlas-originals",
  limit = 2 * 1024 ** 3,
  ttl = 86400000,
) {
  const path = (user: string, id: string) =>
    join(
      dir,
      createHash("sha256").update(user).digest("hex") + "." + id + ".png",
    );
  const clean = (reserve = 0, replace = "") => {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const files = readdirSync(dir)
      .filter((n) => /^[a-f0-9]{64}\.[a-f0-9-]{36}\.png$/.test(n))
      .map((n) => {
        const file = join(dir, n);
        const { size, mtimeMs } = statSync(file);
        return { file, size, mtimeMs };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs);
    let used = reserve;
    for (const f of files) {
      if (
        (replace && f.file.startsWith(replace + ".")) ||
        Date.now() - f.mtimeMs >= ttl ||
        used + f.size > limit
      )
        unlinkSync(f.file);
      else used += f.size;
    }
  };
  function expires(user: string, id: string) {
    if (!/^[a-f0-9-]{36}$/.test(id)) return 0;
    try {
      const end = statSync(path(user, id)).mtimeMs + ttl;
      return end > Date.now() ? end : 0;
    } catch {
      return 0;
    }
  }
  return {
    clean,
    expires,
    save(user: string, id: string, raw: Buffer) {
      if (!/^[a-f0-9-]{36}$/.test(id) || raw.length > limit) return;
      const dest = path(user, id);
      clean(raw.length, dest.slice(0, -41));
      writeFileSync(dest, raw, { mode: 0o600, flag: "wx" });
    },
    open(user: string, id: string) {
      return expires(user, id) ? createReadStream(path(user, id)) : null;
    },
  };
}
