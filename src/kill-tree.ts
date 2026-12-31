import { isValidPid } from "./pid";
import {
	forceKillTree,
	getProcess,
	listProcesses,
	requestGracefulStop,
} from "./platform";
import { extractScriptPath, matchesScriptPath } from "./script-path";
import { isAlive, sleep } from "./sleep";
import { collectProcessTree } from "./tree";
import type { KillTreeOptions, KillTreeResult } from "./types";

const DEFAULT_TIMEOUT_MS = 5000;
const POLL_INTERVAL_MS = 50;

export async function killTree(
	pid: number,
	options: KillTreeOptions,
): Promise<KillTreeResult> {
	if (!isValidPid(pid)) {
		return { ok: false, reason: "invalid_pid" };
	}

	const processInfo = await getProcess(pid);
	if (processInfo === null) {
		return { ok: false, reason: "not_found" };
	}

	if (!scriptMatches(processInfo.argv, options.scriptPath)) {
		return { ok: false, reason: "script_mismatch" };
	}

	const tree = collectProcessTree(pid, await listProcesses());

	const confirmed = await getProcess(pid);
	if (confirmed === null) {
		return { ok: false, reason: "not_found" };
	}

	if (!scriptMatches(confirmed.argv, options.scriptPath)) {
		return { ok: false, reason: "script_mismatch" };
	}

	if (process.platform === "win32") {
		await forceKillTree(pid, tree);
		return (await waitUntilDead(tree, DEFAULT_TIMEOUT_MS))
			? { ok: true }
			: { ok: false, reason: "kill_failed" };
	}

	requestGracefulStop(tree);

	const timeoutMs = resolveTimeout(options.timeoutMs);
	if (await waitUntilDead(tree, timeoutMs)) {
		return { ok: true };
	}

	await forceKillTree(pid, tree);
	return (await waitUntilDead(tree, DEFAULT_TIMEOUT_MS))
		? { ok: true }
		: { ok: false, reason: "kill_failed" };
}

function scriptMatches(argv: string[], scriptPath: string): boolean {
	const processScriptPath = extractScriptPath(argv);
	if (processScriptPath === undefined) {
		return false;
	}

	return matchesScriptPath(processScriptPath, scriptPath);
}

function resolveTimeout(timeoutMs: number | undefined): number {
	if (timeoutMs === undefined) {
		return DEFAULT_TIMEOUT_MS;
	}

	if (!Number.isFinite(timeoutMs) || timeoutMs < 0) {
		return DEFAULT_TIMEOUT_MS;
	}

	return timeoutMs;
}

async function waitUntilDead(
	tree: number[],
	timeoutMs: number,
): Promise<boolean> {
	const deadline = Date.now() + timeoutMs;

	while (Date.now() <= deadline) {
		if (tree.every((pid) => !isAlive(pid))) {
			return true;
		}
		await sleep(POLL_INTERVAL_MS);
	}

	return tree.every((pid) => !isAlive(pid));
}
