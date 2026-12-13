import { afterAll, describe, expect, it } from "vitest";
import db from "@/lib/db";
import { createLiveInput } from "@/lib/live-input";
import { resetDb } from "./helpers/db";

describe("createLiveInput (local Cloudflare Stream stand-in)", () => {
  afterAll(() => db.$disconnect());

  it("returns a uid, a stream key and the title in Cloudflare's shape", async () => {
    await resetDb();
    const body = await (await createLiveInput("my stream")).json();
    expect(body.result.uid).toMatch(/^[0-9a-f]{32}$/);
    expect(body.result.rtmps.streamKey).toMatch(/^[0-9a-f]{64}$/);
    expect(body.result.meta.name).toBe("my stream");
  });

  it("gives different keys on every call", async () => {
    const a = await (await createLiveInput("a")).json();
    const b = await (await createLiveInput("b")).json();
    expect(a.result.uid).not.toBe(b.result.uid);
    expect(a.result.rtmps.streamKey).not.toBe(b.result.rtmps.streamKey);
  });
});
