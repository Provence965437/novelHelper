import { NextResponse } from "next/server";
import { assertProjectOwner, requireAuth } from "@/lib/auth";
import { pb } from "@/lib/pocketbase";

export async function PATCH(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(request);
    const params = await props.params;
    const id = params.id;
    const body = await request.json();
    const existing = await pb.getChatSession(id);
    if (!existing.projectId) {
      return NextResponse.json({ error: "会话缺少项目归属" }, { status: 400 });
    }
    await assertProjectOwner(existing.projectId, user.id);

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
