import { spawn } from "node:child_process";
import { config } from "dotenv";

config();

const port = process.env.FRONTEND_PORT || process.env.PORT || "3000";
const nextBin = "./node_modules/.bin/next";

const child = spawn(nextBin, ["dev", "-p", port], {
  stdio: "inherit",
  env: {
    ...process.env,
    PORT: port,
  },
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }

  process.exit(code ?? 0);
});
