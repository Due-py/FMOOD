import { CASEL, CASEL5, SUBSKILLS, type Casel } from "@/lib/sel/casel";
import { readSubskill } from "@/lib/sel/legacy";
import { hideSmall, MIN_GROUP } from "@/lib/staff-privacy";

// TIẾN ĐỘ BÀI LUYỆN CỦA LỚP (Demo 3, góp ý chuyên gia và vai trò GVBM Wellbeing).
// GVBM Wellbeing và cán bộ tư vấn tâm lý chỉ thấy số gộp: bao nhiêu bạn đã bắt đầu, đã hoàn thành, đã sửa bài sau góp ý,
// chia theo 5 năng lực CASEL. Không có tên, không có câu trả lời, không có bài của từng bạn.
// Mọi con số đếm BẠN (không đếm lượt) và nhóm dưới MIN_GROUP bạn thì ẩn, để không đoán ra được ai.

export type PracticeRow = { user_id: string; state: string; subskill: string | null; skill: string | null; session_id: string };
export type AttemptRow = { session_id: string; version: number };

export type ClassPracticeProgress = {
  totalStudents: number;
  /** đủ MIN_GROUP bạn đã bắt đầu thì mới hiện số */
  enough: boolean;
  started: number | null;
  completed: number | null;
  /** bạn đã sửa bài lần 2 sau góp ý (bước khích lệ) */
  revised: number | null;
  byCasel: { key: Casel; name: string; emoji: string; started: number | null; completed: number | null }[];
};

const CASEL_OF_SUBSKILL = new Map(SUBSKILLS.map((s) => [s.id, s.primary]));

function caselOf(row: PracticeRow): Casel | null {
  const id = readSubskill(row.subskill) ?? readSubskill(row.skill);
  return id ? (CASEL_OF_SUBSKILL.get(id) ?? null) : null;
}

/**
 * Gộp phiên luyện của các bạn trong lớp. rows chỉ gồm phiên của học sinh lớp này (máy chủ lọc trước).
 * "Bắt đầu" = có phiên không ở trạng thái Chưa bắt đầu; "Hoàn thành" = có phiên Hoàn thành.
 */
export function practiceProgress(rows: PracticeRow[], attempts: AttemptRow[], totalStudents: number): ClassPracticeProgress {
  const real = rows.filter((r) => r.state !== "not_started");
  const startedBy = new Set(real.map((r) => r.user_id));
  const completedBy = new Set(real.filter((r) => r.state === "completed").map((r) => r.user_id));
  const revisedSessions = new Set(attempts.filter((a) => a.version === 2).map((a) => a.session_id));
  const revisedBy = new Set(real.filter((r) => revisedSessions.has(r.session_id)).map((r) => r.user_id));
  const enough = startedBy.size >= MIN_GROUP;

  const byCasel = CASEL5.map((key) => {
    const mine = real.filter((r) => caselOf(r) === key);
    return {
      key,
      name: CASEL[key].name,
      emoji: CASEL[key].emoji,
      started: enough ? hideSmall(new Set(mine.map((r) => r.user_id)).size) : null,
      completed: enough ? hideSmall(new Set(mine.filter((r) => r.state === "completed").map((r) => r.user_id)).size) : null,
    };
  });

  return {
    totalStudents,
    enough,
    started: enough ? startedBy.size : null,
    completed: enough ? hideSmall(completedBy.size) : null,
    revised: enough ? hideSmall(revisedBy.size) : null,
    byCasel,
  };
}
