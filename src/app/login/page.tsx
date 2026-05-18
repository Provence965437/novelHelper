"use client";

import Link from "next/link";
import { useState } from "react";

interface AuthUser {
  id: string;
  email: string;
  displayName?: string;
}

export default function LoginPage() {
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submitAuth = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`/api/auth/${authMode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          displayName,
        }),
      });
      const data = await response.json();

      if (!response.ok || !data.user) {
        throw new Error(data.error || "认证失败");
      }

      const user = data.user as AuthUser;
      if (user.id) {
        window.location.href = "/workspace";
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "认证失败");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0f0f0f] px-6 text-gray-100">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-8 block text-center">
          <div className="text-xl font-semibold text-white">Novel Helper</div>
          <div className="mt-1 text-xs text-gray-500">AI 小说创作工作台</div>
        </Link>

        <section className="rounded-xl border border-[#303030] bg-[#181818] p-6 shadow-2xl">
          <div className="mb-5">
            <div className="text-xl font-semibold text-white">
              {authMode === "login" ? "登录工作台" : "创建账号"}
            </div>
            <div className="mt-1 text-sm text-gray-500">
              {authMode === "login" ? "继续你的小说项目。" : "为你的创作建立独立空间。"}
            </div>
          </div>

          {authMode === "register" ? (
            <input
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              className="mb-3 w-full rounded-md border border-[#333] bg-[#101010] px-3 py-2 text-sm outline-none transition focus:border-blue-500/60"
              placeholder="昵称"
            />
          ) : null}
          <input
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mb-3 w-full rounded-md border border-[#333] bg-[#101010] px-3 py-2 text-sm outline-none transition focus:border-blue-500/60"
            placeholder="邮箱"
            type="email"
          />
          <input
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                void submitAuth();
              }
            }}
            className="mb-4 w-full rounded-md border border-[#333] bg-[#101010] px-3 py-2 text-sm outline-none transition focus:border-blue-500/60"
            placeholder="密码"
            type="password"
          />

          {error ? <div className="mb-3 text-sm text-red-400">{error}</div> : null}

          <button
            onClick={() => void submitAuth()}
            disabled={loading}
            className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-blue-600/40"
          >
            {loading ? "处理中..." : authMode === "login" ? "登录" : "注册并进入"}
          </button>

          <button
            onClick={() => {
              setError("");
              setAuthMode(authMode === "login" ? "register" : "login");
            }}
            className="mt-4 w-full text-sm text-gray-500 transition hover:text-gray-300"
          >
            {authMode === "login" ? "没有账号？创建一个" : "已有账号？返回登录"}
          </button>
        </section>
      </div>
    </main>
  );
}
