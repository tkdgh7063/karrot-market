// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({
  like: 0,
  dislike: 0,
  fail: false,
  delay: 0,
  saved: false, // what the server ends up with
}));
vi.mock("@/app/(posts)/posts/[id]/actions", () => ({
  likePost: vi.fn(async () => {
    calls.like++;
    await new Promise((r) => setTimeout(r, calls.delay));
    if (calls.fail) throw new Error("server down");
    calls.saved = true;
  }),
  dislikePost: vi.fn(async () => {
    calls.dislike++;
    await new Promise((r) => setTimeout(r, calls.delay));
    if (calls.fail) throw new Error("server down");
    calls.saved = false;
  }),
}));

import LikeButton from "@/components/like-button";

describe("LikeButton", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    calls.like = 0;
    calls.dislike = 0;
    calls.fail = false;
    calls.delay = 0;
    calls.saved = false;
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

  // click, then click again 1s later while the first request is pending
  async function clickAgainWhilePending() {
    calls.delay = 2000;
    render(<LikeButton isLiked={false} likeCount={0} postId={1} />);
    const button = screen.getByRole("button");
    fireEvent.click(button);
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(calls.like).toBe(1);
    fireEvent.click(button);
    return button;
  }

  it("sends the cancel after a slow like request finishes", async () => {
    const button = await clickAgainWhilePending();
    await act(() => vi.advanceTimersByTimeAsync(6000));
    expect([calls.like, calls.dislike]).toEqual([1, 1]);
    expect(calls.saved).toBe(false);
    expect(button.textContent).toBe("Like (0)");
  });

  it("sends nothing more when like, cancel, like ends on the pending state", async () => {
    const button = await clickAgainWhilePending();
    await act(() => vi.advanceTimersByTimeAsync(600));
    fireEvent.click(button);
    await act(() => vi.advanceTimersByTimeAsync(6000));
    expect([calls.like, calls.dislike]).toEqual([1, 0]);
    expect(calls.saved).toBe(true);
    expect(button.textContent).toBe("Liked (1)");
  });

  it("does not undo a newer click when the pending request fails", async () => {
    calls.fail = true;
    const button = await clickAgainWhilePending();
    await act(() => vi.advanceTimersByTimeAsync(1300)); // 2300ms
    fireEvent.click(button); // liked again, debounce ends after the failure
    await act(() => vi.advanceTimersByTimeAsync(300)); // failed at 2500ms
    expect(button.textContent).toBe("Liked (1)");
    calls.fail = false;
    await act(() => vi.advanceTimersByTimeAsync(6000));
    expect(calls.saved).toBe(true);
    expect(button.textContent).toBe("Liked (1)");
  });
});
