import { describe, expect, it } from "vitest";
import { withKeyLock } from "@/lib/keyed-lock";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("withKeyLock", () => {
  it("runs tasks with the same key one at a time, in order", async () => {
    const log: string[] = [];
    const task = (name: string, ms: number) => async () => {
      log.push(`start ${name}`);
      await sleep(ms);
      log.push(`end ${name}`);
    };
    await Promise.all([
      withKeyLock("a", task("1", 20)),
      withKeyLock("a", task("2", 5)),
      withKeyLock("a", task("3", 1)),
    ]);
    expect(log).toEqual([
      "start 1",
      "end 1",
      "start 2",
      "end 2",
      "start 3",
      "end 3",
    ]);
  });

  it("does not block other keys", async () => {
    const log: string[] = [];
    await Promise.all([
      withKeyLock("a", async () => {
        await sleep(20);
        log.push("a");
      }),
      withKeyLock("b", async () => {
        log.push("b");
      }),
    ]);
    expect(log).toEqual(["b", "a"]);
  });

  it("a failing task rejects its caller but does not stop the next one", async () => {
    const first = withKeyLock("c", async () => {
      throw new Error("boom");
    });
    const second = withKeyLock("c", async () => "ok");
    await expect(first).rejects.toThrow("boom");
    await expect(second).resolves.toBe("ok");
  });
});
