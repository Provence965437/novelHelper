import os
from typing import AsyncIterator, Optional, TypedDict

from dotenv import load_dotenv
from langchain_core.messages import HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI

env_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env")
if os.path.exists(env_path):
    load_dotenv(env_path)


class ContinuationInput(TypedDict):
    instruction: str
    before: str
    after: str
    project_context: Optional[str]


continuation_model = ChatOpenAI(
    api_key=os.environ.get("DEEPSEEK_API_KEY", ""),
    base_url=os.environ.get("DEEPSEEK_BASE_URL", "https://api.deepseek.com"),
    model="deepseek-chat",
    temperature=0.78,
    streaming=True,
)


async def stream_continuation(input_data: ContinuationInput) -> AsyncIterator[str]:
    project_context = input_data.get("project_context") or "暂无项目上下文。"
    instruction = input_data["instruction"].strip()
    before = input_data.get("before", "")
    after = input_data.get("after", "")

    system_prompt = f"""你是小说编辑区的独立续写工作流，只负责根据用户在正文光标处输入的要求生成可直接插入正文的内容。

规则：
1. 只输出正文续写内容，不要解释，不要问问题，不要输出标题，不要使用 JSON。
2. 必须贴合项目设定、章节上下文、现有文风和叙事视角。
3. 输出要能自然插入“光标位置”，和光标前后的文本顺滑衔接。
4. 不要重复光标前已经写过的内容，也不要改写光标后的内容。
5. 如果用户要求很短，就短写；如果用户要求一段场景，就输出完整场景段落。

项目上下文：
{project_context}
"""

    human_prompt = f"""用户希望你在光标处编写：
{instruction}

光标前正文：
{before or "（空）"}

光标后正文：
{after or "（空）"}
"""

    async for chunk in continuation_model.astream([
        SystemMessage(content=system_prompt),
        HumanMessage(content=human_prompt),
    ]):
        content = chunk.content
        if isinstance(content, str) and content:
            yield content
