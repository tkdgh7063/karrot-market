/**
 * 4-2 SMS code issuing, before the fix (843a5ab snapshot), 5 runs.
 * Measures: SMS body, time until the code row appears, unhandled rejections.
 */
import { afterAll, it, vi } from "vitest";

const sent = vi.hoisted(() => [] as string[]);
vi.mock("twilio", () => ({
  default: () => ({
    messages: {
      create: async ({ body }: { body: string }) => {
        sent.push(body);
        return {};
      },
    },
  }),
}));
vi.mock("@/lib/session", () => ({ loginUser: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

import db from "@/lib/db";
import { resetDb } from "../helpers/db";
import smsLogin from "./fixtures/sms-actions.before";

const rejections: string[] = [];
process.on("unhandledRejection", (e) =>
  rejections.push(String((e as Error)?.message ?? e).split("\n")[0]),
);

afterAll(() => db.$disconnect());

it("before fix: 5 runs", async () => {
  const savedAfter: number[] = [];
  const returnedAfter: number[] = [];
  for (let i = 0; i < 5; i++) {
    await resetDb();
    const form = new FormData();
    form.set("phone", "01012345678");
    const t0 = Date.now();
    await smsLogin({ code: false }, form);
    returnedAfter.push(Date.now() - t0);
    while ((await db.sMSCode.count()) === 0)
      await new Promise((r) => setTimeout(r, 20));
    savedAfter.push(Date.now() - t0);
    await new Promise((r) => setTimeout(r, 300));
  }
  console.log(`[sms-before] SMS bodies: ${JSON.stringify([...new Set(sent)])} x${sent.length}`);
  console.log(`[sms-before] action returned after (ms): ${returnedAfter.join(", ")}`);
  console.log(`[sms-before] code row saved after (ms): ${savedAfter.join(", ")}`);
  console.log(`[sms-before] unhandled rejections: ${rejections.length} (${[...new Set(rejections.map((r) => r.slice(0, 90)))].join(" | ")})`);
}, 120000);
