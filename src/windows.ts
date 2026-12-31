import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { ProcessInfo } from "./types";
import { parseWindowsCommandLine } from "./windows-argv";

const execFileAsync = promisify(execFile);

type CimProcess = {
	ProcessId?: number;
	ParentProcessId?: number;
	CommandLine?: string | null;
};

export async function getWindowsProcess(
	pid: number,
): Promise<ProcessInfo | null> {
	const processes = await queryWindowsProcesses(
		`Get-CimInstance Win32_Process -Filter "ProcessId = ${pid}"`,
	);
	return processes[0] ?? null;
}

export async function listWindowsProcesses(): Promise<ProcessInfo[]> {
	return queryWindowsProcesses("Get-CimInstance Win32_Process");
}

export async function killWindowsTree(pid: number): Promise<void> {
	try {
		await execFileAsync("taskkill", ["/PID", String(pid), "/T", "/F"], {
			windowsHide: true,
		});
	} catch (error) {
		if (!isTaskkillMissingProcess(error)) {
			throw error;
		}
	}
}

async function queryWindowsProcesses(command: string): Promise<ProcessInfo[]> {
	const { stdout } = await execFileAsync(
		"powershell.exe",
		[
			"-NoProfile",
			"-NonInteractive",
			"-Command",
			`${command} | Select-Object ProcessId,ParentProcessId,CommandLine | ConvertTo-Json -Compress`,
		],
		{
			windowsHide: true,
			maxBuffer: 20 * 1024 * 1024,
		},
	);

	const trimmed = stdout.trim();
	if (trimmed.length === 0) {
		return [];
	}

	const parsed: CimProcess | CimProcess[] = JSON.parse(trimmed) as
		| CimProcess
		| CimProcess[];
	const rows = Array.isArray(parsed) ? parsed : [parsed];

	return rows.flatMap((row) => {
		if (typeof row.ProcessId !== "number") {
			return [];
		}

		return [
			{
				pid: row.ProcessId,
				ppid: typeof row.ParentProcessId === "number" ? row.ParentProcessId : 0,
				argv:
					typeof row.CommandLine === "string" && row.CommandLine.length > 0
						? parseWindowsCommandLine(row.CommandLine)
						: [],
			},
		];
	});
}

function isTaskkillMissingProcess(error: unknown): boolean {
	if (typeof error !== "object" || error === null) {
		return false;
	}

	const code = "code" in error ? error.code : undefined;
	const stderr = "stderr" in error ? String(error.stderr) : "";
	return code === 128 || /not found|no se encontr/i.test(stderr);
}
