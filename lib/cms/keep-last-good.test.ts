import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { cmsFallback, isProductionBuild, readCMS, withCMS } from "./safe";

const BUILD = "phase-production-build";

async function withEnv<T>(
  vars: Record<string, string | undefined>,
  fn: () => Promise<T>,
): Promise<T> {
  const previous: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(vars)) {
    previous[key] = process.env[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    return await fn();
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

const configured = { DATABASE_URL: "postgres://x", PAYLOAD_SECRET: "s" };

test("readCMS throws when the CMS read fails", async () => {
  await withEnv({ ...configured, NEXT_PHASE: undefined }, async () => {
    await assert.rejects(
      readCMS(async () => {
        throw new Error("db down");
      }),
      /db down/,
    );
  });
});

test("readCMS throws when the CMS is not configured", async () => {
  await withEnv({ DATABASE_URL: undefined, PAYLOAD_SECRET: undefined }, async () => {
    await assert.rejects(readCMS(async () => "doc"), /not configured/);
  });
});

test("readCMS times out a hung read instead of returning a fallback", async () => {
  await withEnv({ ...configured, NEXT_PHASE: undefined }, async () => {
    const started = Date.now();
    await assert.rejects(readCMS(() => new Promise<string>(() => {})), /timed out/);
    assert.ok(Date.now() - started < 9000);
  });
});

test("runtime fallback calls connection() before returning the fallback", async () => {
  await withEnv({ NEXT_PHASE: undefined }, async () => {
    // Outside a Next request, connection() rejects. Reaching that rejection proves
    // the fallback path awaits connection() and never returns the fallback without it.
    await assert.rejects(cmsFallback(new Error("db down"), "fallback"));
  });
});

test("withCMS never returns the fallback at runtime without connection()", async () => {
  await withEnv({ ...configured, NEXT_PHASE: undefined }, async () => {
    await assert.rejects(
      withCMS(async () => {
        throw new Error("db down");
      }, "fallback"),
    );
  });
});

test("build phase returns the fallback directly so the build succeeds", async () => {
  await withEnv({ ...configured, NEXT_PHASE: BUILD }, async () => {
    assert.equal(isProductionBuild(), true);
    const value = await withCMS(async () => {
      throw new Error("db down");
    }, "fallback");
    assert.equal(value, "fallback");
  });
});

test("successful reads pass through unchanged", async () => {
  await withEnv({ ...configured, NEXT_PHASE: undefined }, async () => {
    assert.equal(await withCMS(async () => "doc", "fallback"), "doc");
  });
});

test("cached CMS readers throw and never wrap the cache in a fallback", () => {
  const source = readFileSync(new URL("./queries.ts", import.meta.url), "utf8");
  const cachedBodies = source.split("unstable_cache(").slice(1);
  assert.ok(cachedBodies.length >= 2);
  for (const body of cachedBodies) {
    const fn = body.slice(0, body.indexOf(")();"));
    assert.doesNotMatch(fn, /withCMS|cmsFallback|catch/);
  }
  assert.match(source, /listPublishedCmsDocs[\s\S]*readCMS\(/);
});

test("sitemap routes rethrow CMS failures outside the build", () => {
  for (const route of ["page-sitemap.xml", "post-sitemap.xml"]) {
    const source = readFileSync(
      new URL(`../../app/(site)/${route}/route.ts`, import.meta.url),
      "utf8",
    );
    assert.match(source, /if \(!isProductionBuild\(\)\) throw error;/);
  }
});

test("Places reads throw on failure and use a 5s timeout", () => {
  const source = readFileSync(new URL("../google-reviews.ts", import.meta.url), "utf8");
  assert.match(source, /AbortSignal\.timeout\(PLACES_TIMEOUT_MS\)/);
  assert.match(source, /const PLACES_TIMEOUT_MS = 5000;/);
  assert.match(source, /throw new Error\(\s*`Google Places request failed/);
  assert.match(source, /cmsFallback\(error, fallbackPayload\(\)\)/);
});
