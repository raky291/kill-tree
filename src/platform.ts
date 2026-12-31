import {
	getLinuxProcess,
	listLinuxProcesses,
	signalLinuxProcess,
} from "./linux";
import type { ProcessInfo } from "./types";
import {
	getWindowsProcess,
	killWindowsTree,
	listWindowsProcesses,
} from "./windows";

export async function getProcess(pid: number): Promise<ProcessInfo | null> {
	if (process.platform === "win32") {
		return getWindowsProcess(pid);
	}

	if (process.platform === "linux") {
		return getLinuxProcess(pid);
	}

	throw new Error(`Unsupported platform: ${process.platform}`);
}

export async function listProcesses(): Promise<ProcessInfo[]> {
	if (process.platform === "win32") {
		return listWindowsProcesses();
	}

	if (process.platform === "linux") {
		return listLinuxProcesses();
	}

	throw new Error(`Unsupported platform: ${process.platform}`);
}

export async function forceKillTree(
	rootPid: number,
	tree: number[],
): Promise<void> {
	if (process.platform === "win32") {
		await killWindowsTree(rootPid);
		return;
	}

	for (const pid of [...tree].reverse()) {
		signalLinuxProcess(pid, "SIGKILL");
	}
}

export function requestGracefulStop(tree: number[]): void {
	for (const pid of [...tree].reverse()) {
		signalLinuxProcess(pid, "SIGTERM");
	}
}
