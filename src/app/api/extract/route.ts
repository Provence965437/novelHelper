import { NextResponse } from "next/server";
import { extractSettings } from "@/services/deepseek";
import { pb } from "@/lib/pocketbase";

export async function POST(request: Request) {
  try {
    const { text, projectId } = await request.json();

    if (!text || typeof text !== "string" || typeof projectId !== "string" || !projectId.trim()) {
      return NextResponse.json(
        { error: "无效的文本输入" },
        { status: 400 }
      );
    }

    // 1. 调用 DeepSeek 提取设定
    const extractedSettings = await extractSettings(text);

    // 2. 将提取的设定存入数据库
    const savedSettings = [];
    for (const setting of extractedSettings) {
      const saved = await pb.createSetting({
        projectId,
        type: setting.type,
        name: setting.name,
        description: setting.description,
        attributes: setting.attributes,
      });
      savedSettings.push(saved);
    }

    return NextResponse.json({
      message: "提取成功",
      settings: savedSettings,
    });
  } catch (error) {
    console.error("Extraction API Error:", error);
    return NextResponse.json(
      { error: "设定提取与保存失败" },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("projectId") || undefined;
    const settings = await pb.listSettings(projectId);
    return NextResponse.json({ settings });
  } catch (error) {
    console.error("Fetch Settings Error:", error);
    return NextResponse.json(
      { error: "获取设定失败" },
      { status: 500 }
    );
  }
}
