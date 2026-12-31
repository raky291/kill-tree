import { describe, expect, it } from "vitest";
import { extractScriptPath, matchesScriptPath } from "../src/script-path";
import { parseWindowsCommandLine } from "../src/windows-argv";

describe("extractScriptPath", () => {
	it("reads the Node script after interpreter flags", () => {
		expect(
			extractScriptPath([
				"C:\\Program Files\\nodejs\\node.exe",
				"--require",
				"setup.js",
				"dist/server.js",
			]),
		).toBe("dist/server.js");
	});

	it("returns undefined for eval and native binaries", () => {
		expect(extractScriptPath(["node", "-e", "console.log(1)"])).toBeUndefined();
		expect(extractScriptPath(["C:\\app\\myapp.exe"])).toBeUndefined();
	});
});

describe("matchesScriptPath", () => {
	it("matches by suffix after normalizing separators", () => {
		expect(
			matchesScriptPath("C:\\app\\dist\\server.js", "dist/server.js", "win32"),
		).toBe(true);
	});

	it("does not match a longer filename that only shares a suffix", () => {
		expect(matchesScriptPath("/app/myserver.js", "server.js", "linux")).toBe(
			false,
		);
	});
});

describe("parseWindowsCommandLine", () => {
	it("splits quoted paths with spaces", () => {
		expect(
			parseWindowsCommandLine(
				'"C:\\Program Files\\nodejs\\node.exe" C:\\app\\dist\\server.js',
			),
		).toEqual([
			"C:\\Program Files\\nodejs\\node.exe",
			"C:\\app\\dist\\server.js",
		]);
	});
});
