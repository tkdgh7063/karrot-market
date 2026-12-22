import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ userId: 0 as number | undefined }));
vi.mock("@/lib/session", () => ({
  getLoggedInUserId: async () => session.userId,
}));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

import { addComment, deleteComment } from "@/app/(posts)/posts/[id]/actions";
import { POST as unsubscribe } from "@/app/api/chat/unsubscribe/route";
import { leaveChatRoom } from "@/app/chats/[id]/actions";
import { saveMessage } from "@/app/chats/actions";
import {
  COMMENT_LIMIT_COUNT,
  COMMENT_MAX_LENGTH,
  ERROR_MESSAGES,
} from "@/lib/constants";
import db from "@/lib/db";
import { NextRequest } from "next/server";
import { createUser, resetDb } from "./helpers/db";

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

afterAll(() => db.$disconnect());

describe("addComment limit", () => {
  beforeEach(() => vi.clearAllMocks());

  it("stores at most 3 of 10 sequential requests", async () => {
    const { writer, post } = await setup();
    const results = [];
    for (let i = 0; i < 10; i++) {
      results.push(await addComment(post.id, `c${i}`));
    }
    expect(await db.comment.count({ where: { userId: writer.id } })).toBe(
      COMMENT_LIMIT_COUNT,
    );
    expect(
      results.filter(
        (r) => !r.ok && r.error === ERROR_MESSAGES.COMMENT_LIMIT_REACHED,
      ),
    ).toHaveLength(10 - COMMENT_LIMIT_COUNT);
  });

  it("stores at most 3 of 10 concurrent requests", async () => {
    for (let trial = 0; trial < 3; trial++) {
      const { writer, post } = await setup();
      await Promise.allSettled(
        Array.from({ length: 10 }, (_, i) => addComment(post.id, `c${i}`)),
      );
      expect(await db.comment.count({ where: { userId: writer.id } })).toBe(
        COMMENT_LIMIT_COUNT,
      );
    }
  });

  it("counts by the session user, so another user's comments do not matter", async () => {
    const { writer, other, post } = await setup();
    session.userId = other.id;
    for (let i = 0; i < 3; i++) await addComment(post.id, `o${i}`);
    session.userId = writer.id;
    expect((await addComment(post.id, "w")).ok).toBe(true);
  });

  it("returns the reason for an empty or too long comment", async () => {
    const { post } = await setup();
    expect(await addComment(post.id, "")).toEqual({
      ok: false,
      error: ERROR_MESSAGES.COMMENT_REQUIRED,
    });
    expect(
      await addComment(post.id, "a".repeat(COMMENT_MAX_LENGTH + 1)),
    ).toEqual({ ok: false, error: ERROR_MESSAGES.COMMENT_TOO_LONG });
    expect(await db.comment.count()).toBe(0);
  });
});

describe("deleteComment", () => {
  it("does not delete someone else's comment", async () => {
    const { writer, other, post } = await setup();
    const result = await addComment(post.id, "mine");
    if (!result.ok) throw new Error(result.error);
    const c = result.comment;
    session.userId = other.id;
    await expect(deleteComment(post.id, c.id)).rejects.toThrow(
      ERROR_MESSAGES.COMMENT_NOT_FOUND,
    );
    expect(await db.comment.count()).toBe(1);
    session.userId = writer.id;
    await deleteComment(post.id, c.id);
    expect(await db.comment.count()).toBe(0);
  });
});

describe("chat room membership", () => {
  async function room() {
    const s = await setup();
    const outsider = await createUser("outsider");
    const chatRoom = await db.chatRoom.create({
      data: { users: { connect: [{ id: s.writer.id }, { id: s.other.id }] } },
    });
    return { ...s, outsider, chatRoom };
  }

  it("saveMessage: an outsider cannot post in the room", async () => {
    const { outsider, writer, chatRoom } = await room();
    session.userId = outsider.id;
    await expect(saveMessage("hi", chatRoom.id)).rejects.toThrow();
    session.userId = writer.id;
    await saveMessage("hi", chatRoom.id);
    expect(await db.message.count()).toBe(1);
  });

  it("leaveChatRoom: an outsider cannot delete the room", async () => {
    const { outsider, writer, chatRoom } = await room();
    const form = new FormData();
    form.set("chatRoomId", chatRoom.id);
    session.userId = outsider.id;
    await leaveChatRoom(form);
    expect(await db.chatRoom.count()).toBe(1);
    session.userId = writer.id;
    await leaveChatRoom(form);
    expect(await db.chatRoom.count()).toBe(0);
  });

  it("unsubscribe: updates the session user's read time, ignores loggedInUserId in the body", async () => {
    const { writer, other, chatRoom } = await room();
    for (const u of [writer, other]) {
      await db.chatRoomReadStatus.create({
        data: { userId: u.id, chatRoomId: chatRoom.id, last_read_time: null },
      });
    }
    session.userId = writer.id;
    const res = await unsubscribe(
      new NextRequest("http://localhost/api/chat/unsubscribe", {
        method: "POST",
        body: JSON.stringify({
          chatRoomId: chatRoom.id,
          loggedInUserId: other.id, // forged
          last_read_time: "2000-01-01T00:00:00Z", // forged
        }),
      }),
    );
    expect(res.status).toBe(200);
    const statuses = await db.chatRoomReadStatus.findMany();
    const mine = statuses.find((s) => s.userId === writer.id)!;
    const theirs = statuses.find((s) => s.userId === other.id)!;
    expect(theirs.last_read_time).toBeNull();
    expect(mine.last_read_time!.getTime()).toBeGreaterThan(Date.now() - 60_000);
  });

  it("unsubscribe: 401 without a session", async () => {
    const { chatRoom } = await room();
    session.userId = undefined;
    const res = await unsubscribe(
      new NextRequest("http://localhost/api/chat/unsubscribe", {
        method: "POST",
        body: JSON.stringify({ chatRoomId: chatRoom.id }),
      }),
    );
    expect(res.status).toBe(401);
  });
});
