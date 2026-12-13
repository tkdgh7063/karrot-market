"use server";

import {
  COMMENT_LIMIT_COUNT,
  COMMENT_LIMIT_TIME,
  COMMENT_MAX_LENGTH,
  ERROR_MESSAGES,
} from "@/lib/constants";
import db from "@/lib/db";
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

export async function addComment(
  postId: number,
  username: string,
  payload: string,
) {
  if (payload.length > COMMENT_MAX_LENGTH) {
    throw new Error(ERROR_MESSAGES.COMMENT_TOO_LONG);
  } else if (payload.length < 1) {
    throw new Error(ERROR_MESSAGES.COMMENT_REQUIRED);
  }

  const recentCount = await db.comment.count({
    where: {
      user: {
        username,
      },
      created_at: {
        gt: new Date(Date.now() - COMMENT_LIMIT_TIME),
      },
    },
  });
  if (recentCount >= COMMENT_LIMIT_COUNT)
    throw new Error(ERROR_MESSAGES.COMMENT_LIMIT_REACHED);

  const userId = await getLoggedInUserId();
  const comment = await db.comment.create({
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

  if (comment) revalidateTag(`post-comments-${postId}`);

  return comment;
}

export async function deleteComment(postId: number, commentId: number) {
  // await new Promise((resolve) => setTimeout(resolve, 5000));
  const comment = await db.comment.delete({
    where: {
      id: commentId,
    },
  });

  if (comment) revalidateTag(`post-comments-${postId}`);

  return comment;
}
