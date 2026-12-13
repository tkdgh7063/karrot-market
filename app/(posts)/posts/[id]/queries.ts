import db from "@/lib/db";
import { unstable_cache as nextCache } from "next/cache";

async function getPost(postId: number) {
  try {
    const post = await db.post.update({
      where: {
        id: postId,
      },
      data: {
        views: {
          increment: 1,
        },
      },
      select: {
        title: true,
        description: true,
        created_at: true,
        updated_at: true,
        edited: true,
        _count: {
          select: {
            comments: true,
          },
        },
        userId: true,
        user: {
          select: {
            username: true,
            avatar: true,
          },
        },
      },
    });

    return post;
  } catch (error) {
    return null;
  }
}

async function getLikeStatus(postId: number, userId: number) {
  const isLiked = await db.like.findUnique({
    where: {
      id: {
        userId,
        postId,
      },
    },
  });

  const likeCount = await db.like.count({
    where: {
      postId,
    },
  });

  return { isLiked: Boolean(isLiked), likeCount };
}

async function getViews(postId: number) {
  const views = await db.post.findUnique({
    where: {
      id: postId,
    },
    select: {
      views: true,
    },
  });
  return views;
}

async function getComments(postId: number) {
  const comments = await db.comment.findMany({
    where: {
      postId,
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
    orderBy: {
      created_at: "desc",
    },
  });
  return comments;
}

export async function getUser(userId: number) {
  const user = await db.user.findUnique({
    where: {
      id: userId,
    },
    select: {
      username: true,
      avatar: true,
    },
  });

  return user;
}

export const getCachedPost = (postId: number) => {
  return nextCache(
    async () => getPost(postId),
    ["karrot", "post", "detail", postId.toString()],
    {
      revalidate: 60,
      tags: [`post-${postId}`, `post-detail-${postId}`],
    },
  )();
};

export const getCachedLikeStatus = (postId: number, userId: number) => {
  return nextCache(
    async () => getLikeStatus(postId, userId),
    // unstable_cache only puts the call's arguments into the key, and this
    // closure is called with none, so postId and userId must be listed here
    // (same bug as the comments/detail keys fixed in 4d834a1, 9faeb0c)
    ["karrot", "post", "like-status", postId.toString(), userId.toString()],
    {
      tags: [`post-${postId}`, `like-status-${postId}`],
    },
  )();
};

export const getCachedViews = (postId: number) => {
  return nextCache(
    async () => getViews(postId),
    ["karrot", "post", "views", postId.toString()],
    {
      revalidate: 5,
      tags: [`post-${postId}`],
    },
  )();
};

export function getCachedComments(postId: number) {
  return nextCache(
    async () => getComments(postId),
    ["karrot", "post", "comments", postId.toString()],
    {
      tags: [`post-${postId}`, `post-comments-${postId}`],
    },
  )();
}
