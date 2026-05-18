"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface AuthUser {
  id: string;
  email: string;
  displayName?: string;
}

const featureCards = [
  {
    title: "设定资产化",
    description: "把风格、世界观、角色和地点沉淀为可复用档案，避免长篇创作越写越散。",
  },
  {
    title: "独立 AI 工作流",
    description: "聊天用于推演设定，编辑器续写用于正文生成，两条链路互不干扰。",
  },
  {
    title: "项目与用户隔离",
    description: "每个账号拥有独立项目空间，章节、设定和会话按用户归属保存。",
  },
];

const workflowItems = ["风格规范", "世界观规则", "角色档案", "章节正文"];

export default function LandingPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const response = await fetch("/api/auth/me");
        const data = await response.json();
        if (response.ok && data.user) {
          setAuthUser(data.user as AuthUser);
        }
      } finally {
        setAuthChecked(true);
      }
    })();
  }, []);

  return (
    <main className="min-h-screen bg-[#0f0f0f] text-gray-100">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-6 py-6">
        <header className="flex items-center justify-between">
          <Link href="/" className="group">
            <div className="text-lg font-semibold text-white">Novel Helper</div>
            <div className="text-xs text-gray-500 transition group-hover:text-gray-400">AI 小说创作工作台</div>
          </Link>

          <div className="flex items-center gap-3">
            {!authChecked ? (
              <div className="h-9 w-20 rounded-md border border-[#222] bg-[#141414]" />
            ) : authUser ? (
              <Link
                href="/workspace"
                className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-500"
              >
                进入工作台
              </Link>
            ) : (
              <Link
                href="/login"
                className="rounded-md border border-[#333] px-4 py-2 text-sm text-gray-300 transition hover:border-blue-500/60 hover:text-white"
              >
                登录
              </Link>
            )}
          </div>
        </header>

        <section className="relative my-12 flex min-h-[560px] items-center overflow-hidden border border-[#2a2a2a] bg-[#151515] px-6 py-16 md:px-12">
          <div className="absolute inset-0 opacity-75">
            <div className="absolute left-0 top-0 h-full w-[22%] border-r border-[#2c2c2c] bg-[#111]" />
            <div className="absolute right-0 top-0 h-full w-[28%] border-l border-[#2c2c2c] bg-[#181818]" />
            <div className="absolute left-[22%] right-[28%] top-0 h-12 border-b border-[#2c2c2c] bg-[#121212]" />
            <div className="absolute bottom-12 left-[28%] right-[34%] top-24 border-l border-[#2c2c2c] pl-6 font-serif text-sm leading-8 text-gray-500">
              <p>第一章 雨夜来信</p>
              <p>他推开旧书店的门，风把信封吹落在脚边。</p>
              <p>封蜡上没有家族徽记，只有一道像被火烧过的银线。</p>
            </div>
            <div className="absolute left-5 top-20 space-y-3 text-xs text-gray-500">
              {workflowItems.map((item) => (
                <div key={item} className="w-36 border border-[#2f2f2f] bg-[#181818] px-3 py-2">
                  {item}
                </div>
              ))}
            </div>
            <div className="absolute right-5 top-20 w-[22%] min-w-48 space-y-3 text-xs text-gray-500">
              <div className="border border-[#2f2f2f] bg-[#111] p-3 text-gray-300">AI 聊天</div>
              <div className="border border-[#2f2f2f] bg-[#222] p-3 leading-5">
                当前风格更接近悬疑奇幻，可以继续明确叙事视角。
              </div>
              <div className="ml-auto border border-blue-500/30 bg-blue-600/25 p-3 text-blue-100">
                进入下一步
              </div>
            </div>
          </div>
          <div className="relative max-w-3xl">
            <div className="mb-5 inline-flex rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-xs text-blue-200">
              为长篇小说准备的 AI 创作系统
            </div>
            <h1 className="text-5xl font-semibold leading-tight text-white">
              从灵感到章节，把创作过程组织成稳定的项目。
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-8 text-gray-300">
              Novel Helper 面向需要持续产出的小说作者：先用 AI 多轮打磨设定，再把成果落到项目档案中，最后在正文编辑器里按上下文续写。
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href={authUser ? "/workspace" : "/login"}
                className="rounded-md bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
              >
                {authUser ? "进入工作台" : "开始创作"}
              </Link>
              <a
                href="#features"
                className="rounded-md border border-[#444] bg-[#111]/80 px-5 py-2.5 text-sm text-gray-300 transition hover:border-[#666] hover:text-white"
              >
                查看能力
              </a>
            </div>
          </div>
        </section>

        <section id="features" className="grid gap-3 pb-10 md:grid-cols-3">
          {featureCards.map((card) => (
            <div key={card.title} className="rounded-lg border border-[#2d2d2d] bg-[#171717] p-4">
              <div className="text-sm font-semibold text-gray-100">{card.title}</div>
              <div className="mt-2 text-sm leading-6 text-gray-500">{card.description}</div>
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}
