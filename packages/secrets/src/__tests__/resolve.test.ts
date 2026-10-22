import { describe, expect, it } from "vitest";
import { adapterFor, isValidProvider, resolveProviderName } from "../adapters/resolve";

describe("isValidProvider", () => {
	it("accepts the two supported providers", () => {
		expect(isValidProvider("doppler")).toBe(true);
		expect(isValidProvider("env")).toBe(true);
	});

	it("rejects 1password (removed) and anything else", () => {
		expect(isValidProvider("1password")).toBe(false);
		expect(isValidProvider("bitwarden")).toBe(false);
		expect(isValidProvider("")).toBe(false);
	});
});

describe("resolveProviderName", () => {
	it("defaults to env (no secret manager) when nothing is configured", () => {
		expect(resolveProviderName(undefined, null)).toBe("env");
	});

	it("honors a valid .secrets-provider file", () => {
		expect(resolveProviderName(undefined, "doppler\n")).toBe("doppler");
		expect(resolveProviderName(undefined, "env\n")).toBe("env");
	});

	it("treats a removed/unknown provider in the file as invalid → env default", () => {
		expect(resolveProviderName(undefined, "1password\n")).toBe("env");
		expect(resolveProviderName(undefined, "garbage\n")).toBe("env");
	});

	it("lets a valid SECRETS_PROVIDER env override win over the file", () => {
		expect(resolveProviderName("doppler", "env\n")).toBe("doppler");
	});

	it("ignores an invalid override and falls back to the file", () => {
		expect(resolveProviderName("1password", "doppler\n")).toBe("doppler");
	});
});

describe("adapterFor", () => {
	it("maps the supported providers to their adapters", () => {
		expect(adapterFor("env").name).toBe("env");
		expect(adapterFor("doppler").name).toBe("doppler");
	});
});
