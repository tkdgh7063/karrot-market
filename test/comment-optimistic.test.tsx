// @vitest-environment jsdom
/**
 * 4-7: the optimistic comment must be visible while the server call is
 * pending, and must go away (with an error) if the call fails.
 * The server action is mocked to answer after 2s.
 */
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const ctl = vi.hoisted(() => ({ fail: false, refuse: "" }));
vi.mock("@/app/(posts)/posts/[id]/actions", () => ({
  addComment: vi.fn(async () => {
    await new Promise((r) => setTimeout(r, 2000));
    if (ctl.fail) throw new Error("server error");
    if (ctl.refuse) return { ok: false, error: ctl.refuse };
    return { ok: true, comment: {} };
  }),
  deleteComment: vi.fn(async () => {}),
}));
vi.mock("next/image", () => ({ default: () => null }));

import CommentSection from "@/components/comment-section";

const user = { username: "me", avatar: null };

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

async function submit(text: string) {
  render(<CommentSection postId={1} comments={[]} user={user} />);
  const input = screen.getByPlaceholderText("Add a comment...");
  fireEvent.change(input, { target: { value: text } });
  await act(async () => {
    fireEvent.submit(input.closest("form")!);
  });
}

it("shows the comment right away and keeps it while the server is pending", async () => {
  await submit("hello");
  expect(screen.queryByText("hello")).not.toBeNull();
  expect(screen.getByText(/Comments$/).textContent).toBe("1 Comments");
  await act(() => vi.advanceTimersByTimeAsync(1500));
  expect(screen.queryByText("hello")).not.toBeNull();
  // let the call finish: React keeps optimistic state while any async
  // transition is still pending, which would leak into the next test
  await act(() => vi.advanceTimersByTimeAsync(1000));
});

it("removes the comment and shows the error when saving fails", async () => {
  ctl.fail = true;
  await submit("oops");
  expect(screen.queryByText("oops")).not.toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(2500));
  expect(screen.queryByText("oops")).toBeNull();
  expect(screen.queryByText("server error")).not.toBeNull();
  ctl.fail = false;
});

it("removes the comment and shows the server's message when it is refused", async () => {
  ctl.refuse = "limit reached";
  await submit("fourth");
  expect(screen.queryByText("fourth")).not.toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(2500));
  expect(screen.queryByText("fourth")).toBeNull();
  expect(screen.queryByText("limit reached")).not.toBeNull();
  ctl.refuse = "";
});
