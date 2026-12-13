/**
 * 4-4 / 4-5 comment limit measurement (real SQLite, session mocked).
 *
 * A. 20 requests over ~1 minute (one every 3s) by one user
 *    - Before: actions at 1b1514b (client throttle only; a refresh or a
 *      direct call skips it, so the server stores everything)
 *    - After : actions at 843a5ab (DB count of last 5 minutes, max 3)
 * B. 10 requests fired at the same time (Promise.all), 5 trials
 * C. 843a5ab code, but the client sends someone else's `username`
 * The 843a5ab code is a snapshot, so this script keeps working after
 * the fix/server-action-authz PR changes addComment.
 */
import { afterAll, beforeEach, describe, it, vi } from "vitest";

const session = vi.hoisted(() => ({ userId: 0 }));
vi.mock("@/lib/session", () => ({
  getLoggedInUserId: async () => session.userId,
  getSession: async () => ({ id: session.userId }),
}));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

import db from "@/lib/db";
import { createUser, resetDb } from "../helpers/db";
import * as after from "./fixtures/comment-actions.843a5ab";
import * as before from "./fixtures/comment-actions.before";

const INTERVAL_MS = Number(process.env.MEASURE_INTERVAL_MS ?? 3000);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function setup() {
  await resetDb();
  const writer = await createUser("writer");
  const other = await createUser("other");
  const post = await db.post.create({
    data: { title: "t", description: "d", userId: writer.id },
  });
  session.userId = writer.id;
  return { writer, other, post };
}

const stored = (postId: number, userId: number) =>
  db.comment.count({ where: { postId, userId } });

describe("comment limit", () => {
  beforeEach(() => vi.clearAllMocks());
  afterAll(() => db.$disconnect());

  it("A. 20 sequential requests in ~1 minute", async () => {
    for (const [label, call] of [
      ["Before (1b1514b)", (p: number, u: string, i: number) =>
        before.addComment(p, `c${i}`)],
      ["After  (843a5ab)", (p: number, u: string, i: number) =>
        after.addComment(p, u, `c${i}`)],
    ] as const) {
      const { writer, post } = await setup();
      let rejected = 0;
      const t0 = Date.now();
      for (let i = 0; i < 20; i++) {
        await call(post.id, writer.username, i).catch(() => rejected++);
        if (i < 19) await sleep(INTERVAL_MS);
      }
      console.log(
        `[A] ${label}: requests=20 stored=${await stored(post.id, writer.id)} rejected=${rejected} elapsed=${((Date.now() - t0) / 1000).toFixed(1)}s`,
      );
    }
  });

  it("B. 10 concurrent requests (5 trials, 843a5ab)", async () => {
    const results: number[] = [];
    for (let t = 0; t < 5; t++) {
      const { writer, post } = await setup();
      await Promise.allSettled(
        Array.from({ length: 10 }, (_, i) =>
          after.addComment(post.id, writer.username, `c${i}`),
        ),
      );
      results.push(await stored(post.id, writer.id));
    }
    console.log(`[B] concurrent 10 -> stored per trial: ${results.join(", ")} (limit 3)`);
  });

  it("C. client sends another user's username (843a5ab)", async () => {
    const { writer, other, post } = await setup();
    let rejected = 0;
    for (let i = 0; i < 20; i++) {
      await after
        .addComment(post.id, other.username, `c${i}`)
        .catch(() => rejected++);
    }
    console.log(
      `[C] spoofed username: requests=20 stored(as writer)=${await stored(post.id, writer.id)} rejected=${rejected}`,
    );
  });
});
