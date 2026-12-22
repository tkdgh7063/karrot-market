/**
 * public/uploads is not in git, so it does not exist in a fresh clone.
 * Uploading a product must create it instead of failing with ENOENT.
 * Runs in a temporary folder so real uploads are never touched.
 */
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const create = vi.hoisted(() => vi.fn(async () => ({ id: 1 })));
vi.mock("@/lib/db", () => ({ default: { product: { create } } }));
vi.mock("@/lib/session", () => ({ getLoggedInUserId: async () => 1 }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

import { uploadNewProduct } from "@/app/(products)/products/add-products/actions";

const projectDir = process.cwd();
let dir: string;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "karrot-upload-"));
  process.chdir(dir);
});
afterEach(() => {
  process.chdir(projectDir);
  rmSync(dir, { recursive: true, force: true });
});

it("creates public/uploads when it does not exist yet", async () => {
  const uploads = path.join(dir, "public", "uploads");
  expect(existsSync(uploads)).toBe(false);

  const form = new FormData();
  form.set("title", "bike");
  form.set("price", "1000");
  form.set("description", "a long enough description");
  form.set("photo", new File(["photo"], "bike.png", { type: "image/png" }));
  await uploadNewProduct(null, form);

  expect(readdirSync(uploads)).toHaveLength(1);
  expect(create).toHaveBeenCalledOnce();
});
