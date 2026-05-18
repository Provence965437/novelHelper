import { pb } from "@/lib/pocketbase";
import { assertProjectOwner, requireAuth } from "@/lib/auth";

interface ContinueRequestBody {
  projectId?: string;
  chapterId?: string;
  instruction?: string;
  before?: string;
  after?: string;
}

function truncateText(text: string, maxLength: number) {
  return text.length > maxLength ? text.slice(-maxLength) : text;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ContinueRequestBody;
    const user = await requireAuth(request);

    if (!body.projectId || !body.instruction?.trim()) {
      return Response.json({ error: "缺少项目或续写要求" }, { status: 400 });
    }
    await assertProjectOwner(body.projectId, user.id);

    const [settings, chapters] = await Promise.all([
      pb.listSettings(body.projectId),
      pb.listChapters(body.projectId),
    ]);

    const projectContext = [
      "项目设定：",
      ...settings.map((setting) => `【${setting.type}】${setting.name}\n${setting.description}`),
      "",
      "项目章节摘要：",
      ...chapters.map((chapter) => `《${chapter.title}》${chapter.summary || "暂无摘要"}`),
    ].join("\n\n");

    const pythonBackendUrl = process.env.PYTHON_CONTINUE_BACKEND_URL || "http://127.0.0.1:8001/continue";
    const response = await fetch(pythonBackendUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        instruction: body.instruction,
        before: truncateText(body.before ?? "", 5000),
        after: (body.after ?? "").slice(0, 3000),
        project_context: projectContext,
      }),
    });

    if (!response.ok || !response.body) {
      const text = await response.text();
      return Response.json(
        { error: text || "续写工作流请求失败" },
        { status: response.status || 500 },
      );
    }

    return new Response(response.body, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Continue API Error:", error);
    return Response.json({ error: "续写失败" }, { status: 500 });
  }
}
