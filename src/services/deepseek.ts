import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.DEEPSEEK_API_KEY,
  baseURL: "https://api.deepseek.com", // Adjust base URL according to DeepSeek's current API
});

export interface ExtractionResult {
  type: "PERSON" | "WORLD" | "LOCATION";
  name: string;
  description: string;
  attributes: Record<string, unknown>;
}

const SYSTEM_PROMPT = `
你是一个小说设定提取助手。请从用户提供的小说文本中，提取出核心的设定信息，并返回严格的 JSON 格式。
设定的 type 只能是 "PERSON", "WORLD", 或 "LOCATION"。
你需要返回一个包含设定实体的数组，格式如下：
{
  "settings": [
    {
      "type": "PERSON|WORLD|LOCATION",
      "name": "实体名称",
      "description": "关于该实体的核心摘要描述",
      "attributes": {
        // 对于人物，包含：age, personality, background 等
        // 对于地点，包含：climate, geography 等
        // 根据实际文本自由提取相关的键值对
      }
    }
  ]
}
请直接返回 JSON 格式的内容，不要包含额外的 Markdown 代码块标记或无关的回复。
`;

export async function extractSettings(text: string): Promise<ExtractionResult[]> {
  try {
    const response = await openai.chat.completions.create({
      model: "deepseek-chat",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: text }
      ],
      response_format: { type: "json_object" },
    });

    const content = response.choices[0].message.content;
    if (!content) {
      throw new Error("Empty response from AI");
    }

    const parsed = JSON.parse(content);
    return parsed.settings || [];
  } catch (error) {
    console.error("Error extracting settings:", error);
    throw new Error("AI 提取设定失败");
  }
}
