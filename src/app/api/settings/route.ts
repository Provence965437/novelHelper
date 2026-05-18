import { NextResponse } from "next/server";
import { assertProjectOwner, requireAuth } from "@/lib/auth";
import { pb, PbStorySetting } from "@/lib/pocketbase";

const settingTypes = new Set(["STYLE", "PERSON", "WORLD", "LOCATION"]);

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const user = await requireAuth(request);

    if (
      !settingTypes.has(body.type) ||
      typeof body.name !== "string" ||
      !body.name.trim() ||
      typeof body.projectId !== "string" ||
      !body.projectId.trim()
    ) {
      return NextResponse.json({ error: "无效的设定内容" }, { status: 400 });
    }
    await assertProjectOwner(body.projectId, user.id);

    const setting = await pb.createSetting({
      projectId: body.projectId,
      type: body.type as PbStorySetting["type"],
      name: body.name.trim(),
      description: typeof body.description === "string" ? body.description : "",
      attributes: typeof body.attributes === "object" && body.attributes !== null ? body.attributes : {},
    });

    return NextResponse.json({ setting });
  } catch (error) {
    console.error("Create Setting Error:", error);
    return NextResponse.json({ error: "创建设定失败" }, { status: 500 });
  }
}
