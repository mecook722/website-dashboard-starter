import { isValidProvider, writeActiveProvider } from "../adapters/resolve";
import { generateCmd } from "./generate";

export async function switchCmd(argv: string[]): Promise<number> {
	const target = argv[0];
	if (!target) {
		console.error("usage: secrets switch <env|doppler>");
		return 1;
	}
	if (!isValidProvider(target)) {
		console.error(`Unknown provider: ${target}. Valid: env, doppler`);
		return 1;
	}
	writeActiveProvider(target);
	console.log(`✓ active provider set to ${target}`);
	console.log(`→ regenerating .env.template for ${target}…`);
	return generateCmd([]);
}
