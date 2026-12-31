const NODE_FLAGS_WITH_VALUE = new Set([
	"-r",
	"--require",
	"--import",
	"--loader",
	"--experimental-loader",
	"-C",
	"--conditions",
	"--env-file",
	"--env-file-if-exists",
	"--inspect-port",
	"--inspect-publish-uid",
	"--cpu-prof-dir",
	"--cpu-prof-name",
	"--cpu-prof-interval",
	"--heap-prof-dir",
	"--heap-prof-name",
	"--heap-prof-interval",
	"--diagnostic-dir",
	"--redirect-warnings",
	"--title",
	"--trace-event-categories",
	"--trace-event-file-pattern",
	"--v8-pool-size",
	"--max-http-header-size",
	"--unhandled-rejections",
	"--tls-cipher-list",
	"--openssl-config",
	"--icu-data-dir",
	"--input-type",
	"--disable-warning",
	"--test-reporter",
	"--test-reporter-destination",
	"--watch-path",
	"--run",
]);

const NODE_EVAL_FLAGS = new Set(["-e", "--eval", "-p", "--print"]);

const PYTHON_FLAGS_WITH_VALUE = new Set(["-W", "-X", "-Q"]);
const PYTHON_EVAL_FLAGS = new Set(["-c"]);
const PYTHON_MODULE_FLAGS = new Set(["-m"]);

export function extractScriptPath(argv: string[]): string | undefined {
	if (argv.length < 2) {
		return undefined;
	}

	const interpreter = basename(argv[0] ?? "");
	const startIndex = 1;

	if (isNodeInterpreter(interpreter)) {
		return findScriptArg(argv, startIndex, {
			flagsWithValue: NODE_FLAGS_WITH_VALUE,
			evalFlags: NODE_EVAL_FLAGS,
			moduleFlags: new Set(),
		});
	}

	if (isPythonInterpreter(interpreter)) {
		return findScriptArg(argv, startIndex, {
			flagsWithValue: PYTHON_FLAGS_WITH_VALUE,
			evalFlags: PYTHON_EVAL_FLAGS,
			moduleFlags: PYTHON_MODULE_FLAGS,
		});
	}

	return findScriptArg(argv, startIndex, {
		flagsWithValue: new Set(),
		evalFlags: new Set(),
		moduleFlags: new Set(),
	});
}

export function matchesScriptPath(
	processScriptPath: string,
	expectedScriptPath: string,
	platform: NodeJS.Platform = process.platform,
): boolean {
	const processPath = normalizeScriptPath(processScriptPath, platform);
	const expectedPath = normalizeScriptPath(expectedScriptPath, platform);

	if (processPath.length === 0 || expectedPath.length === 0) {
		return false;
	}

	return (
		processPath === expectedPath || processPath.endsWith(`/${expectedPath}`)
	);
}

export function normalizeScriptPath(
	scriptPath: string,
	platform: NodeJS.Platform = process.platform,
): string {
	let normalized = scriptPath.trim().replaceAll("\\", "/");

	while (normalized.startsWith("./")) {
		normalized = normalized.slice(2);
	}

	if (platform === "win32") {
		normalized = normalized.toLowerCase();
	}

	return normalized;
}

function findScriptArg(
	argv: string[],
	startIndex: number,
	options: {
		flagsWithValue: Set<string>;
		evalFlags: Set<string>;
		moduleFlags: Set<string>;
	},
): string | undefined {
	let index = startIndex;

	while (index < argv.length) {
		const token = argv[index];
		if (token === undefined) {
			return undefined;
		}

		if (token === "--") {
			const next = argv[index + 1];
			return next && next.length > 0 ? next : undefined;
		}

		if (options.evalFlags.has(token) || options.moduleFlags.has(token)) {
			return undefined;
		}

		if (token.startsWith("-")) {
			const flagName = token.includes("=")
				? token.slice(0, token.indexOf("="))
				: token;
			if (
				options.evalFlags.has(flagName) ||
				options.moduleFlags.has(flagName)
			) {
				return undefined;
			}

			if (!token.includes("=") && options.flagsWithValue.has(token)) {
				index += 2;
				continue;
			}

			index += 1;
			continue;
		}

		return token;
	}

	return undefined;
}

function isNodeInterpreter(name: string): boolean {
	return (
		name === "node" ||
		name === "node.exe" ||
		name === "nodejs" ||
		name === "nodejs.exe"
	);
}

function isPythonInterpreter(name: string): boolean {
	return (
		name === "python" ||
		name === "python.exe" ||
		name === "python3" ||
		name === "python3.exe" ||
		/^python3\.\d+(\.exe)?$/.test(name)
	);
}

function basename(filePath: string): string {
	const normalized = filePath.replaceAll("\\", "/");
	const parts = normalized.split("/");
	return (parts[parts.length - 1] ?? "").toLowerCase();
}
