import db from "@/lib/db";

/**
 * `rooms` chat rooms between `me` and one other user each.
 * Each room: `perRoom` messages alternating other/me, 1 minute apart.
 * Even rooms have a read status in the middle of the conversation,
 * odd rooms have none (never opened).
 */
export async function seedChatRooms(rooms: number, perRoom: number) {
  const me = await db.user.create({ data: { username: "me" } });
  const base = Date.UTC(2025, 0, 1);
  const expected = new Map<string, number>();

  for (let r = 0; r < rooms; r++) {
    const other = await db.user.create({ data: { username: `other${r}` } });
    const room = await db.chatRoom.create({
      data: { users: { connect: [{ id: me.id }, { id: other.id }] } },
    });
    await db.message.createMany({
      data: Array.from({ length: perRoom }, (_, i) => ({
        chatRoomId: room.id,
        userId: i % 2 === 0 ? other.id : me.id,
        payload: `m${i}`,
        created_at: new Date(base + i * 60_000),
      })),
    });
    const fromOther = Math.ceil(perRoom / 2);
    if (r % 2 === 0) {
      const half = Math.floor(perRoom / 2);
      await db.chatRoomReadStatus.create({
        data: {
          userId: me.id,
          chatRoomId: room.id,
          // read up to (and including) message index half-1
          last_read_time: new Date(base + (half - 1) * 60_000),
        },
      });
      // other's messages with index >= half
      let n = 0;
      for (let i = half; i < perRoom; i++) if (i % 2 === 0) n++;
      expected.set(room.id, n);
    } else {
      expected.set(room.id, fromOther);
    }
  }
  return { me, expected };
}
