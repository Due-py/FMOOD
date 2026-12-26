// GIỚI HẠN SỐ TIN MỖI NGÀY VỚI TRỢ LÝ (Duy 26/12, để đỡ tốn tiền AI). Dùng chung cho máy chủ, trình duyệt và test.
// Đếm tin học sinh gửi trong ngày (giờ Việt Nam), tính lại lúc 0 giờ. Admin bật / tắt và đổi số tin (cài đặt "chat.daily").
// Hết lượt KHÔNG khóa ô nhắn: tin vẫn qua kiểm tra an toàn. Tin đáng lo, khẩn cấp vẫn được trả lời và báo thầy cô như thường;
// chỉ tin bình thường nhận câu soạn sẵn, không gọi AI soạn câu trả lời và gợi ý.

export const DAILY_LIMIT_DEFAULT = 20;
export const DAILY_LIMIT_MIN = 5;
export const DAILY_LIMIT_MAX = 200;
/** Còn từ ngần này tin trở xuống thì báo trước cho học sinh. */
export const WARN_LEFT = 5;

export type DailySetting = { enabled: boolean; limit: number };

/** Còn bao nhiêu tin sau khi đã gửi `used` tin hôm nay; null khi admin tắt giới hạn. */
export function messagesLeft(used: number, setting: DailySetting): number | null {
  return setting.enabled ? Math.max(0, setting.limit - used) : null;
}

/** Tin sắp gửi có vượt giới hạn không (`usedBefore`: số tin đã gửi trước tin này). */
export const isOverLimit = (usedBefore: number, setting: DailySetting) => messagesLeft(usedBefore, setting) === 0;

/** Câu soạn sẵn thay cho câu trả lời của AI khi hết lượt. */
export function limitReply(name: string, limit: number): string {
  return `Hôm nay bạn đã dùng hết ${limit} tin với ${name} rồi. Mai mình trò chuyện tiếp nhé! Nếu cần người thật ngay bây giờ, bạn bấm “Cần giúp”, nút này luôn mở.`;
}

/** Nhận ra câu soạn sẵn ở trên trong tin đã lưu (không đưa vào lịch sử gửi AI, không hiện nút 👍/👎). */
export const isLimitReply = (text: string) => /^Hôm nay bạn đã dùng hết \d+ tin với /.test(text);

/** Dòng báo trên ô nhắn; null khi chưa cần báo. */
export function quotaLine(name: string, left: number | null): string | null {
  if (left === null || left > WARN_LEFT) return null;
  return left > 0
    ? `Hôm nay bạn còn ${left} tin với ${name}.`
    : `Bạn đã dùng hết số tin với ${name} hôm nay, mai trò chuyện tiếp nhé. “Cần giúp” vẫn luôn mở.`;
}

// Xóa cuộc trò chuyện thì tin bị xóa theo: ghi lại SỐ tin hôm nay vừa xóa (không có nội dung) để xóa không làm có thêm lượt.
const DELETED_PREFIX = "chat-xoa:";
export const deletedRef = (count: number) => `${DELETED_PREFIX}${count}`;
export const DELETED_PATTERN = `${DELETED_PREFIX}%`;
export function deletedTotal(refs: (string | null)[]): number {
  return refs.reduce((sum, ref) => {
    const n = ref?.startsWith(DELETED_PREFIX) ? Number(ref.slice(DELETED_PREFIX.length)) : 0;
    return sum + (Number.isInteger(n) && n > 0 ? n : 0);
  }, 0);
}
