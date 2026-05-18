import { NextResponse } from "next/server";
import { pb } from "@/lib/pocketbase";

export async function GET() {
  try {
    let profiles = await pb.listProjectProfiles();

    if (profiles.length === 0) {
      const profile = await pb.createProjectProfile({ title: "默认项目" });
      profiles = [profile];
    }

    const profile = profiles[0];
    const sections = await pb.listDraftSections(undefined, profile.id);

    return NextResponse.json({ profile, profiles, sections });
  } catch (error) {
    console.error("Fetch Project Error:", error);
    return NextResponse.json({ error: "获取项目档案失败" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const title = typeof body.title === "string" && body.title.trim()
      ? body.title.trim()
      : "未命名项目";
    const profile = await pb.createProjectProfile({ title });

    return NextResponse.json({ profile }, { status: 201 });
  } catch (error) {
    console.error("Create Project Error:", error);
    return NextResponse.json({ error: "创建项目失败" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();

    if (typeof body.id !== "string" || !body.id.trim()) {
      return NextResponse.json({ error: "缺少项目 ID" }, { status: 400 });
    }

    const data: Parameters<typeof pb.updateProjectProfile>[1] = {};

    if (typeof body.title === "string") {
      data.title = body.title.trim() || "未命名项目";
    }

    if (typeof body.genre === "string") {
      data.genre = body.genre;
    }

    if (typeof body.tone === "string") {
      data.tone = body.tone;
    }

    if (typeof body.audience === "string") {
      data.audience = body.audience;
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: "没有可更新字段" }, { status: 400 });
    }

    const profile = await pb.updateProjectProfile(body.id, data);
    return NextResponse.json({ profile });
  } catch (error) {
    console.error("Update Project Error:", error);
    return NextResponse.json({ error: "更新项目失败" }, { status: 500 });
  }
}
