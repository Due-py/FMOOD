import "server-only";
import type { Profile } from "@/lib/auth";
import { practiceProgress, type ClassPracticeProgress } from "@/lib/class-practice-shared";
import { canSeeClass } from "@/lib/staff";
import { createAdminClient } from "@/lib/supabase/admin";

// TIẾN ĐỘ BÀI LUYỆN CỦA LỚP cho GVBM Wellbeing và cán bộ tư vấn tâm lý (Demo 3). Chỉ đọc trạng thái và kỹ năng của phiên luyện,
// không đọc câu trả lời, góp ý hay lời tập nói (cột answers / feedback / roleplay không được chọn).

export async function classPractice(profile: Profile, classId: string): Promise<ClassPracticeProgress | null> {
  if (!(await canSeeClass(profile, classId))) return null;
  const db = createAdminClient();
  const { data: students } = await db.from("profiles").select("id").eq("class_id", classId).eq("role", "student");
  const ids = (students ?? []).map((s) => s.id as string);
  if (!ids.length) return practiceProgress([], [], 0);
  const { data: sessions, error } = await db.from("practice_sessions").select("id, user_id, state, subskill, skill").in("user_id", ids);
  if (error) return null;
  const sessionIds = (sessions ?? []).map((s) => s.id as string);
  const { data: attempts } = sessionIds.length
    ? await db.from("practice_attempts").select("session_id, version").in("session_id", sessionIds).eq("version", 2)
    : { data: [] };
  return practiceProgress(
    (sessions ?? []).map((s) => ({
      session_id: s.id as string,
      user_id: s.user_id as string,
      state: s.state as string,
      subskill: (s.subskill as string | null) ?? null,
      skill: (s.skill as string | null) ?? null,
    })),
    (attempts ?? []).map((a) => ({ session_id: a.session_id as string, version: a.version as number })),
    ids.length,
  );
}
