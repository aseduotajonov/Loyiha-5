import { spawn, type ChildProcess } from "node:child_process";
import { createConnection } from "node:net";

const npmInvocation = process.env.npm_execpath
  ? { command: process.execPath, leadingArgs: [process.env.npm_execpath] }
  : {
      command: process.platform === "win32" ? "npm.cmd" : "npm",
      leadingArgs: [] as string[],
    };
const children = new Set<ChildProcess>();
let stopping = false;

function start(script: string) {
  const child = spawn(
    npmInvocation.command,
    [...npmInvocation.leadingArgs, "run", script],
    {
      cwd: process.cwd(),
      env: process.env,
      stdio: "inherit",
      windowsHide: true,
    },
  );
  children.add(child);
  child.once("exit", () => children.delete(child));
  return child;
}

async function main() {
  const database = start("db:start");
  database.once("error", (error) => {
    if (!stopping) {
      console.error("Unable to start the local database process.", error);
      void shutdown(1);
    }
  });
  database.once("exit", (code) => {
    if (!stopping) {
      console.error(
        `The local database process stopped unexpectedly (exit ${code ?? "unknown"}).`,
      );
      void shutdown(1);
    }
  });
  await waitForPort(5432, database, 60_000);

  console.log("Database is ready. Preparing the local schema...");
  await runOnce("prisma:generate");
  await runOnce("prisma:migrate:deploy");

  console.log("Starting PrepNova on http://localhost:3000.");
  const web = start("dev:web");

  web.once("exit", (code) => {
    if (!stopping) void shutdown(code ?? 1);
  });
}

function runOnce(script: string) {
  const child = start(script);

  return new Promise<void>((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (code) => {
      if (code === 0) resolve();
      else
        reject(new Error(`${script} exited with code ${code ?? "unknown"}.`));
    });
  });
}

async function shutdown(exitCode = 0) {
  if (stopping) return;
  stopping = true;

  for (const child of children) {
    if (!child.killed) child.kill("SIGTERM");
  }

  await new Promise((resolve) => setTimeout(resolve, 500));
  process.exit(exitCode);
}

async function waitForPort(
  port: number,
  child: ChildProcess,
  timeoutMs: number,
) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    if (child.exitCode !== null) {
      throw new Error(`Database startup exited with code ${child.exitCode}.`);
    }
    if (await isPortOpen(port)) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw new Error(`Timed out waiting for PostgreSQL on port ${port}.`);
}

function isPortOpen(port: number) {
  return new Promise<boolean>((resolve) => {
    const socket = createConnection({ host: "127.0.0.1", port });
    const finish = (open: boolean) => {
      socket.destroy();
      resolve(open);
    };
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
    socket.setTimeout(1000, () => finish(false));
  });
}

process.once("SIGINT", () => void shutdown(0));
process.once("SIGTERM", () => void shutdown(0));

main().catch((error) => {
  console.error(error);
  void shutdown(1);
});
