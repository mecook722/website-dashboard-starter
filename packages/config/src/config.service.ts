import { Context, Effect, Layer } from "effect";
import { type Env, isIntegrationEnabled, parseEnv } from "./env";

export class AppConfig extends Context.Tag("AppConfig")<
	AppConfig,
	{
		readonly env: Env;
		readonly isEnabled: (key: Parameters<typeof isIntegrationEnabled>[0]) => boolean;
		readonly isDev: () => boolean;
		readonly isProd: () => boolean;
	}
>() {}

export const AppConfigLive = Layer.sync(AppConfig, () => {
	const env = parseEnv();
	return {
		env,
		isEnabled: (key) => isIntegrationEnabled(key, env),
		isDev: () => env.NODE_ENV === "development",
		isProd: () => env.NODE_ENV === "production",
	};
});

export const AppConfigTest = (overrides: Partial<Env> = {}) =>
	Layer.succeed(AppConfig, {
		env: {
			DATABASE_URL: "postgresql://test:test@localhost:5432/test",
			BETTER_AUTH_SECRET: "test-secret-that-is-at-least-32-characters-long",
			BETTER_AUTH_URL: "http://localhost:3000",
			NODE_ENV: "test" as const,
			...overrides,
		},
		isEnabled: (key) =>
			isIntegrationEnabled(key, {
				DATABASE_URL: "postgresql://test:test@localhost:5432/test",
				BETTER_AUTH_SECRET: "test-secret-that-is-at-least-32-characters-long",
				BETTER_AUTH_URL: "http://localhost:3000",
				NODE_ENV: "test" as const,
				...overrides,
			}),
		isDev: () => false,
		isProd: () => false,
	});
