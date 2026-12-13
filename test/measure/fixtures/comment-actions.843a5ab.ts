/* eslint-disable */
// Snapshot of app/(posts)/posts/[id]/actions.ts at 843a5ab: server-side
// limit (DB count of the last 5 minutes), counted by the client-sent username.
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
