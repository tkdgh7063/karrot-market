import ChatRoomList from "@/components/chatroom-list";
import db from "@/lib/db";
import { getLoggedInUserId } from "@/lib/session";
import { PromiseReturnType } from "@prisma/client";

async function getChatRooms(userId: number) {
  const rooms = await db.chatRoom.findMany({
    where: {
      users: {
        some: { id: userId },
      },
    },
    select: {
      id: true,
      users: {
        where: {
          NOT: {
            id: userId,
          },
        },
        select: {
          username: true,
          avatar: true,
        },
      },
    },
  });

  if (rooms.length === 0) {
    return null;
  }

  // last message of every room in 2 queries. A nested
  // `messages: { take: 1 }` looked cheap, but on SQLite Prisma runs it as
  // one query without a per-room limit and loads every message of every
  // room, then keeps the first one in memory.
  const lastIds = await db.message.groupBy({
    by: ["chatRoomId"],
    where: { chatRoomId: { in: rooms.map((room) => room.id) } },
    _max: { id: true },
  });
  const lastMessages = await db.message.findMany({
    where: {
      id: { in: lastIds.map((row) => row._max.id!).filter(Boolean) },
    },
    select: {
      chatRoomId: true,
      created_at: true,
      payload: true,
    },
  });
  const lastByRoom = new Map(lastMessages.map((m) => [m.chatRoomId, m]));

  return rooms.map((room) => {
    const last = lastByRoom.get(room.id);
    return {
      ...room,
      messages: last
        ? [{ created_at: last.created_at, payload: last.payload }]
        : [],
    };
  });
}

export type ChatRoom = PromiseReturnType<typeof getChatRooms>;

export default async function Chat() {
  const loggedInUserId = await getLoggedInUserId();
  const chatRooms = await getChatRooms(loggedInUserId);

  return <ChatRoomList chatRooms={chatRooms} />;
}
