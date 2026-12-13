/**
 * unstable_cache is replaced by a small fake with the same key rule:
 * key = keyParts + the arguments the cached function is called with.
 * (The real cache needs the Next.js server, so this checks the key design,
 * not Next.js itself.)
 */
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => new Map<string, unknown>());
vi.mock("next/cache", () => ({
  unstable_cache:
    <A extends unknown[], R>(
      fn: (...args: A) => Promise<R>,
      keyParts: string[],
    ) =>
    async (...args: A) => {
      const key = JSON.stringify([...keyParts, ...args]);
      if (!store.has(key)) store.set(key, await fn(...args));
      return store.get(key) as R;
    },
}));

import {
  getCachedLikeStatus,
  getCachedViews,
} from "@/app/(posts)/posts/[id]/queries";
import db from "@/lib/db";
import { createUser, resetDb } from "./helpers/db";

async function setup() {
  await resetDb();
  store.clear();
  const author = await createUser("author");
  const alice = await createUser("alice");
  const bob = await createUser("bob");
  const postA = await db.post.create({
    data: { title: "A", description: "a", userId: author.id, views: 10 },
  });
  const postB = await db.post.create({
    data: { title: "B", description: "b", userId: author.id, views: 99 },
  });
  // alice likes post A only
  await db.like.create({ data: { userId: alice.id, postId: postA.id } });
  return { alice, bob, postA, postB };
}

describe("post detail cache keys", () => {
  beforeEach(() => vi.clearAllMocks());
  afterAll(() => db.$disconnect());

  it("like status is cached per post and per user", async () => {
    const { alice, bob, postA, postB } = await setup();
    expect(await getCachedLikeStatus(postA.id, alice.id)).toEqual({
      isLiked: true,
      likeCount: 1,
    });
    // another user, same post
    expect(await getCachedLikeStatus(postA.id, bob.id)).toEqual({
      isLiked: false,
      likeCount: 1,
    });
    // same user, another post
    expect(await getCachedLikeStatus(postB.id, alice.id)).toEqual({
      isLiked: false,
      likeCount: 0,
    });
  });

  it("views are cached per post", async () => {
    const { postA, postB } = await setup();
    expect(await getCachedViews(postA.id)).toEqual({ views: 10 });
    expect(await getCachedViews(postB.id)).toEqual({ views: 99 });
  });
});
