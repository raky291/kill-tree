export function parseWindowsCommandLine(commandLine: string): string[] {
	const args: string[] = [];
	let current = "";
	let inQuotes = false;
	let index = 0;

	while (index < commandLine.length) {
		const char = commandLine[index];

		if (char === undefined) {
			break;
		}

		if (char === '"') {
			inQuotes = !inQuotes;
			index += 1;
			continue;
		}

		if (!inQuotes && (char === " " || char === "\t")) {
			if (current.length > 0) {
				args.push(current);
				current = "";
			}
			index += 1;
			continue;
		}

		if (char === "\\") {
			let slashCount = 0;
			while (commandLine[index] === "\\") {
				slashCount += 1;
				index += 1;
			}

			if (commandLine[index] === '"') {
				current += "\\".repeat(Math.floor(slashCount / 2));
				if (slashCount % 2 === 1) {
					current += '"';
					index += 1;
				}
				continue;
			}

			current += "\\".repeat(slashCount);
			continue;
		}

		current += char;
		index += 1;
	}

	if (current.length > 0) {
		args.push(current);
	}

	return args;
}
