/**
 * The `@repo/db` public surface: the `prisma` singleton, the resilience
 * helpers (`tryDbOperation`, `checkDbHealth`, `toDbError`), and the curated
 * Prisma types re-exported from `./types`. Deliberately does NOT re-export
 * `@prisma/client` wholesale — import types from `@repo/db/types` instead so
 * the ORM stays swappable and consumers only see the surface this package
 * chooses to expose.
 */
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma = globalForPrisma.prisma || new PrismaClient();

if (process.env.NODE_ENV !== "production") {
	globalForPrisma.prisma = prisma;
}

export { PrismaClient };
export * from "./resilience";
export type * from "./types";
