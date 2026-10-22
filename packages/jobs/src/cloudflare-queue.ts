import { Effect, Layer } from "effect";
import { JobError, Jobs } from "./service";

interface QueueConfig {
	url: string;
	token: string;
}

export const CloudflareQueueJobsLive = (config: QueueConfig) =>
	Layer.succeed(Jobs, {
		enqueue: (job) =>
			Effect.tryPromise({
				try: async () => {
					const response = await fetch(config.url, {
						method: "POST",
						headers: {
							"Content-Type": "application/json",
							Authorization: `Bearer ${config.token}`,
						},
						body: JSON.stringify(job),
					});
					if (!response.ok) {
						throw new Error(`Queue returned ${response.status}`);
					}
				},
				catch: (error) =>
					new JobError({
						message: error instanceof Error ? error.message : "Failed to enqueue job",
					}),
			}),

		registerHandler: (_type, _handler) =>
			Effect.sync(() => {
				// Handlers are registered on the worker side, not the producer side.
				// This is a no-op for the queue producer.
				console.log("[jobs:cloudflare] Handler registration is handled by the worker process");
			}),
	});
