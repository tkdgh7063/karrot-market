import db from "@/lib/db";
import { getLoggedInUserId } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    // the user comes from the session cookie, not from the request body,
    // and the read time is the server's clock, not the client's
    const loggedInUserId = await getLoggedInUserId();
    if (!loggedInUserId) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized" },
        { status: 401 },
      );
    }
    const { chatRoomId } = await req.json();
    const last_read_time = new Date();

    const status = await db.chatRoomReadStatus.findUnique({
      where: {
        id: {
          chatRoomId,
          userId: loggedInUserId,
        },
      },
      select: {
        chatRoomId: true,
      },
    });

    if (!status) {
      // user is not in the chat room
      return NextResponse.json({ ok: true, skipped: true });
    }

    const result = await db.chatRoomReadStatus.upsert({
      where: {
        id: {
          userId: loggedInUserId,
          chatRoomId,
        },
      },
      update: {
        last_read_time,
      },
      create: {
        userId: loggedInUserId,
        chatRoomId,
        last_read_time,
      },
    });

    if (!result) {
      return NextResponse.json(
        { ok: false, error: "Failed to update last read time" },
        { status: 500 },
      );
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.log(e);
    return NextResponse.json(
      { ok: false, error: "Failed to update last read time" },
      { status: 500 },
    );
  }
}
