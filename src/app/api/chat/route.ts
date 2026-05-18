import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface ChatRequestBody {
  messages?: ChatMessage[];
  context?: string;
  mode?: "STYLE" | "CHARACTER" | "WORLD" | "CONTENT";
}

type AgentAction =
  | {
      type: "CREATE_CHAPTER";
      name: string;
      description?: string;
      content?: string;
    }
  | {
      type: "CREATE_SETTING";
      settingType: "STYLE" | "PERSON" | "WORLD" | "LOCATION";
      name: string;
      description?: string;
    };

function sanitizeActions(actions: unknown): AgentAction[] {
  if (!Array.isArray(actions)) {
    return [];
  }

  return actions.flatMap((action): AgentAction[] => {
    if (!action || typeof action !== "object") {
      return [];
    }

    const candidate = action as Record<string, unknown>;

    if (candidate.type === "CREATE_CHAPTER" && typeof candidate.name === "string") {
      return [{
        type: "CREATE_CHAPTER",
        name: candidate.name,
        description: typeof candidate.description === "string" ? candidate.description : "",
        content: typeof candidate.content === "string" ? candidate.content : "",
      }];
    }

    if (
      candidate.type === "CREATE_SETTING" &&
      typeof candidate.name === "string" &&
      (candidate.settingType === "STYLE" ||
        candidate.settingType === "PERSON" ||
        candidate.settingType === "WORLD" ||
        candidate.settingType === "LOCATION")
    ) {
      return [{
        type: "CREATE_SETTING",
        settingType: candidate.settingType,
        name: candidate.name,
        description: typeof candidate.description === "string" ? candidate.description : "",
      }];
    }

    return [];
  });
}

function normalizePythonChatData(data: unknown) {
  if (!data || typeof data !== "object") {
    return data;
  }

  const result = data as { reply?: unknown; actions?: unknown };
  const actions = sanitizeActions(result.actions);
  if (actions.length > 0 || typeof result.reply !== "string") {
    return { ...result, actions };
  }

  const firstBrace = result.reply.indexOf("{");
  const lastBrace = result.reply.lastIndexOf("}");
  if (firstBrace < 0 || lastBrace <= firstBrace) {
    return { ...result, actions };
  }

  try {
    const embedded = JSON.parse(result.reply.slice(firstBrace, lastBrace + 1)) as {
      reply?: unknown;
      actions?: unknown;
    };
    const embeddedActions = sanitizeActions(embedded.actions);

    if (typeof embedded.reply === "string" || embeddedActions.length > 0) {
      return {
        ...result,
        reply: typeof embedded.reply === "string" ? embedded.reply : result.reply,
        actions: embeddedActions,
      };
    }
  } catch {
    return { ...result, actions };
  }

  return { ...result, actions };
}

export async function POST(request: Request) {
  try {
    await requireAuth(request);
    const body = (await request.json()) as ChatRequestBody;

    if (!Array.isArray(body.messages) || body.messages.length === 0) {
      return NextResponse.json({ error: "消息不能为空" }, { status: 400 });
    }

    const messages = body.messages.filter(
      (message): message is ChatMessage =>
        (message.role === "user" || message.role === "assistant") &&
        typeof message.content === "string" &&
        message.content.trim().length > 0,
    );

    if (messages.length === 0) {
      return NextResponse.json({ error: "没有有效消息" }, { status: 400 });
    }

    // 将请求透传给本地运行的 Python FastAPI 后端
    const pythonBackendUrl = process.env.PYTHON_BACKEND_URL || "http://127.0.0.1:8001/chat";
    let response: Response;
    try {
      response = await fetch(pythonBackendUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages,
          context: body.context,
          mode: body.mode,
        }),
      });
    } catch (proxyError) {
      console.error("Python backend connection failed:", proxyError);
      throw new Error(`无法连接 Python LangGraph 后端，请先启动：npm run backend（当前地址：${pythonBackendUrl}）`);
    }

    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      console.error("Failed to parse Python backend response:", text);
      throw new Error(`Python 后端返回了非 JSON 格式的数据: ${text.slice(0, 100)}`);
    }

    if (!response.ok) {
      throw new Error(data.detail || data.error || "Python 后端请求失败");
    }

    return NextResponse.json(normalizePythonChatData(data));
  } catch (error) {
    console.error("Chat API Proxy Error:", error);

    return NextResponse.json(
      { error: error instanceof Error ? error.message : "AI 聊天失败" },
      { status: 500 },
    );
  }
}
