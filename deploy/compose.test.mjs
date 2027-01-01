import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const gates = ["FLAG", "NOTICE", "CAMPAIGN", "PROVIDER", "COMPENSATION"].map(
  (name) => "ADMIN_" + name + "_WRITES",
);
for (const value of ["0", "1"]) {
  const env = {
    ...process.env,
    COMPOSE_DISABLE_ENV_FILE: "1",
    DATABASE_URL: "postgresql://fixture@localhost/test",
    NOTICES_ENABLED: value,
  };
  for (const key of gates) {
    if (value === "0") delete env[key];
    else env[key] = value;
  }
  const { services } = JSON.parse(
    execFileSync(
      "docker",
      ["compose", "-f", "deploy/compose.yaml", "config", "--format", "json"],
      { env, encoding: "utf8" },
    ),
  );
  for (const name of ["game", "admin", "api", "worker"])
    assert.equal(services[name].build.target, name);
  for (const name of ["game", "admin"])
    assert.equal(Object.keys(services[name].environment ?? {}).length, 0);
  for (const key of gates) {
    assert.equal(services.api.environment[key], value);
    assert.ok(!(key in services.worker.environment));
  }
  for (const name of ["api", "worker"])
    assert.equal(
      services[name].environment.NOTICES_ENABLED,
      value,
      name + " notice setting",
    );
  assert.equal(services.api.environment.ATLAS_PROCESS, "web");
}
console.log("Compose service configuration passed");
