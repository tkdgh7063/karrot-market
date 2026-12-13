import { afterAll, beforeEach, expect, it, vi } from "vitest";

const me = vi.hoisted(() => ({ id: 0 }));
vi.mock("@/lib/session", () => ({ getLoggedInUserId: async () => me.id }));

import ChatPage from "@/app/(tabs)/chat/page";
import db from "@/lib/db";
import { seedChatRooms } from "./helpers/chat-seed";
import { resetDb } from "./helpers/db";

type Rooms = {
  id: string;
  users: { username: string }[];
  messages: { payload: string }[];
}[];
const roomsOf = async () =>
  ((await ChatPage()) as unknown as { props: { chatRooms: Rooms | null } })
    .props.chatRooms;

beforeEach(() => resetDb());
afterAll(() => db.$disconnect());

it("each room shows its own latest message and the other user", async () => {
  const seeded = await seedChatRooms(5, 7);
  me.id = seeded.me.id;
  const rooms = (await roomsOf())!;
  expect(rooms).toHaveLength(5);
  for (const room of rooms) {
    expect(room.messages).toEqual([
      expect.objectContaining({ payload: "m6" }),
    ]);
    expect(room.users).toHaveLength(1);
    expect(room.users[0].username).not.toBe("me");
  }
});

it("a room without messages has an empty list, no rooms gives null", async () => {
  const user = await db.user.create({ data: { username: "me" } });
  const other = await db.user.create({ data: { username: "x" } });
  me.id = user.id;
  expect(await roomsOf()).toBeNull();
  await db.chatRoom.create({
    data: { users: { connect: [{ id: user.id }, { id: other.id }] } },
  });
  const rooms = (await roomsOf())!;
  expect(rooms[0].messages).toEqual([]);
});
