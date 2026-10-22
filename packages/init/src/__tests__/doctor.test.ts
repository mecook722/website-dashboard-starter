import { describe, expect, it } from "vitest";
import { archAdvisory } from "../doctor";

describe("archAdvisory", () => {
	it("flags Rosetta when Node is x64 on arm64 hardware", () => {
		const a = archAdvisory({ nodeArch: "x64", hardwareArch: "arm64" });
		expect(a.rosetta).toBe(true);
		expect(a.message).toContain("doppler run");
	});

	it("normalizes uname strings (x86_64 / aarch64)", () => {
		expect(archAdvisory({ nodeArch: "x64", hardwareArch: "aarch64" }).rosetta).toBe(true);
		expect(archAdvisory({ nodeArch: "arm64", hardwareArch: "aarch64" }).rosetta).toBe(false);
		expect(archAdvisory({ nodeArch: "x64", hardwareArch: "x86_64" }).rosetta).toBe(false);
	});

	it("is silent on a matched toolchain", () => {
		expect(archAdvisory({ nodeArch: "arm64", hardwareArch: "arm64" }).message).toBeNull();
		expect(archAdvisory({ nodeArch: "x64", hardwareArch: "x86_64" }).message).toBeNull();
	});
});
