import { afterAll, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ userId: 0 }));
vi.mock("@/lib/session", () => ({
  getLoggedInUserId: async () => session.userId,
}));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

import * as actions from "@/app/(posts)/posts/[id]/actions";
import db from "@/lib/db";
import { createUser, resetDb } from "./helpers/db";

async function setup() {
  await resetDb();
  const author = await createUser("author");
  const liker = await createUser("liker");
  const post = await db.post.create({
    data: { title: "t", description: "d", userId: author.id },
  });
  session.userId = liker.id;
  return { liker, post };
}

afterAll(() => db.$disconnect());

describe("like actions", () => {
  it("liking twice keeps one row and does not throw", async () => {
    const { liker, post } = await setup();
    await actions.likePost(post.id);
    await actions.likePost(post.id);
    expect(await db.like.count({ where: { userId: liker.id } })).toBe(1);
  });

  it("unliking a post that is not liked does not throw", async () => {
    const { post } = await setup();
    await expect(actions.dislikePost(post.id)).resolves.toBeUndefined();
  });

  it("a real failure is thrown, not swallowed", async () => {
    await setup();
    await expect(actions.likePost(999_999)).rejects.toThrow(); // no such post
  });
});
