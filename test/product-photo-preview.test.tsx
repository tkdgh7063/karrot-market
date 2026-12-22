// @vitest-environment jsdom
/**
 * Without a chosen photo the preview must have no background image.
 * It used to be `url(null)`, which the browser requested as
 * /products/null every time the form was opened.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("@/app/(products)/products/add-products/actions", () => ({
  uploadNewProduct: vi.fn(),
}));

import NewProduct from "@/app/(products)/products/add-products/page";

afterEach(cleanup);

it("does not set a background image before a photo is chosen", () => {
  render(<NewProduct />);
  const label = screen.getByText("Upload a photo").closest("label")!;
  expect(label.style.backgroundImage).toBe("");
});
