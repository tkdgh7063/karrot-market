"use server";

import {
  COMMENT_LIMIT_COUNT,
  COMMENT_LIMIT_TIME,
  COMMENT_MAX_LENGTH,
  ERROR_MESSAGES,
} from "@/lib/constants";
import db from "@/lib/db";
import { withKeyLock } from "@/lib/keyed-lock";
import { getLoggedInUserId } from "@/lib/session";
import { revalidateTag } from "next/cache";

// Both actions set a state instead of toggling it, so sending the same
// request twice is harmless (no duplicate-key error on a second like, no
// "record not found" on a second unlike). Errors are no longer swallowed,
// so the like button can roll back when the server really fails.
export async function likePost(postId: number) {
  const userId = await getLoggedInUserId();
  await db.like.upsert({
    where: { id: { userId, postId } },
    create: { userId, postId },
    update: {},
  });
  revalidateTag(`like-status-${postId}`);
}

export async function dislikePost(postId: number) {
  const userId = await getLoggedInUserId();
  await db.like.deleteMany({
    where: { userId, postId },
  });
  revalidateTag(`like-status-${postId}`);
}

export async function addComment(postId: number, payload: string) {
  if (payload.length > COMMENT_MAX_LENGTH) {
    throw new Error(ERROR_MESSAGES.COMMENT_TOO_LONG);
  } else if (payload.length < 1) {
    throw new Error(ERROR_MESSAGES.COMMENT_REQUIRED);
  }

  // who is commenting comes from the session, never from the client
  const userId = await getLoggedInUserId();

  // count + create must not interleave between two requests of the same
  // user, or concurrent requests all pass the count check (measured:
  // 10 concurrent requests stored 4-10 comments with a limit of 3).
  const comment = await withKeyLock(`comment:${userId}`, async () => {
    const recentCount = await db.comment.count({
      where: {
        userId,
        created_at: {
          gt: new Date(Date.now() - COMMENT_LIMIT_TIME),
        },
      },
    });
    if (recentCount >= COMMENT_LIMIT_COUNT)
      throw new Error(ERROR_MESSAGES.COMMENT_LIMIT_REACHED);

    return db.comment.create({
      data: {
        postId,
        userId,
        payload,
      },
      select: {
        id: true,
        created_at: true,
        payload: true,
        user: {
          select: {
            avatar: true,
            username: true,
          },
        },
      },
    });
  });

  revalidateTag(`post-comments-${postId}`);

  return comment;
}

export async function deleteComment(postId: number, commentId: number) {
  // only the author can delete their comment
  const userId = await getLoggedInUserId();
  const { count } = await db.comment.deleteMany({
    where: {
      id: commentId,
      userId,
    },
  });

  if (count === 0) throw new Error(ERROR_MESSAGES.COMMENT_NOT_FOUND);

  revalidateTag(`post-comments-${postId}`);
}
