import { NextResponse } from "next/server";
import { createSessionCookie, hashPassword, publicUser } from "@/lib/auth";
import { pb } from "@/lib/pocketbase";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";

    if (!email || !password || password.length < 6) {
      return NextResponse.json({ error: "请输入邮箱和至少 6 位密码" }, { status: 400 });
    }

    const existing = await pb.findUserByEmail(email);
    if (existing) {
      return NextResponse.json({ error: "该邮箱已注册" }, { status: 409 });
    }

    const user = await pb.createUser({
      email,
      passwordHash: hashPassword(password),
      displayName,
    });

    return NextResponse.json(
      { user: publicUser(user) },
      { status: 201, headers: { "Set-Cookie": createSessionCookie(publicUser(user)) } },
    );
  } catch (error) {
    console.error("Register Error:", error);
    return NextResponse.json({ error: "注册失败" }, { status: 500 });
  }
}
