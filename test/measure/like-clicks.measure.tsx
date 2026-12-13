// @vitest-environment jsdom
/**
 * 4-4 like button: 10 rapid clicks -> how many server action calls?
 * - Before: like-button.tsx at 0dd1515 (no debounce)
 * - After : current like-button.tsx (500ms debounce)
 * The actions run for real against SQLite (session mocked); a wrapper
 * only counts calls. Clicks are 100ms apart (real timers, jsdom).
 * Also checks whether the final DB row matches what the button shows.
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterAll, afterEach, describe, it, vi } from "vitest";

const session = vi.hoisted(() => ({ userId: 0 }));
const calls = vi.hoisted(() => ({ like: 0, dislike: 0 }));
vi.mock("@/lib/session", () => ({
  getLoggedInUserId: async () => session.userId,
  getSession: async () => ({ id: session.userId }),
}));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));
vi.mock("@/app/(posts)/posts/[id]/actions", async (importOriginal) => {
  const real = await importOriginal<
    typeof import("@/app/(posts)/posts/[id]/actions")
  >();
  return {
    ...real,
    likePost: async (id: number) => {
      calls.like++;
      return real.likePost(id);
    },
    dislikePost: async (id: number) => {
      calls.dislike++;
      return real.dislikePost(id);
    },
  };
});

import AfterButton from "@/components/like-button";
import db from "@/lib/db";
import { createUser, resetDb } from "../helpers/db";
import BeforeButton from "./fixtures/like-button.before";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function run(label: string, Button: typeof AfterButton, clicks: number) {
  await resetDb();
  const author = await createUser("author");
  const liker = await createUser("liker");
  const post = await db.post.create({
    data: { title: "t", description: "d", userId: author.id },
  });
  session.userId = liker.id;
  calls.like = 0;
  calls.dislike = 0;

  render(<Button isLiked={false} likeCount={0} postId={post.id} />);
  const button = screen.getByRole("button");
  for (let i = 0; i < clicks; i++) {
    await act(async () => {
      fireEvent.click(button);
    });
    await act(() => sleep(100));
  }
  await act(() => sleep(1500)); // let debounce + requests finish

  const shownLiked = button.textContent?.startsWith("Liked") ?? false;
  const dbLiked =
    (await db.like.count({ where: { postId: post.id, userId: liker.id } })) > 0;
  console.log(
    `[like] ${label} clicks=${clicks}: requests=${calls.like + calls.dislike} (like ${calls.like}, dislike ${calls.dislike}) shown=${shownLiked ? "Liked" : "Like"} db=${dbLiked ? "liked" : "not liked"}`,
  );
  cleanup();
}

describe("like rapid clicks", () => {
  afterEach(() => cleanup());
  afterAll(() => db.$disconnect());

  it("10 and 9 clicks, 100ms apart", async () => {
    for (const clicks of [10, 9]) {
      await run("Before (0dd1515)", BeforeButton, clicks);
      await run("After  (current)", AfterButton, clicks);
    }
  });
});
