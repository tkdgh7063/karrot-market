import { ChatRoom } from "@/app/(tabs)/chat/page";
import db from "@/lib/db";
import { getLoggedInUserId } from "@/lib/session";
import { formatMessageDate } from "@/lib/utils";
import { UserIcon } from "@heroicons/react/24/solid";
import Image from "next/image";
import Link from "next/link";

export async function getUnreadMessageCount(
  chatRoomId: string,
  userId: number,
) {
  const counts = await getUnreadMessageCounts([chatRoomId], userId);
  return counts.get(chatRoomId) ?? 0;
}

/**
 * Unread message counts for many chat rooms in 2 queries
 * (read status of every room + one COUNT ... GROUP BY), instead of
 * 2 queries per room that loaded every message just to read `.length`.
 */
export async function getUnreadMessageCounts(
  chatRoomIds: string[],
  userId: number,
) {
  const counts = new Map<string, number>();
  if (chatRoomIds.length === 0) return counts;

  const readStatuses = await db.chatRoomReadStatus.findMany({
    where: { userId, chatRoomId: { in: chatRoomIds } },
    select: { chatRoomId: true, last_read_time: true },
  });
  const lastReadByRoom = new Map(
    readStatuses.map((s) => [s.chatRoomId, s.last_read_time]),
  );

  const grouped = await db.message.groupBy({
    by: ["chatRoomId"],
    where: {
      NOT: { userId },
      // each room has its own "last read" time, so one OR branch per room
      OR: chatRoomIds.map((chatRoomId) => {
        const lastRead = lastReadByRoom.get(chatRoomId);
        return lastRead
          ? { chatRoomId, created_at: { gt: lastRead } }
          : { chatRoomId };
      }),
    },
    _count: { _all: true },
  });

  for (const row of grouped) counts.set(row.chatRoomId, row._count._all);
  return counts;
}

export default async function ChatRoomList({
  chatRooms,
}: {
  chatRooms: ChatRoom;
}) {
  const loggedInUserId = await getLoggedInUserId();

  if (!chatRooms) {
    return (
      <div className="flex h-[100vh] flex-col items-center justify-center gap-2 *:text-xl">
        <span>It&apos;s quiet here 😅</span>
        <span>Why not start a conversation?</span>
      </div>
    );
  }

  const unreadCounts = await getUnreadMessageCounts(
    chatRooms.map((chatRoom) => chatRoom.id),
    loggedInUserId,
  );
  const chatRoomsWithUnread = chatRooms.map((chatRoom) => ({
    ...chatRoom,
    unreadCount: unreadCounts.get(chatRoom.id) ?? 0,
  }));

  return (
    <div className="flex flex-col gap-3 px-5 pt-8">
      <div className="text-center text-xl font-semibold">Chat Rooms</div>
      <div className="flex flex-col gap-2">
        {chatRoomsWithUnread.map((chatRoom) => {
          const otherUser = chatRoom.users[0];
          const lastMessage = chatRoom.messages[0];
          return (
            <Link
              href={`/chats/${chatRoom.id}`}
              key={chatRoom.id}
              className="rounded-md bg-white px-5 py-2.5 transition-colors hover:bg-orange-400"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {otherUser.avatar !== null ? (
                    <Image
                      src={otherUser.avatar}
                      width={40}
                      height={40}
                      alt={otherUser.username}
                      className="size-10 overflow-hidden rounded-full bg-neutral-500 text-white"
                    />
                  ) : (
                    <UserIcon className="size-10 overflow-hidden rounded-full bg-neutral-500 text-white" />
                  )}
                  <div className="flex flex-col">
                    <div className="text-lg text-black">
                      {otherUser.username}
                    </div>
                    <div className="text-md text-gray-600">
                      {lastMessage === undefined
                        ? "Be the first to chat!"
                        : lastMessage.payload}
                    </div>
                  </div>
                </div>
                <div className="flex h-[52px] flex-col-reverse items-end justify-between gap-2 p-0.5">
                  <span className="text-xs text-gray-600">
                    {lastMessage === undefined
                      ? null
                      : formatMessageDate(lastMessage.created_at)}
                  </span>
                  {chatRoom.unreadCount > 0 && (
                    <div className="flex size-6 items-center justify-center rounded-full bg-red-500">
                      <span className="text-xs text-white">
                        {chatRoom.unreadCount}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
