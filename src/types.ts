export type KillTreeFailureReason =
	"invalid_pid" | "not_found" | "script_mismatch" | "kill_failed";

export type KillTreeResult =
	{ ok: true } | { ok: false; reason: KillTreeFailureReason };

export type KillTreeOptions = {
	scriptPath: string;
	timeoutMs?: number;
};

export type ProcessInfo = {
	pid: number;
	ppid: number;
	argv: string[];
};
