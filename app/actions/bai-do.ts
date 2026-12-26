"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireProfile } from "@/lib/auth";
import { requirePage } from "@/lib/permissions";
import { MISSING } from "@/lib/bai-do-server";
import { blockInDemo } from "@/lib/demo/guard";
import { audit } from "@/lib/settings";
import { surveyForStudent } from "@/lib/surveys-server";
import { createAdminClient } from "@/lib/supabase/admin";

// BÀI ĐO KỸ NĂNG (kế hoạch Demo 3, mục 6.2). Phần chấm bài trong app đã bỏ từ 26/12. Mọi thao tác kiểm tra lại quyền ở máy chủ.

type Result = { ok: true } | { ok: false; error: string };

const FORBIDDEN = { ok: false as const, error: "Bạn không có quyền làm việc này." };
const FAILED = { ok: false as const, error: "Chưa lưu được. Thử lại nhé." };
const NOT_READY = { ok: false as const, error: "Cần chạy cập nhật cơ sở dữ liệu 0018_bai_do.sql trước." };

// ───────────────────────── Học sinh ─────────────────────────

/** Ghi "bắt đầu bài đo" vào nhật ký hoạt động (chỉ mã phiếu, không có nội dung). Trình duyệt gọi một lần mỗi bài. */
export async function markTestStart(surveyId: string): Promise<void> {
  const profile = await requireProfile();
  if (!z.uuid().safeParse(surveyId).success) return;
  const found = await surveyForStudent(profile, surveyId);
  if (!found || found.answered || found.survey.kind !== "test") return;
}

// ───────────────────────── Lớp "chỉ làm bài đo" (admin) ─────────────────────────

/** Bật / tắt chế độ "chỉ làm bài đo" cho một lớp (lớp so sánh): học sinh chỉ thấy trang bài đo, không dùng trợ lý. */
export async function setClassTestOnly(classId: string, on: boolean): Promise<Result> {
  const profile = await requirePage("/staff/classes", ["admin"]);
  const demoLock = await blockInDemo();
  if (demoLock) return demoLock;
  if (!z.uuid().safeParse(classId).success) return FORBIDDEN;
  const { error } = await createAdminClient().from("classes").update({ test_only: on }).eq("id", classId);
  if (error) return MISSING.has(error.code) ? NOT_READY : FAILED;
  await audit(profile, on ? "Bật chế độ chỉ làm bài đo" : "Tắt chế độ chỉ làm bài đo", classId);
  revalidatePath("/staff", "layout");
  return { ok: true };
}
