import { type ChildProcess, spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { killTree } from "../src/index";
import { isAlive, sleep } from "../src/sleep";

const fixturesDir = join(dirname(fileURLToPath(import.meta.url)), "fixtures");
const spawned: ChildProcess[] = [];

afterEach(() => {
	for (const child of spawned) {
		if (child.pid !== undefined && isAlive(child.pid)) {
			child.kill("SIGKILL");
		}
	}
	spawned.length = 0;
});

describe("killTree", () => {
	it("returns invalid_pid for illegal and system PIDs", async () => {
		await expect(killTree(-8, { scriptPath: "hold.mjs" })).resolves.toEqual({
			ok: false,
			reason: "invalid_pid",
		});
		await expect(killTree(0, { scriptPath: "hold.mjs" })).resolves.toEqual({
			ok: false,
			reason: "invalid_pid",
		});
		await expect(killTree(1.2, { scriptPath: "hold.mjs" })).resolves.toEqual({
			ok: false,
			reason: "invalid_pid",
		});
		await expect(
			killTree(Number.NaN, { scriptPath: "hold.mjs" }),
		).resolves.toEqual({
			ok: false,
			reason: "invalid_pid",
		});

		const systemPid = process.platform === "win32" ? 4 : 1;
		await expect(
			killTree(systemPid, { scriptPath: "hold.mjs" }),
		).resolves.toEqual({
			ok: false,
			reason: "invalid_pid",
		});
	});

	it("returns not_found when the PID does not exist", async () => {
		const child = await spawnFixture("hold.mjs");
		const pid = requirePid(child);
		child.kill("SIGKILL");
		await waitForExit(pid);

		await expect(killTree(pid, { scriptPath: "hold.mjs" })).resolves.toEqual({
			ok: false,
			reason: "not_found",
		});
	});

	it("does not kill the process when scriptPath does not match", async () => {
		const child = await spawnFixture("hold.mjs");
		const pid = requirePid(child);

		await expect(killTree(pid, { scriptPath: "other.mjs" })).resolves.toEqual({
			ok: false,
			reason: "script_mismatch",
		});
		expect(isAlive(pid)).toBe(true);
	});

	it("kills a process started with node and a TypeScript script path", async () => {
		const child = await spawnFixture("hold.ts");
		const pid = requirePid(child);

		await expect(killTree(pid, { scriptPath: "hold.ts" })).resolves.toEqual({
			ok: true,
		});

		await waitForExit(pid);
		expect(isAlive(pid)).toBe(false);
	});

	it("does not treat server.js as a match for myserver.js", async () => {
		const child = await spawnFixture("myserver.js");
		const pid = requirePid(child);

		await expect(killTree(pid, { scriptPath: "server.js" })).resolves.toEqual({
			ok: false,
			reason: "script_mismatch",
		});
		expect(isAlive(pid)).toBe(true);
	});

	it("kills a parent process and its child when the suffix matches", async () => {
		const parent = spawn(process.execPath, [join(fixturesDir, "parent.mjs")], {
			stdio: ["ignore", "pipe", "ignore"],
		});
		spawned.push(parent);

		const childPid = await readChildPid(parent);
		const parentPid = requirePid(parent);

		await expect(
			killTree(parentPid, { scriptPath: "parent.mjs" }),
		).resolves.toEqual({ ok: true });

		await waitForExit(parentPid);
		await waitForExit(childPid);
		expect(isAlive(parentPid)).toBe(false);
		expect(isAlive(childPid)).toBe(false);
	});

	it.skipIf(process.platform !== "linux")(
		"force kills after timeout when the process ignores SIGTERM",
		async () => {
			const child = await spawnFixture("ignore-sigterm.mjs");
			const pid = requirePid(child);

			await expect(
				killTree(pid, { scriptPath: "ignore-sigterm.mjs", timeoutMs: 200 }),
			).resolves.toEqual({ ok: true });

			await waitForExit(pid);
			expect(isAlive(pid)).toBe(false);
		},
	);
});

async function spawnFixture(name: string): Promise<ChildProcess> {
	const child = spawn(process.execPath, [join(fixturesDir, name)], {
		stdio: "ignore",
	});
	spawned.push(child);
	await waitUntilAlive(requirePid(child));
	await sleep(150);
	return child;
}

function requirePid(child: ChildProcess): number {
	if (child.pid === undefined) {
		throw new Error("Fixture process did not receive a PID");
	}
	return child.pid;
}

async function waitUntilAlive(pid: number): Promise<void> {
	const deadline = Date.now() + 5000;
	while (Date.now() < deadline) {
		if (isAlive(pid)) {
			return;
		}
		await sleep(20);
	}
	throw new Error(`Process ${pid} did not start`);
}

async function waitForExit(pid: number): Promise<void> {
	const deadline = Date.now() + 5000;
	while (Date.now() < deadline) {
		if (!isAlive(pid)) {
			return;
		}
		await sleep(20);
	}
	throw new Error(`Process ${pid} is still alive`);
}

async function readChildPid(parent: ChildProcess): Promise<number> {
	const stdout = parent.stdout;
	if (stdout === null) {
		throw new Error("Parent fixture stdout is missing");
	}

	const chunk = await new Promise<string>((resolve, reject) => {
		const timer = setTimeout(() => {
			reject(new Error("Timed out waiting for child PID"));
		}, 5000);

		stdout.once("data", (data: Buffer | string) => {
			clearTimeout(timer);
			resolve(String(data));
		});
		parent.once("error", (error) => {
			clearTimeout(timer);
			reject(error);
		});
	});

	const pid = Number(chunk.trim());
	if (!Number.isInteger(pid) || pid <= 0) {
		throw new Error(`Invalid child PID: ${chunk}`);
	}
	return pid;
}
