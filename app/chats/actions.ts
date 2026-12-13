"use server";

import db from "@/lib/db";
import { getLoggedInUserId } from "@/lib/session";

export async function saveMessage(payload: string, chatRoomId: string) {
  const userId = await getLoggedInUserId();

  // only a member of the room can post in it
  const room = await db.chatRoom.findFirst({
    where: { id: chatRoomId, users: { some: { id: userId } } },
    select: { id: true },
  });
  if (!room) throw new Error("Chat room not found");

  await db.message.create({
    data: {
      chatRoomId,
      payload,
      userId,
    },
    select: {
      id: true,
    },
  });
}
