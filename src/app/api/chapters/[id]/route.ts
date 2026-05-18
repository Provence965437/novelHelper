import { NextResponse } from "next/server";
import { assertProjectOwner, requireAuth } from "@/lib/auth";
import { pb } from "@/lib/pocketbase";

interface UpdateChapterBody {
  title?: string;
  summary?: string;
  content?: string;
  status?: "DRAFT" | "GENERATED";
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireAuth(request);
    const { id } = await params;
    const body = (await request.json()) as UpdateChapterBody;
    const existing = await pb.getChapter(id);
    if (!existing.projectId) {
      return NextResponse.json({ error: "章节缺少项目归属" }, { status: 400 });
    }
    await assertProjectOwner(existing.projectId, user.id);

    const data: UpdateChapterBody = {};

    if (typeof body.title === "string") {
      data.title = body.title;
    }

    if (typeof body.summary === "string") {
      data.summary = body.summary;
    }

    if (typeof body.content === "string") {
      data.content = body.content;
    }

    if (body.status === "DRAFT" || body.status === "GENERATED") {
      data.status = body.status;
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: "没有可更新字段" }, { status: 400 });
    }

    const chapter = await pb.updateChapter(id, data);

    return NextResponse.json({ chapter });
  } catch (error) {
    console.error("Update Chapter Error:", error);
    return NextResponse.json({ error: "更新章节失败" }, { status: 500 });
  }
}
