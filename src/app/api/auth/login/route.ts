import { NextResponse } from "next/server";
import { createSessionCookie, publicUser, verifyPassword } from "@/lib/auth";
import { pb } from "@/lib/pocketbase";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!email || !password) {
      return NextResponse.json({ error: "请输入邮箱和密码" }, { status: 400 });
    }

    const user = await pb.findUserByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json({ error: "邮箱或密码不正确" }, { status: 401 });
    }

    return NextResponse.json(
      { user: publicUser(user) },
      { headers: { "Set-Cookie": createSessionCookie(publicUser(user)) } },
    );
  } catch (error) {
    console.error("Login Error:", error);
    return NextResponse.json({ error: "登录失败" }, { status: 500 });
  }
}
