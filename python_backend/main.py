from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from agent import run_writing_agent, WritingAgentInput
from continuation_agent import stream_continuation, ContinuationInput

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ChatMessage(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    messages: List[ChatMessage]
    context: Optional[str] = ""
    mode: Optional[str] = "STYLE"

class ContinueRequest(BaseModel):
    instruction: str
    before: str = ""
    after: str = ""
    project_context: Optional[str] = ""

@app.post("/chat")
async def chat_endpoint(request: ChatRequest):
    try:
        if not request.messages:
            raise HTTPException(status_code=400, detail="消息不能为空")
            
        valid_messages = [
            {"role": m.role, "content": m.content} 
            for m in request.messages 
            if m.role in ("user", "assistant") and m.content.strip()
        ]
        
        if not valid_messages:
            raise HTTPException(status_code=400, detail="没有有效消息")

        input_data: WritingAgentInput = {
            "messages": valid_messages,
            "context": request.context,
            "mode": request.mode
        }
        
        result = await run_writing_agent(input_data)
        return result
        
    except Exception as e:
        print(f"Chat API Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/continue")
async def continue_endpoint(request: ContinueRequest):
    try:
        if not request.instruction.strip():
            raise HTTPException(status_code=400, detail="续写要求不能为空")

        input_data: ContinuationInput = {
            "instruction": request.instruction,
            "before": request.before,
            "after": request.after,
            "project_context": request.project_context,
        }

        return StreamingResponse(
            stream_continuation(input_data),
            media_type="text/plain; charset=utf-8",
        )
    except HTTPException:
        raise
    except Exception as e:
        print(f"Continue API Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8001)
