import { readdir, readFile } from "node:fs/promises";
import type { ProcessInfo } from "./types";

export async function getLinuxProcess(
	pid: number,
): Promise<ProcessInfo | null> {
	try {
		const [stat, cmdline] = await Promise.all([
			readFile(`/proc/${pid}/stat`, "utf8"),
			readFile(`/proc/${pid}/cmdline`),
		]);

		return {
			pid,
			ppid: parsePpid(stat),
			argv: parseCmdline(cmdline),
		};
	} catch (error) {
		if (isMissingProcess(error)) {
			return null;
		}
		throw error;
	}
}

export async function listLinuxProcesses(): Promise<ProcessInfo[]> {
	const entries = await readdir("/proc");
	const processes: ProcessInfo[] = [];

	for (const entry of entries) {
		if (!/^\d+$/.test(entry)) {
			continue;
		}

		const processInfo = await getLinuxProcess(Number(entry));
		if (processInfo !== null) {
			processes.push(processInfo);
		}
	}

	return processes;
}

export function signalLinuxProcess(
	pid: number,
	signal: "SIGTERM" | "SIGKILL",
): void {
	try {
		process.kill(pid, signal);
	} catch (error) {
		if (!isMissingProcess(error) && !isPermissionError(error)) {
			throw error;
		}
	}
}

function parseCmdline(buffer: Buffer): string[] {
	return buffer
		.toString("utf8")
		.split("\0")
		.filter((part) => part.length > 0);
}

function parsePpid(stat: string): number {
	const closingParen = stat.lastIndexOf(")");
	const rest = stat
		.slice(closingParen + 2)
		.trim()
		.split(/\s+/);
	return Number(rest[1]);
}

function isMissingProcess(error: unknown): boolean {
	return hasCode(error, "ENOENT") || hasCode(error, "ESRCH");
}

function isPermissionError(error: unknown): boolean {
	return hasCode(error, "EPERM") || hasCode(error, "EACCES");
}

function hasCode(error: unknown, code: string): boolean {
	return (
		typeof error === "object" &&
		error !== null &&
		"code" in error &&
		error.code === code
	);
}
