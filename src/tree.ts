import type { ProcessInfo } from "./types";

export function collectProcessTree(
	rootPid: number,
	processes: ProcessInfo[],
): number[] {
	const childrenByParent = new Map<number, number[]>();

	for (const processInfo of processes) {
		const siblings = childrenByParent.get(processInfo.ppid) ?? [];
		siblings.push(processInfo.pid);
		childrenByParent.set(processInfo.ppid, siblings);
	}

	const tree: number[] = [];
	const stack = [rootPid];
	const seen = new Set<number>();

	while (stack.length > 0) {
		const pid = stack.pop();
		if (pid === undefined || seen.has(pid)) {
			continue;
		}

		seen.add(pid);
		tree.push(pid);

		const children = childrenByParent.get(pid) ?? [];
		for (const childPid of children) {
			stack.push(childPid);
		}
	}

	return tree;
}
