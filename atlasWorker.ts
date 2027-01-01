import { setTimeout as sleep } from "node:timers/promises";

process.env.ATLAS_PROCESS = "worker";
const {
  default: app,
  recoverAtlasJobs,
  atlasBusy,
  markAtlasScan,
} = await import("./server");
const stop = new AbortController();
for (const signal of ["SIGTERM", "SIGINT"] as const)
  process.once(signal, () => stop.abort());
try {
  await app.ready();
  if (app.server.listening) throw Error("Worker must not listen for HTTP");
  do {
    try {
      await recoverAtlasJobs();
      if (!process.argv.includes("--once")) await markAtlasScan();
    } catch (error) {
      if (process.argv.includes("--once")) throw error;
      console.warn("Atlas worker scan unavailable");
    }
    if (process.argv.includes("--once") || stop.signal.aborted) break;
    await sleep(5000, undefined, { signal: stop.signal }).catch(() => {});
  } while (!stop.signal.aborted);
} finally {
  while (atlasBusy()) await sleep(250);
  await app.close();
}
