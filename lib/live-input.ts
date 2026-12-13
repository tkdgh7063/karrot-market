import db from "@/lib/db";
import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";

/**
 * Local stand-in for Cloudflare Stream's "create live input" API: makes a
 * unique uid and stream key without calling Cloudflare.
 * (Moved out of the route file: a route may only export HTTP handlers and
 * route config, so `next build` rejected the extra export.)
 */
export async function createLiveInput(title: string) {
  let uid: string = "";
  let streamKey: string = "";
  let exists = true;

  while (exists) {
    uid = uuidv4().replace(/-/g, "");
    streamKey = randomBytes(32).toString("hex");

    const conflict = await db.liveStream.findFirst({
      where: {
        OR: [{ streamId: uid }, { streamKey: streamKey }],
      },
      select: { id: true },
    });

    exists = !!conflict;
  }

  return NextResponse.json({
    result: {
      uid,
      rtmps: { streamKey },
      meta: { name: title },
    },
  });
}
