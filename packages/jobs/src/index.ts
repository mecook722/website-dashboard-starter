import { AppConfig, type Env, isActiveValue } from "@repo/config";
import { Effect, Layer } from "effect";
import { BullMQRedisJobsLive } from "./bullmq";
import { CloudflareQueueJobsLive } from "./cloudflare-queue";
import { InlineJobsLive } from "./inline";
import type { Jobs } from "./service";

export { Jobs, JobError, type JobPayload, type JobHandler } from "./service";
export { InlineJobsLive } from "./inline";
export { CloudflareQueueJobsLive } from "./cloudflare-queue";
export { BullMQRedisJobsLive, startJobWorker, type JobWorkerHandle } from "./bullmq";
export { jobSchemas, isJobType, parseJobData, type JobType, type JobData } from "./registry";

/**
 * Precedence: a Redis URL selects the BullMQ producer; then Cloudflare Queue
 * credentials; otherwise inline (synchronous) execution. All gated through
 * `isActiveValue` so placeholders never activate a real queue.
 */
export function resolveJobsLayer(env: Env): Layer.Layer<Jobs> {
	const redisUrl = env.REDIS_URL;
	if (isActiveValue(redisUrl)) {
		return BullMQRedisJobsLive(redisUrl);
	}
	const url = env.CLOUDFLARE_QUEUE_URL;
	const token = env.CLOUDFLARE_QUEUE_TOKEN;
	if (isActiveValue(url) && isActiveValue(token)) {
		return CloudflareQueueJobsLive({ url, token });
	}
	return InlineJobsLive;
}

export const JobsLive: Layer.Layer<Jobs, never, AppConfig> = Layer.unwrapEffect(
	Effect.gen(function* () {
		const config = yield* AppConfig;
		return resolveJobsLayer(config.env);
	}),
);
