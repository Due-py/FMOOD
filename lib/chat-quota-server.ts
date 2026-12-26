import "server-only";
import { dayKey, startOfDayIso } from "@/lib/dates";
import { createAdminClient } from "@/lib/supabase/admin";
import { DELETED_PATTERN, deletedRef, deletedTotal } from "./chat-quota";

type Admin = ReturnType<typeof createAdminClient>;

/**
 * Số tin học sinh đã gửi trợ lý hôm nay (giờ Việt Nam), gồm cả tin trong cuộc trò chuyện đã xóa.
 * Đọc lỗi thì coi như 0: thà tốn thêm vài tin còn hơn chặn nhầm học sinh.
 */
export async function messagesUsedToday(userId: string): Promise<number> {
  const admin = createAdminClient();
  const day = dayKey();
  try {
    const [sent, deleted] = await Promise.all([
      admin
        .from("messages")
        .select("id, conversations!inner(user_id)", { count: "exact", head: true })
        .eq("conversations.user_id", userId)
        .eq("role", "user")
        .gte("created_at", startOfDayIso(day)),
      admin.from("support_activity").select("ref").eq("user_id", userId).eq("kind", "card_shown").eq("day", day).like("ref", DELETED_PATTERN),
    ]);
    return (sent.count ?? 0) + deletedTotal((deleted.data ?? []).map((r) => r.ref as string | null));
  } catch {
    return 0;
  }
}

/** Số tin học sinh gửi hôm nay trong một cuộc trò chuyện của chính mình (đếm trước khi xóa). */
export async function todayMessagesIn(admin: Admin, conversationId: string, userId: string): Promise<number> {
  const { count } = await admin
    .from("messages")
    .select("id, conversations!inner(user_id)", { count: "exact", head: true })
    .eq("conversation_id", conversationId)
    .eq("conversations.user_id", userId)
    .eq("role", "user")
    .gte("created_at", startOfDayIso(dayKey()));
  return count ?? 0;
}

/** Ghi số tin vừa bị xóa (chỉ con số, không có nội dung). Dùng loại "card_shown" có sẵn nên không cần migration. */
export async function recordDeleted(admin: Admin, userId: string, count: number) {
  if (count <= 0) return;
  const { error } = await admin.from("support_activity").insert({ user_id: userId, kind: "card_shown", ref: deletedRef(count), day: dayKey() });
  if (error) console.warn("[F-Mood] Ghi số tin đã xóa lỗi", error.message);
}
