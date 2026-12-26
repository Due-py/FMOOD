import "server-only";
import { cache } from "react";
import type { Profile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { readSurveys, surveyVisibleTo } from "@/lib/surveys-server";
import type { Survey } from "@/lib/surveys";

// BÀI ĐO KỸ NĂNG, PHẦN MÁY CHỦ (kế hoạch Demo 3, mục 6.2).
// Phần chấm bài trong app (người chấm, mã chấm, khóa điểm) đã bỏ từ 26/12; các bảng test_* giữ nguyên trong cơ sở dữ liệu.
// Quy tắc riêng tư: không ai, kể cả admin (thành viên nhóm, học cùng lớp), nhận được chữ học sinh viết trong bài đo.

export const MISSING = new Set(["42P01", "42703", "PGRST204", "PGRST205"]);

/** Lớp này có đang ở chế độ "chỉ làm bài đo" không (chưa chạy 0018 thì không). */
export const isTestOnlyClass = cache(async (classId: string | null): Promise<boolean> => {
  if (!classId) return false;
  const { data, error } = await createAdminClient().from("classes").select("test_only").eq("id", classId).maybeSingle();
  if (error && !MISSING.has(error.code)) console.error("[F-Mood] Đọc chế độ chỉ làm bài đo lỗi", error);
  return data?.test_only === true;
});

// ───────────────────────── Học sinh ─────────────────────────

/** Bài đo đang mở cho học sinh này (chỉ đúng đề được giao ở mỗi lần đo), kèm đã nộp hay chưa. */
export async function testsForStudent(profile: Profile): Promise<{ survey: Survey; answered: boolean }[]> {
  const admin = createAdminClient();
  const surveys = (
    await readSurveys((cols) => admin.from("surveys").select(cols).eq("status", "open").eq("kind", "test").order("test_round"))
  ).filter((s) => s.kind === "test" && surveyVisibleTo(profile, s));
  if (!surveys.length) return [];
  const { data: done } = await admin
    .from("survey_responses")
    .select("survey_id")
    .eq("user_id", profile.id)
    .in(
      "survey_id",
      surveys.map((s) => s.id),
    );
  const answered = new Set((done ?? []).map((d) => d.survey_id as string));
  return surveys.map((survey) => ({ survey, answered: answered.has(survey.id) }));
}
