# Novel Helper

一个面向小说创作流程的写作工作台。当前版本把三件事放在同一个界面里处理：

- 章节编辑
- 设定提取与归档
- AI 对话协作

## 当前能力

- 左侧项目树查看章节、世界观、人物、地点
- 中间工作区编辑章节正文或设定内容
- 右侧与 AI 讨论剧情、人物、设定和章节规划
- 从当前章节正文中提取结构化设定，并写入数据库
- 章节持久化存储，刷新页面后不会丢失

## 技术栈

- Next.js 16 App Router
- React 19
- PocketBase
- DeepSeek API
- LangChain / LangGraph

## 目录结构

```text
src/
  app/
    api/chat/route.ts         AI 对话接口
    api/extract/route.ts      章节设定提取接口
    api/chapters/route.ts     章节列表 / 创建接口
    api/chapters/[id]/route.ts 章节更新接口
    layout.tsx
    page.tsx                  主工作台页面
  agents/
    writing-agent.ts          写作协作智能体
  lib/
    pocketbase.ts             PocketBase REST 数据访问层
  services/
    deepseek.ts               DeepSeek 设定提取服务
```

## 数据模型

当前 PocketBase 包含这些核心 collections：

- `StorySetting`
  - `type`: `PERSON | WORLD | LOCATION`
  - `name`
  - `description`
  - `attributes`
- `Chapter`
  - `title`
  - `summary`
  - `content`
  - `status`: `DRAFT | GENERATED`
- `ProjectProfile`
  - `title`
  - `genre`
  - `tone`
  - `audience`
  - `currentStage`: `STYLE | CHARACTER | WORLD | CONTENT | COMPLETE`
  - `initialized`
- `ProjectDraftSection`
  - `stage`
  - `status`: `DRAFT | CONFIRMED`
  - `rawConversationSummary`
  - `structuredDraft`
  - `confirmedAt`

## 本地启动

1. 安装依赖

```bash
npm install
```

2. 配置环境变量

把 `.env.example` 复制为 `.env`，然后填入 PocketBase 地址和 DeepSeek Key。

3. 启动 PocketBase

```bash
npm run pocketbase
```

首次启动后，进入 PocketBase 后台创建 superuser。默认后台地址通常是：
[`http://127.0.0.1:8090/_/`](http://127.0.0.1:8090/_/)

4. 初始化 collections

```bash
npm run pocketbase:init
```

5. 启动开发服务器

```bash
npm run dev
```

默认地址：[`http://localhost:3000`](http://localhost:3000)

## 环境变量

```bash
POCKETBASE_URL="http://127.0.0.1:8090"
POCKETBASE_ADMIN_EMAIL="admin@novelhelper.local"
POCKETBASE_ADMIN_PASSWORD="novelhelper-local-password"
DEEPSEEK_API_KEY="your-deepseek-api-key"
DEEPSEEK_BASE_URL="https://api.deepseek.com"
```

`DEEPSEEK_BASE_URL` 可选，不填时默认走 `https://api.deepseek.com`。

## 当前数据流

### 章节

- 页面加载时从 `/api/chapters` 拉取章节列表
- 新建章节时调用 `POST /api/chapters`
- 编辑标题、摘要、正文时在前端本地更新，并节流调用 `PATCH /api/chapters/[id]`

### 设定提取

- 从当前章节正文调用 `/api/extract`
- 接口内部请求 DeepSeek 提取结构化设定
- 提取结果写入 `story_settings`

### AI 对话

- 右侧聊天栏调用 `/api/chat`
- `writing-agent` 根据对话上下文生成自然语言回复
- 当模型明确识别出“需要创建章节或设定”时，会返回结构化 `actions`
- 前端收到 `actions` 后会在工作台里创建对应条目

### 项目初始化

- 无初始化完成项目时，中间工作区展示阶段草稿
- 右侧 AI 聊天栏进行阶段式访谈
- 阶段顺序：`STYLE -> CHARACTER -> WORLD -> CONTENT`
- AI 判断当前阶段有实际成果后，会在聊天消息中询问是否进入下一步
- 用户确认后，当前阶段草稿写入 `project_draft_sections`

## 当前限制

- PocketBase collections 需要先通过脚本初始化
- 设定的手工编辑目前仍是前端内存态，只有“提取得到的设定”会持久化
- 没有用户体系、项目体系和多书管理
- 没有章节排序、删除、归档和版本历史
- README 以开发视角描述当前实现，不代表最终产品方案

## 下一步建议

- 给 `StorySetting` 增加编辑落库能力
- 增加章节排序、删除和状态切换
- 拆分 `src/app/page.tsx`，把工作台状态和 UI 组件模块化
- 把 PocketBase collection 初始化改成可版本化 migration
