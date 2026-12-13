"use server";

import db from "@/lib/db";
import { getLoggedInUserId } from "@/lib/session";
import { redirect } from "next/navigation";

export async function leaveChatRoom(formData: FormData) {
  const chatRoomId = formData.get("chatRoomId") as string;
  if (!chatRoomId) {
    return;
  }

  // only a member of the room can delete it
  const userId = await getLoggedInUserId();
  const { count } = await db.chatRoom.deleteMany({
    where: {
      id: chatRoomId,
      users: { some: { id: userId } },
    },
  });
  if (count > 0) {
    return redirect("/chat");
  }
}
