import { NextResponse } from "next/server";
import { assertProjectOwner, requireAuth } from "@/lib/auth";
import { pb } from "@/lib/pocketbase";

interface CreateChapterBody {
  projectId?: string;
  title?: string;
  summary?: string;
  content?: string;
  status?: "DRAFT" | "GENERATED";
}

export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("projectId") || undefined;
    if (!projectId) {
      return NextResponse.json({ error: "缺少项目 ID" }, { status: 400 });
    }
    await assertProjectOwner(projectId, user.id);
    const chapters = await pb.listChapters(projectId);

    return NextResponse.json({ chapters });
  } catch (error) {
    console.error("Fetch Chapters Error:", error);
    return NextResponse.json({ error: "获取章节失败" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as CreateChapterBody;
    const user = await requireAuth(request);
    if (!body.projectId?.trim()) {
      return NextResponse.json({ error: "缺少项目 ID" }, { status: 400 });
    }
    await assertProjectOwner(body.projectId, user.id);

    const title = body.title?.trim() || "未命名章节";
    const summary = body.summary?.trim() || "新建章节";
    const content = typeof body.content === "string" ? body.content : "";
    const status = body.status === "GENERATED" ? "GENERATED" : "DRAFT";

    const chapter = await pb.createChapter({
      title,
      summary,
      content,
      status,
      projectId: body.projectId,
    });

    return NextResponse.json({ chapter }, { status: 201 });
  } catch (error) {
    console.error("Create Chapter Error:", error);
    return NextResponse.json({ error: "创建章节失败" }, { status: 500 });
  }
}
