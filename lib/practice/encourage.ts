import type { Answers } from "./state";
import type { PracticeFeedback } from "./shared";

// BƯỚC KHÍCH LỆ KHI SỬA BÀI LUYỆN (Demo 3; góp ý chuyên gia 14/11 "thiếu bước khích lệ bài luyện"; tiêu chí B2, B3).
// Câu soạn sẵn, không gọi AI: không tốn thêm tiền, không làm chậm, và không bao giờ chấm điểm hay so sánh với bạn khác.

/** Số ô học sinh đã sửa ở lần 2 so với lần 1 (bỏ khoảng trắng thừa). */
export function changedFields(first: Answers, second: Answers): number {
  const norm = (s: string | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
  const keys = new Set([...Object.keys(first), ...Object.keys(second)]);
  return [...keys].filter((k) => norm(first[k]) !== norm(second[k])).length;
}

/** Lời khích lệ ngay trước khi sửa bài: nhắc điều đã làm tốt và chỉ cần sửa một chỗ. */
export function beforeRevise(feedback: PracticeFeedback | null): { title: string; text: string } {
  const good = feedback?.kind === "ai" && feedback.good.trim() ? feedback.good.trim().replace(/[.!…]+$/, "") : null;
  return {
    title: "Bạn đã đi được hơn nửa đường rồi 💪",
    text: good
      ? `Điều bạn làm tốt: ${good}. Giờ chỉ cần sửa MỘT chỗ theo “Điểm nên sửa”, không cần viết lại cả bài.`
      : "Bài lần 1 xong là bạn đã làm phần khó nhất. Giờ chỉ cần sửa MỘT chỗ theo các tiêu chí, không cần viết lại cả bài.",
  };
}

/** Lời khích lệ sau khi lưu bài lần 2. Không khen chung chung: nói đúng việc bạn ấy vừa làm. */
export function afterRevise(first: Answers, second: Answers): { title: string; text: string } {
  const n = changedFields(first, second);
  if (n === 0) {
    return {
      title: "Bạn đã đọc lại bài của mình 👀",
      text: "Lần này bạn giữ nguyên bài. Đọc lại bài cũng là một cách luyện; lúc nào thấy muốn đổi một chỗ thì quay lại sửa nhé.",
    };
  }
  return {
    title: "Bạn đã sửa bài sau góp ý 🎉",
    text: `Bạn đã sửa ${n} ô. Nhận góp ý rồi sửa lại là một kỹ năng thật sự, nhiều người lớn cũng thấy khó. Đặt hai bài cạnh nhau để tự so nhé.`,
  };
}
