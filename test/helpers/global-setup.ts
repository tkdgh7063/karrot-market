import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import path from "node:path";

// recreate the test database from the migrations before every run
export default function setup() {
  const root = path.resolve(__dirname, "../..");
  for (const f of ["test.db", "test.db-journal"]) {
    rmSync(path.join(root, "prisma", f), { force: true });
  }
  execSync("npx prisma migrate deploy", {
    cwd: root,
    env: { ...process.env, DATABASE_URL: "file:./test.db" },
    stdio: "ignore",
  });
}
