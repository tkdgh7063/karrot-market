// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({ like: 0, dislike: 0, fail: false }));
vi.mock("@/app/(posts)/posts/[id]/actions", () => ({
  likePost: vi.fn(async () => {
    calls.like++;
    if (calls.fail) throw new Error("server down");
  }),
  dislikePost: vi.fn(async () => {
    calls.dislike++;
    if (calls.fail) throw new Error("server down");
  }),
}));

import LikeButton from "@/components/like-button";

describe("LikeButton", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    calls.like = 0;
    calls.dislike = 0;
    calls.fail = false;
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  async function clickTimes(n: number) {
    render(<LikeButton isLiked={false} likeCount={0} postId={1} />);
    const button = screen.getByRole("button");
    for (let i = 0; i < n; i++) {
      fireEvent.click(button);
      await act(() => vi.advanceTimersByTimeAsync(100));
    }
    await act(() => vi.advanceTimersByTimeAsync(1000));
    return button;
  }

  it("9 rapid clicks send one like request", async () => {
    const button = await clickTimes(9);
    expect([calls.like, calls.dislike]).toEqual([1, 0]);
    expect(button.textContent).toBe("Liked (1)");
  });

  it("10 rapid clicks end where they started and send nothing", async () => {
    const button = await clickTimes(10);
    expect(calls.like + calls.dislike).toBe(0);
    expect(button.textContent).toBe("Like (0)");
  });

  it("rolls back to the last confirmed state when the request fails", async () => {
    calls.fail = true;
    const button = await clickTimes(1);
    expect(calls.like).toBe(1);
    expect(button.textContent).toBe("Like (0)");
  });
});
