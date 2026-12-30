import { connection } from "next/server.js";

const CMS_TIMEOUT_MS = 8000;

export const PRODUCTION_BUILD_PHASE = "phase-production-build";

export function isProductionBuild(): boolean {
  return process.env.NEXT_PHASE === PRODUCTION_BUILD_PHASE;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`CMS timed out after ${ms}ms`));
    }, ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function cmsConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.PAYLOAD_SECRET);
}

/**
 * Strict CMS read. Throws on a missing configuration, a timeout, or any
 * Payload/Postgres error, so a failed read is never stored by unstable_cache.
 */
export async function readCMS<T>(fn: () => Promise<T>): Promise<T> {
  if (!cmsConfigured()) {
    throw new Error("CMS is not configured (DATABASE_URL or PAYLOAD_SECRET missing)");
  }
  return withTimeout(fn(), CMS_TIMEOUT_MS);
}

/**
 * Fallback for a failed CMS read on a page that must still render.
 * During `next build` the designed fallback is returned so the build succeeds.
 * At runtime `connection()` runs first, which makes the render dynamic: the
 * fallback is served once and never stored. During ISR regeneration
 * `connection()` throws, so Next keeps serving the last good cached page.
 */
export async function cmsFallback<T>(error: unknown, fallback: T): Promise<T> {
  const message = error instanceof Error ? error.message : "unknown CMS error";
  if (isProductionBuild()) {
    console.error(`[cms] build-time fallback: ${message}`);
    return fallback;
  }
  await connection();
  console.error(`[cms] serving uncached fallback: ${message}`);
  return fallback;
}

/**
 * Run a CMS read and return the designed-site fallback when Payload or
 * Postgres is unavailable. The fallback render is never cached (see cmsFallback).
 */
export async function withCMS<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await readCMS(fn);
  } catch (error) {
    return cmsFallback(error, fallback);
  }
}
