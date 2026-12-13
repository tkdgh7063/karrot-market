import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  getUnreadMessageCount,
  getUnreadMessageCounts,
} from "@/components/chatroom-list";
import db from "@/lib/db";
import { seedChatRooms } from "./helpers/chat-seed";
import { resetDb } from "./helpers/db";

describe("unread message counts", () => {
  beforeEach(() => resetDb());
  afterAll(() => db.$disconnect());

  it("counts only the other user's messages after last_read_time, per room", async () => {
    const { me, expected } = await seedChatRooms(6, 9);
    const counts = await getUnreadMessageCounts([...expected.keys()], me.id);
    for (const [roomId, n] of expected) {
      expect(counts.get(roomId) ?? 0).toBe(n);
    }
  });

  it("single-room helper gives the same numbers", async () => {
    const { me, expected } = await seedChatRooms(4, 8);
    for (const [roomId, n] of expected) {
      expect(await getUnreadMessageCount(roomId, me.id)).toBe(n);
    }
  });

  it("a room with no unread messages is 0, and no rooms means no query", async () => {
    const { me, expected } = await seedChatRooms(1, 4);
    const [roomId] = expected.keys();
    await db.chatRoomReadStatus.upsert({
      where: { id: { userId: me.id, chatRoomId: roomId } },
      update: { last_read_time: new Date(Date.UTC(2030, 0, 1)) },
      create: {
        userId: me.id,
        chatRoomId: roomId,
        last_read_time: new Date(Date.UTC(2030, 0, 1)),
      },
    });
    expect(await getUnreadMessageCount(roomId, me.id)).toBe(0);
    expect((await getUnreadMessageCounts([], me.id)).size).toBe(0);
  });
});
