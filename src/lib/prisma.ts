import { parseEnv } from "@neon/env";
import { PrismaClient } from "@prisma/client";
import neonConfig from "../../neon";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function resolveNeonDatabaseUrl(): string | null {
  try {
    const { postgres } = parseEnv(neonConfig, ["DATABASE_URL"]);
    return postgres.databaseUrl;
  } catch {
    const fallback = process.env.DATABASE_URL?.trim();
    return fallback && fallback.length > 0 ? fallback : null;
  }
}

export function hasDatabaseUrl(): boolean {
  return resolveNeonDatabaseUrl() !== null;
}

export function getPrismaClient(): PrismaClient | null {
  const databaseUrl = resolveNeonDatabaseUrl();
  if (!databaseUrl) {
    return null;
  }

  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new PrismaClient({
      datasourceUrl: databaseUrl,
      log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    });
  }

  return globalForPrisma.prisma;
}
