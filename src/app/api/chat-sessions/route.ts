import { NextResponse } from "next/server";
import { assertProjectOwner, requireAuth } from "@/lib/auth";
import { pb } from "@/lib/pocketbase";

export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("projectId") || undefined;
    if (!projectId) {
      return NextResponse.json({ error: "缺少项目 ID" }, { status: 400 });
    }
    await assertProjectOwner(projectId, user.id);
    const sessions = await pb.listChatSessions(projectId);
    return NextResponse.json({ sessions });
  } catch (error) {
    console.error("List chat sessions error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "获取会话列表失败" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const user = await requireAuth(request);

    if (!body.title || !body.mode || !body.projectId) {
      return NextResponse.json({ error: "标题、模式和项目为必填项" }, { status: 400 });
    }
    await assertProjectOwner(body.projectId, user.id);

    const session = await pb.createChatSession({
      title: body.title,
      mode: body.mode,
      messages: body.messages || [],
      projectId: body.projectId,
    });

    return NextResponse.json({ session });
  } catch (error) {
    console.error("Create chat session error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "创建会话失败" },
      { status: 500 }
    );
  }
}
