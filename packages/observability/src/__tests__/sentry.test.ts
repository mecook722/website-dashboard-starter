import { describe, expect, it } from "vitest";
import { sentryDsn } from "../sentry";

describe("sentryDsn", () => {
	it("returns the DSN when it is a real value", () => {
		expect(sentryDsn("https://abc@o1.ingest.sentry.io/1")).toBe(
			"https://abc@o1.ingest.sentry.io/1",
		);
	});

	it("returns undefined when unset", () => {
		expect(sentryDsn(undefined)).toBeUndefined();
		expect(sentryDsn("")).toBeUndefined();
	});

	it("returns undefined for a generated placeholder", () => {
		expect(sentryDsn("changeme-next_public_sentry_dsn")).toBeUndefined();
	});
});
