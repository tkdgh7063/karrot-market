import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const sentBodies: string[] = [];

vi.mock("twilio", () => ({
  default: () => ({
    messages: {
      create: async ({ body }: { body: string }) => {
        sentBodies.push(body);
        return { sid: "SM_TEST" };
      },
    },
  }),
}));
vi.mock("@/lib/session", () => ({ loginUser: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

import smsLogin from "@/app/(auth)/sms/actions";
import db from "@/lib/db";
import { resetDb } from "./helpers/db";

const PHONE = "01012345678";

function phoneForm() {
  const form = new FormData();
  form.set("phone", PHONE);
  return form;
}

describe("smsLogin: issuing a code", () => {
  beforeEach(async () => {
    sentBodies.length = 0;
    await resetDb();
  });
  afterAll(() => db.$disconnect());

  it("sends the same 6-digit code that was saved in the DB", async () => {
    await smsLogin({ code: false }, phoneForm());

    const codes = await db.sMSCode.findMany({ where: { phone: PHONE } });
    expect(codes).toHaveLength(1);
    expect(sentBodies).toHaveLength(1);
    expect(sentBodies[0]).toBe(
      `Karrot Market verification code: ${codes[0].code}`,
    );
    expect(sentBodies[0]).not.toContain("null");
  });

  it("the code exists in the DB before the SMS is sent", async () => {
    await smsLogin({ code: false }, phoneForm());
    const sentCode = sentBodies[0].split(": ")[1];
    const saved = await db.sMSCode.findFirst({
      where: { phone: PHONE, code: sentCode },
    });
    expect(saved).not.toBeNull();
  });

  it("re-issuing replaces the previous code (only one code per phone)", async () => {
    await smsLogin({ code: false }, phoneForm());
    await smsLogin({ code: false }, phoneForm());

    const codes = await db.sMSCode.findMany({ where: { phone: PHONE } });
    expect(codes).toHaveLength(1);
    expect(sentBodies).toHaveLength(2);
    expect(sentBodies[1]).toBe(
      `Karrot Market verification code: ${codes[0].code}`,
    );
  });
});
