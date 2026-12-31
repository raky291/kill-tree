const LINUX_SYSTEM_PIDS = new Set([1]);
const WINDOWS_SYSTEM_PIDS = new Set([0, 4]);

export function isValidPid(
	pid: number,
	platform: NodeJS.Platform = process.platform,
): boolean {
	if (!Number.isInteger(pid) || pid <= 0) {
		return false;
	}

	if (platform === "linux" && LINUX_SYSTEM_PIDS.has(pid)) {
		return false;
	}

	if (platform === "win32" && WINDOWS_SYSTEM_PIDS.has(pid)) {
		return false;
	}

	return true;
}
