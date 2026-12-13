import CommentSection from "@/components/comment-section";
import FormattedDate from "@/components/formatted-date";
import LikeButton from "@/components/like-button";
import db from "@/lib/db";
import { getLoggedInUserId } from "@/lib/session";
import { EyeIcon, UserIcon } from "@heroicons/react/24/solid";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getCachedComments,
  getCachedLikeStatus,
  getCachedPost,
  getCachedViews,
  getUser,
} from "./queries";

export default async function PostDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const id = Number((await params).id);
  if (isNaN(id)) return notFound();

  const post = await getCachedPost(id);
  if (!post) return notFound();

  const loggedInUserId = await getLoggedInUserId();
  const isOwner = loggedInUserId === post.userId;

  const loggedInUser = (await getUser(loggedInUserId))!;

  const { isLiked, likeCount } = await getCachedLikeStatus(id, loggedInUserId);

  const views = (await getCachedViews(id))!.views;

  const comments = await getCachedComments(id);

  return (
    <div className="p-5 text-white">
      <div className="mb-2 flex items-center gap-2">
        {post.user.avatar !== null ? (
          <Image
            src={post.user.avatar}
            width={28}
            height={28}
            alt={post.user.username}
            className="size-7 overflow-hidden rounded-full"
          />
        ) : (
          <UserIcon className="size-7" />
        )}
        <div>
          <Link href={`/profile/${post.userId}`}>
            <span className="text-md font-semibold text-white">
              {post.user.username}
            </span>
          </Link>
          <div>
            <FormattedDate
              date={post.created_at}
              className="text-sm"
              edited={post.edited}
            />
          </div>
        </div>
      </div>
      <h2 className="mb-3 text-2xl font-semibold">{post.title}</h2>
      <p className="mb-5">{post.description}</p>
      <div className="mb-8 flex flex-col items-start gap-5">
        <div className="flex items-center gap-1.5 text-sm text-neutral-400">
          <EyeIcon className="size-5" />
          <span>
            {views} {views === 1 ? "view" : "views"}
          </span>
        </div>
        {isOwner ? (
          <Link
            className="rounded-md bg-orange-500 px-2 py-1.5 font-semibold text-white"
            href={`/posts/${id}/edit`}
          >
            Edit Post
          </Link>
        ) : (
          <LikeButton isLiked={isLiked} likeCount={likeCount} postId={id} />
        )}
      </div>
      <div className="flex flex-col items-start gap-5">
        <CommentSection postId={id} comments={comments} user={loggedInUser} />
      </div>
    </div>
  );
}

export const dynamicParams = true;

export const generateStaticParams = async () => {
  const posts = await db.post.findMany({
    select: {
      id: true,
    },
  });
  return posts.map((post) => ({ id: post.id.toString() }));
};
