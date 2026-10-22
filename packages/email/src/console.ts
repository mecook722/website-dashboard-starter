import { randomUUID } from "node:crypto";
import { Effect, Layer } from "effect";
import { Email } from "./service";

export const ConsoleEmailLive = Layer.succeed(Email, {
	send: (options) =>
		Effect.sync(() => {
			const id = `console-${randomUUID().slice(0, 8)}`;
			console.log("──────────────────────────────────────");
			console.log(`[email:console] Email #${id}`);
			console.log(`  To:      ${Array.isArray(options.to) ? options.to.join(", ") : options.to}`);
			console.log(`  Subject: ${options.subject}`);
			console.log(`  From:    ${options.from || "(default)"}`);
			if (options.html) {
				console.log(`  Body:    ${options.html.slice(0, 200)}...`);
			}
			console.log("──────────────────────────────────────");
			return { id };
		}),
});
