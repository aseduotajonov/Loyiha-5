import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import fs from "node:fs/promises";
import { createConnection } from "node:net";
import type { Client } from "pg";

const databaseName = "prepnova_ielts";
const databaseDir = ".postgres/data";

type LocalPostgres = {
  initialise(): Promise<void>;
  start(): Promise<void>;
  getPgClient(): Client;
  stop(): Promise<void>;
};

let pg: LocalPostgres | undefined;

function isRunningAsWindowsAdministrator() {
  if (process.platform !== "win32") return false;

  const result = spawnSync("fltmc", [], { stdio: "ignore" });
  return result.status === 0;
}

function patchWindowsExecutableChmod() {
  if (process.platform !== "win32") return;

  const originalChmod = fs.chmod.bind(fs);

  fs.chmod = async (...args: Parameters<typeof fs.chmod>) => {
    try {
      await originalChmod(...args);
    } catch (error) {
      const isExecutableChmodFailure =
        error instanceof Error &&
        "code" in error &&
        error.code === "EPERM" &&
        String(args[0]).toLowerCase().endsWith(".exe");

      if (!isExecutableChmodFailure) {
        throw error;
      }
    }
  };
}

function isPortOpen(port: number) {
  return new Promise<boolean>((resolve) => {
    const socket = createConnection({ host: "127.0.0.1", port });

    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
    socket.setTimeout(1000, () => {
      socket.destroy();
      resolve(false);
    });
  });
}

function clearStalePostmasterPid() {
  const pidPath = `${databaseDir}/postmaster.pid`;

  if (!existsSync(pidPath)) return;

  const contents = readFileSync(pidPath, "utf8");
  const pid = Number(contents.split(/\r?\n/)[0]);

  if (!pid || process.platform !== "win32") return;

  try {
    process.kill(pid, 0);
  } catch {
    rmSync(pidPath, { force: true });
    console.log(`Removed stale PostgreSQL lock file at ${pidPath}.`);
  }
}

async function main() {
  if (await isPortOpen(5432)) {
    console.log(
      "PostgreSQL is already running on postgresql://postgres:postgres@localhost:5432/prepnova_ielts",
    );
    setInterval(() => undefined, 60_000);
    return;
  }

  if (isRunningAsWindowsAdministrator()) {
    throw new Error(
      "PostgreSQL cannot start from an Administrator terminal on Windows. Close this terminal, open a normal PowerShell window, and run npm.cmd run db:start again.",
    );
  }

  patchWindowsExecutableChmod();

  const { default: EmbeddedPostgres } = await import("embedded-postgres");
  pg = new EmbeddedPostgres({
    databaseDir,
    user: "postgres",
    password: "postgres",
    port: 5432,
    persistent: true,
    initdbFlags: ["--encoding=UTF8"],
  });

  clearStalePostmasterPid();

  if (!existsSync(`${databaseDir}/PG_VERSION`)) {
    await pg.initialise();
  }

  await pg.start();

  const databaseClient = pg.getPgClient();
  await databaseClient.connect();
  try {
    // template1 can inherit a Windows code page on older local clusters.
    await databaseClient.query(
      `CREATE DATABASE "${databaseName}" TEMPLATE template0 ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C'`,
    );
    console.log(`Created PostgreSQL database "${databaseName}".`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    if (!message.toLowerCase().includes("already exists")) {
      throw error;
    }
  } finally {
    await databaseClient.end();
  }

  console.log(
    "PostgreSQL is running on postgresql://postgres:postgres@localhost:5432/prepnova_ielts",
  );
  console.log("Press Ctrl+C to stop the database.");
  setInterval(() => undefined, 60_000);
}

async function stop() {
  await pg?.stop();
  process.exit(0);
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);

main().catch(async (error) => {
  console.error(error);
  await pg?.stop().catch(() => undefined);
  process.exit(1);
});
