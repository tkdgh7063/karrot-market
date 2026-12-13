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

export async function likePost(postId: number) {
  // await new Promise((resolve) => setTimeout(resolve, 5000));
  try {
    const userId = await getLoggedInUserId();
    await db.like.create({
      data: {
        userId,
        postId,
      },
    });
    revalidateTag(`like-status-${postId}`);
  } catch (e) {}
}

export async function dislikePost(postId: number) {
  // await new Promise((resolve) => setTimeout(resolve, 5000));
  try {
    const userId = await getLoggedInUserId();
    await db.like.delete({
      where: {
        id: {
          userId,
          postId,
        },
      },
    });
    revalidateTag(`like-status-${postId}`);
  } catch (e) {}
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
