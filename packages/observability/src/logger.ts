import { Effect, HashMap, LogLevel, Logger } from "effect";

/**
 * Structured console logger for Effect.
 *
 * Usage in Effect programs:
 *   yield* Effect.log("message")
 *   yield* Effect.logWarning("warning")
 *   yield* Effect.logError("error")
 *
 * These participate in the Effect runtime — they respect log levels,
 * can be intercepted by custom loggers, and are visible in spans/traces.
 */
export const StructuredLogger = Logger.make(({ logLevel, message, date, annotations }) => {
	const timestamp = date.toISOString();
	const level = logLevel.label;
	const annotationEntries = HashMap.toEntries(annotations);
	const annotationStr =
		annotationEntries.length > 0 ? ` ${JSON.stringify(Object.fromEntries(annotationEntries))}` : "";
	const formatted = `${timestamp} ${level}: ${message}${annotationStr}`;

	if (LogLevel.greaterThanEqual(logLevel, LogLevel.Error)) {
		console.error(formatted);
	} else if (LogLevel.greaterThanEqual(logLevel, LogLevel.Warning)) {
		console.warn(formatted);
	} else {
		console.log(formatted);
	}
});

/**
 * Layer that replaces the default Effect logger with structured console output.
 * Add to your runtime: Layer.provide(StructuredLoggerLive)
 */
export const StructuredLoggerLive = Logger.replace(Logger.defaultLogger, StructuredLogger);

/**
 * Convenience: log with annotations for a specific namespace.
 *
 * Usage:
 *   yield* logInfo("auth", "User logged in", { userId: "123" })
 */
export const logInfo = (namespace: string, message: string, meta?: Record<string, unknown>) =>
	Effect.log(message).pipe(
		Effect.annotateLogs("namespace", namespace),
		meta ? Effect.annotateLogs(meta) : (e: Effect.Effect<void>) => e,
	);

export const logWarn = (namespace: string, message: string, meta?: Record<string, unknown>) =>
	Effect.logWarning(message).pipe(
		Effect.annotateLogs("namespace", namespace),
		meta ? Effect.annotateLogs(meta) : (e: Effect.Effect<void>) => e,
	);

export const logError = (namespace: string, message: string, meta?: Record<string, unknown>) =>
	Effect.logError(message).pipe(
		Effect.annotateLogs("namespace", namespace),
		meta ? Effect.annotateLogs(meta) : (e: Effect.Effect<void>) => e,
	);
