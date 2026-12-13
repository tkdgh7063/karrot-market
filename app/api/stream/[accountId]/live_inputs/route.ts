import { createLiveInput } from "@/lib/live-input";
import { NextRequest } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const token = req.headers.get("Authorization");
    if (!token) {
      return new Response(null, { status: 401 });
    }

    const body = await req.json();
    const title = body.meta.name;
    return createLiveInput(title);
  } catch (e) {
    console.log(e);
  }
}
