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
  // the state the user settled on, and whether a request is on its way
  const targetRef = useRef(isLiked);
  const sendingRef = useRef(false);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // One request at a time. If the user changes their mind while one is
  // pending, the confirmed state is still the old one, so the target is
  // compared again after the answer arrives instead of being dropped.
  const syncLike = async () => {
    if (sendingRef.current) return;
    sendingRef.current = true;

    try {
      while (targetRef.current !== confirmedRef.current.liked) {
        const nextLiked = targetRef.current;
        if (nextLiked) {
          await likePost(postId);
        } else {
          await dislikePost(postId);
        }
        confirmedRef.current = {
          liked: nextLiked,
          count: confirmedRef.current.count + (nextLiked ? 1 : -1),
        };
      }
    } catch (e) {
      console.error(e);
      targetRef.current = confirmedRef.current.liked;
      // a click still waiting for its debounce will sync by itself
      if (!debounceTimerRef.current) {
        setLiked(confirmedRef.current.liked);
        setCount(confirmedRef.current.count);
      }
    } finally {
      sendingRef.current = false;
    }
  };

  const toggleLike = () => {
    const newLiked = !liked;
    const newCount = newLiked ? count + 1 : count - 1;

    setLiked(newLiked);
    setCount(newCount);

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      targetRef.current = newLiked;
      syncLike();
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
