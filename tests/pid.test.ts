import { describe, expect, it } from "vitest";
import { isValidPid } from "../src/pid";

describe("isValidPid", () => {
	it("rejects non-integers, non-positive values, and non-finite numbers", () => {
		expect(isValidPid(-1, "linux")).toBe(false);
		expect(isValidPid(0, "linux")).toBe(false);
		expect(isValidPid(1.5, "linux")).toBe(false);
		expect(isValidPid(Number.NaN, "linux")).toBe(false);
		expect(isValidPid(Number.POSITIVE_INFINITY, "linux")).toBe(false);
	});

	it("rejects Linux PID 1 and Windows PIDs 0 and 4", () => {
		expect(isValidPid(1, "linux")).toBe(false);
		expect(isValidPid(1, "win32")).toBe(true);
		expect(isValidPid(4, "win32")).toBe(false);
		expect(isValidPid(4, "linux")).toBe(true);
	});

	it("accepts ordinary PIDs", () => {
		expect(isValidPid(1234, "linux")).toBe(true);
		expect(isValidPid(1234, "win32")).toBe(true);
	});
});
