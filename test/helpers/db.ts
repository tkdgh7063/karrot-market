import db from "@/lib/db";

export async function resetDb() {
  // children first so foreign keys never block a delete
  await db.message.deleteMany();
  await db.chatRoomReadStatus.deleteMany();
  await db.chatRoom.deleteMany();
  await db.like.deleteMany();
  await db.comment.deleteMany();
  await db.post.deleteMany();
  await db.product.deleteMany();
  await db.liveStream.deleteMany();
  await db.sMSCode.deleteMany();
  await db.emailCode.deleteMany();
  await db.user.deleteMany();
}

export async function createUser(username: string) {
  return db.user.create({ data: { username } });
}
