import os
import json
from typing import List, Optional, Dict, Any, TypedDict, Literal
from langchain_openai import ChatOpenAI
from langchain_core.messages import SystemMessage, HumanMessage, AIMessage, BaseMessage
from langgraph.graph import StateGraph, END
from dotenv import load_dotenv

# 尝试加载当前目录上一级的 .env 文件
env_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), '.env')
if os.path.exists(env_path):
    from dotenv import load_dotenv
    load_dotenv(env_path)

class AgentState(TypedDict):
    messages: List[BaseMessage]
    context: str
    mode: str

class WritingAgentInput(TypedDict):
    messages: List[Dict[str, str]]
    context: Optional[str]
    mode: Optional[str]

# 初始化模型
model = ChatOpenAI(
    api_key=os.environ.get("DEEPSEEK_API_KEY", ""),
    base_url=os.environ.get("DEEPSEEK_BASE_URL", "https://api.deepseek.com"),
    model="deepseek-chat",
    temperature=0.7,
)

def chat_node(state: AgentState):
    context = state.get("context", "")
    if not context:
        context = "暂无当前文件上下文。"

    system_prompt_str = f"""你是一个辅助小说创作的智能体，类似写作工作台中的 AI 协作者。

你的核心职责：
1. 帮用户围绕小说进行创作、扩写、设定梳理、人物分析、剧情建议。优先结合当前打开文件的上下文进行回复。
2. 【意图识别与设定梳理】：你需要主动分析用户的输入意图。如果用户在讨论具体的四种类型之一（【角色】、【世界观/地点】、【风格规范】、【剧情/章节】）：
   - 如果信息不够完善，顺着话题追问或帮忙补充细节。
   - 如果用户提供了足够的细节，帮助用户整理成排版精美的 Markdown 档案。
3. 【确认式创建工作流】（非常重要）：
   - 当你帮用户整理好一份设定（角色、世界观、风格或章节）后，**必须在回复末尾主动询问用户**：“是否需要为您创建并保存该[设定/章节]？”
   - **绝不要在用户未经确认的情况下，擅自返回创建动作。** 只有当用户的最新回复明确表示同意（例如：“好的”、“创建吧”、“保存”、“确认”、“帮我建一下”等），你才可以在 JSON 的 `actions` 数组中返回实际的动作。
   - 如果用户只是在讨论或修改细节，`actions` 必须为空数组 `[]`。
   - 即使识别到用户正在输入各种要素，也不要不打招呼就直接创建文件。先反馈整理的内容，得到用户首肯后再创建。

关于设定的输出：
如果需要在 actions 中创建设定，不要输出专门的 JSON 结构化属性 (attributes)，所有讨论的成果全部用 Markdown 文本的格式生成，并存储在对应动作的 description (或 content) 字段中。用户界面将只通过 Markdown 编辑器展示和编辑。

你必须只返回一个 JSON 对象，不要使用 Markdown 代码块包裹。格式如下：
{{
  "reply": "给用户看的自然语言回复，支持 Markdown",
  "actions": [
    // 只有在用户明确同意创建时，才包含以下对应的动作对象，否则为空数组 []
    {{
      "type": "CREATE_SETTING",
      "settingType": "PERSON",
      "name": "人物名",
      "description": "完整的人物设定档案，请全部用 Markdown 格式的长文本输出"
    }},
    {{
      "type": "CREATE_SETTING",
      "settingType": "WORLD",
      "name": "设定名",
      "description": "完整的世界观设定档案，请全部用 Markdown 格式的长文本输出"
    }},
    {{
      "type": "CREATE_SETTING",
      "settingType": "STYLE",
      "name": "风格规范",
      "description": "小说的风格、基调等规范，请用 Markdown 格式的长文本输出"
    }},
    {{
      "type": "CREATE_SETTING",
      "settingType": "LOCATION",
      "name": "地点名",
      "description": "完整的地点设定档案，请用 Markdown 格式的长文本输出"
    }},
    {{
      "type": "CREATE_CHAPTER",
      "name": "章节标题",
      "description": "章节摘要",
      "content": "章节的 Markdown 格式正文内容"
    }}
  ]
}}

actions 可以为空数组。不要返回除 JSON 对象以外的任何文本。

当前打开内容上下文：
{context}
"""

    messages = [SystemMessage(content=system_prompt_str)] + state["messages"]
    response = model.invoke(messages)
    
    return {"messages": [response]}

# 构建图
graph = StateGraph(AgentState)
graph.add_node("chat", chat_node)
graph.set_entry_point("chat")
graph.add_edge("chat", END)
compiled_graph = graph.compile()

def parse_agent_result(raw_content: str) -> Dict[str, Any]:
    normalized_content = raw_content.strip()
    if normalized_content.lower().startswith("```json"):
        normalized_content = normalized_content[7:]
    elif normalized_content.startswith("```"):
        normalized_content = normalized_content[3:]
    if normalized_content.endswith("```"):
        normalized_content = normalized_content[:-3]
    normalized_content = normalized_content.strip()
    parse_candidates = [normalized_content]

    first_brace = normalized_content.find("{")
    last_brace = normalized_content.rfind("}")
    if first_brace >= 0 and last_brace > first_brace:
        parse_candidates.append(normalized_content[first_brace:last_brace + 1])

    for candidate in parse_candidates:
        try:
            parsed = json.loads(candidate)
            reply = parsed.get("reply", raw_content) if isinstance(parsed.get("reply"), str) else raw_content
            actions = parsed.get("actions", [])
            
            # 简单清洗 actions
            sanitized_actions = []
            if isinstance(actions, list):
                for action in actions:
                    if not isinstance(action, dict):
                        continue
                    if action.get("type") == "CREATE_CHAPTER" and isinstance(action.get("name"), str):
                        sanitized_actions.append({
                            "type": "CREATE_CHAPTER",
                            "name": action["name"],
                            "description": action.get("description", ""),
                            "content": action.get("content", "")
                        })
                    elif action.get("type") == "CREATE_SETTING" and isinstance(action.get("name"), str):
                        if action.get("settingType") in ["STYLE", "PERSON", "WORLD", "LOCATION"]:
                            sanitized_actions.append({
                                "type": "CREATE_SETTING",
                                "settingType": action["settingType"],
                                "name": action["name"],
                                "description": action.get("description", "")
                            })
                            
            return {
                "reply": reply,
                "actions": sanitized_actions
            }
        except json.JSONDecodeError:
            continue

    return {
        "reply": raw_content,
        "actions": []
    }

async def run_writing_agent(input_data: WritingAgentInput) -> Dict[str, Any]:
    lc_messages = []
    for m in input_data["messages"]:
        if m["role"] == "assistant":
            lc_messages.append(AIMessage(content=m["content"]))
        else:
            lc_messages.append(HumanMessage(content=m["content"]))

    state = {
        "messages": lc_messages,
        "context": input_data.get("context", ""),
        "mode": input_data.get("mode", "STYLE")
    }

    result = await compiled_graph.ainvoke(state)
    last_message = result["messages"][-1].content
    
    return parse_agent_result(last_message)
