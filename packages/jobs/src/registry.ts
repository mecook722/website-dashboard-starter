import * as v from "valibot";

/**
 * Canonical map of job type -> payload schema. The producer and the worker both
 * reference it so enqueue and execute agree on payload shape, and the worker
 * validates each job's data against it at the boundary before dispatching.
 */
export const jobSchemas = {
	"send-welcome-email": v.object({ email: v.string() }),
	// Acknowledgment email for a submitted feedback (canonical example feature).
	// No PII beyond the recipient address needed to deliver the ack.
	"send-feedback-ack": v.object({ email: v.string() }),
} as const;

export type JobType = keyof typeof jobSchemas;
export type JobData<T extends JobType> = v.InferOutput<(typeof jobSchemas)[T]>;

export function isJobType(type: string): type is JobType {
	return Object.hasOwn(jobSchemas, type);
}

/**
 * Validate a job's data against its registered schema. Throws on an unknown job
 * type or a payload that does not match — the worker lets that surface as a
 * failed job so BullMQ records the failure and applies its retry/backoff policy.
 */
export function parseJobData(type: string, data: unknown): Record<string, unknown> {
	if (!isJobType(type)) {
		throw new Error(`Unknown job type "${type}"`);
	}
	return v.parse(jobSchemas[type], data);
}
