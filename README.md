# @raky291/kill-tree

Kill a process tree by PID after checking that the process command line points at the expected script path.

The library looks at the script argument (`dist/server.js`), not the interpreter name (`node` or `node.exe`). If the PID is invalid, missing, or running a different script, nothing is killed.

## Install

```bash
pnpm add @raky291/kill-tree
```

Requires Node.js 22 or newer. Supported platforms: Windows and Linux.

## Usage

```ts
import { killTree } from "@raky291/kill-tree";

const result = await killTree(1234, { scriptPath: "dist/server.js" });

if (!result.ok) {
	console.error(result.reason);
}
```

`scriptPath` is matched as a suffix after normalizing `\` to `/`. On Windows the comparison ignores case. `dist/server.js` matches `C:\app\dist\server.js`. `server.js` does not match `myserver.js`.

## API

```ts
killTree(pid: number, options: KillTreeOptions): Promise<KillTreeResult>
```

```ts
type KillTreeOptions = {
	scriptPath: string;
	timeoutMs?: number; // default 5000; Linux only, wait after SIGTERM
};

type KillTreeResult =
	| { ok: true }
	| {
			ok: false;
			reason: "invalid_pid" | "not_found" | "script_mismatch" | "kill_failed";
	  };
```

### PID checks

`killTree` rejects values that are not positive integers, plus system PIDs: `1` on Linux, `0` and `4` on Windows. Those cases return `{ ok: false, reason: "invalid_pid" }`.

### Kill behavior

- Linux: send `SIGTERM` to the tree, wait `timeoutMs`, then `SIGKILL` any survivors.
- Windows: `taskkill /PID <pid> /T /F` immediately.

Children are killed because they belong to the tree. Their script path is not rechecked.

## Result reasons

- `invalid_pid`: PID is not a usable process id
- `not_found`: no process with that PID
- `script_mismatch`: command line script path does not match `scriptPath`
- `kill_failed`: the tree was still alive after the kill attempt

## Development

```bash
pnpm install
pnpm test
pnpm typecheck
pnpm lint
pnpm build
```
