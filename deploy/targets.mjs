import { execFileSync } from "node:child_process";
import { relative } from "node:path";
import ts from "typescript";

const all = ["game", "admin", "api", "worker"];
const config = ts.readConfigFile("tsconfig.json", ts.sys.readFile).config;
const { options } = ts.parseJsonConfigFileContent(
  config,
  ts.sys,
  process.cwd(),
);
const sources = new Map();
for (const [name, entries] of Object.entries({
  game: ["main.tsx"],
  admin: ["admin.tsx"],
  api: ["server.ts", "adminBootstrap.ts"],
  worker: ["atlasWorker.ts"],
})) {
  const program = ts.createProgram(entries, options);
  for (const source of program.getSourceFiles()) {
    const path = relative(process.cwd(), source.fileName).replaceAll("\\", "/");
    if (path.startsWith("node_modules/")) continue;
    if (!sources.has(path)) sources.set(path, []);
    sources.get(path).push(name);
  }
}
function affected(file) {
  if (sources.has(file)) return sources.get(file);
  if (/^(admin\.html|admin\.css)$/.test(file)) return ["admin"];
  if (
    /^(public\/|assets\/|index\.html$|CHANGELOG\.md$|deploy\/game\.conf$)|\.css$/.test(
      file,
    )
  )
    return ["game"];
  if (/^(art|skill)\.md$/.test(file)) return ["api"];
  if (/^(prisma\/|deploy\/api\.json$)/.test(file)) return ["api", "worker"];
  if (file === "vite.config.ts") return ["game", "admin"];
  if (/^(docs\/|README\.md$|AGENTS\.md$)|\.test\.(ts|mjs)$/.test(file))
    return [];
  return all;
}
export function targets(paths) {
  const selected = new Set(paths.flatMap(affected));
  return all.filter((name) => selected.has(name));
}
if (import.meta.main) {
  const base = process.argv[2];
  let selected = all;
  if (base && !/^0+$/.test(base)) {
    if (!/^[a-f0-9]{40}$/.test(base)) throw Error("Expected full commit SHA");
    const paths = execFileSync(
      "git",
      ["diff", "--name-only", "--no-renames", "-z", base, "HEAD"],
      { encoding: "utf8" },
    )
      .split("\0")
      .filter(Boolean);
    selected = targets(paths);
  }
  console.log(JSON.stringify(selected));
}
