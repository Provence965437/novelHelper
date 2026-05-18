import { NextResponse } from "next/server";
import { pb } from "@/lib/pocketbase";

export async function PATCH(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const params = await props.params;
    const id = params.id;
    const body = await request.json();

    const session = await pb.updateChatSession(id, body);
    return NextResponse.json({ session });
  } catch (error) {
    console.error("Update chat session error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "更新会话失败" },
      { status: 500 }
    );
  }
}
