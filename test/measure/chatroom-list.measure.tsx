/**
 * 4-3 chat room list: SQL statements and time, before vs after.
 * Seed: 50 rooms x 20 messages (half from the other user), half the rooms
 * have a read status. Real SQLite, Prisma query events count statements.
 * Time = median of 20 runs of the whole list (rooms query + unread counts).
 * Before = page + list at 843a5ab (fixtures), After = current code.
 */
import { afterAll, it, vi } from "vitest";

const me = vi.hoisted(() => ({ id: 0 }));
const log = vi.hoisted(() => ({ statements: 0, print: false }));
vi.mock("@/lib/session", () => ({ getLoggedInUserId: async () => me.id }));
vi.mock("@/lib/db", async () => {
  const { PrismaClient } = await import("@/lib/generated/prisma");
  const client = new PrismaClient({
    log: [{ emit: "event", level: "query" }],
  });
  client.$on("query", (e) => {
    log.statements++;
    if (log.print) console.log(`  SQL: ${e.query.slice(0, Number(process.env.MEASURE_SQL_LEN ?? 160))}  params=${e.params.slice(-40)}`);
  });
  return { default: client };
});

import ChatPage from "@/app/(tabs)/chat/page";
import db from "@/lib/db";
import { seedChatRooms } from "../helpers/chat-seed";
import { resetDb } from "../helpers/db";
import BeforePage from "./fixtures/chat-page.before";

const ROOMS = Number(process.env.MEASURE_ROOMS ?? 50);
const PER_ROOM = Number(process.env.MEASURE_PER_ROOM ?? 20);
const RUNS = 20;

type El = { type: (p: unknown) => Promise<unknown>; props: { chatRooms: unknown } };

function unreadFrom(tree: unknown): number[] {
  // pull the red badge numbers out of the returned JSX tree
  const out: number[] = [];
  const walk = (n: unknown) => {
    if (!n || typeof n !== "object") return;
    if (Array.isArray(n)) return n.forEach(walk);
    const props = (n as { props?: Record<string, unknown> }).props;
    if (!props) return;
    if (typeof props.children === "number") out.push(props.children);
    walk(props.children);
  };
  walk(tree);
  return out.sort((a, b) => a - b);
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

afterAll(() => db.$disconnect());

it("chat room list before vs after", async () => {
  await resetDb();
  const seeded = await seedChatRooms(ROOMS, PER_ROOM);
  me.id = seeded.me.id;
  log.print = Boolean(process.env.MEASURE_PRINT_SQL);

  for (const [label, useBefore] of [
    ["Before", true],
    ["After ", false],
  ] as const) {
    const times: number[] = [];
    const listTimes: number[] = [];
    let statements = 0;
    let badges: number[] = [];
    for (let i = 0; i < (process.env.MEASURE_PRINT_SQL ? 1 : RUNS + 1); i++) {
      log.statements = 0;
      const t0 = performance.now();
      const Page = useBefore ? BeforePage : ChatPage;
      const el = (await Page()) as unknown as El; // runs the rooms query
      const t1 = performance.now();
      const tree = await el.type(el.props); // runs the unread counts
      const t2 = performance.now();
      if (i === 0 && !process.env.MEASURE_PRINT_SQL) continue; // warm-up
      times.push(t2 - t0);
      listTimes.push(t2 - t1);
      statements = log.statements;
      badges = unreadFrom(tree);
    }
    console.log(
      `[chat] ${label}: rooms=${ROOMS} msgs/room=${PER_ROOM} SQL statements=${statements} median=${median(times).toFixed(1)}ms (min ${Math.min(...times).toFixed(1)}, max ${Math.max(...times).toFixed(1)}), unread part median=${median(listTimes).toFixed(1)}ms badges sum=${badges.reduce((a, b) => a + b, 0)}`,
    );
  }
  const expectedSum = [...seeded.expected.values()].reduce((a, b) => a + b, 0);
  console.log(`[chat] expected unread sum=${expectedSum}`);
});
