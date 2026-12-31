import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const child = spawn(
	process.execPath,
	[join(dirname(fileURLToPath(import.meta.url)), "child.mjs")],
	{ stdio: "ignore" },
);

process.stdout.write(String(child.pid));
setInterval(() => {}, 1000);
