"use client";

import { dislikePost, likePost } from "@/app/(posts)/posts/[id]/actions";
import { HandThumbUpIcon as OutlineHandThumbUpIcon } from "@heroicons/react/24/outline";
import { HandThumbUpIcon as SolidHandThumbUpIcon } from "@heroicons/react/24/solid";
import { useRef, useState } from "react";

interface LikeButtonProps {
  isLiked: boolean;
  likeCount: number;
  postId: number;
}

const DEBOUNCE_DELAY_MS = 500;

export default function LikeButton({
  isLiked,
  likeCount,
  postId,
}: LikeButtonProps) {
  const [liked, setLiked] = useState(isLiked);
  const [count, setCount] = useState(likeCount);

  // the last state the server confirmed: used to skip requests that would
  // change nothing, and to roll back when a request fails
  const confirmedRef = useRef({ liked: isLiked, count: likeCount });
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  const toggleLike = () => {
    const newLiked = !liked;
    const newCount = newLiked ? count + 1 : count - 1;

    setLiked(newLiked);
    setCount(newCount);

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    debounceTimerRef.current = setTimeout(async () => {
      // an even number of clicks ends where it started: nothing to send
      if (newLiked === confirmedRef.current.liked) return;

      try {
        if (newLiked) {
          await likePost(postId);
        } else {
          await dislikePost(postId);
        }
        confirmedRef.current = { liked: newLiked, count: newCount };
      } catch (e) {
        console.error(e);
        setLiked(confirmedRef.current.liked);
        setCount(confirmedRef.current.count);
      }
    }, DEBOUNCE_DELAY_MS);
  };

  return (
    <button
      onClick={toggleLike}
      className={`${
        liked
          ? "border-orange-500 bg-orange-500 text-white"
          : "hover:bg-neutral-800"
      } flex min-w-[105.23px] items-center justify-center rounded-full border border-neutral-400 px-0.5 py-2 text-sm text-neutral-400 transition-colors hover:cursor-pointer`}
    >
      {liked ? (
        <>
          <SolidHandThumbUpIcon className="mr-1.5 size-5" />
          <span>Liked ({count})</span>
        </>
      ) : (
        <>
          <OutlineHandThumbUpIcon className="mr-1.5 size-5" />
          <span>Like ({count})</span>
        </>
      )}
    </button>
  );
}
