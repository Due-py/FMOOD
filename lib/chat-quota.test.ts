// Giới hạn số tin mỗi ngày với trợ lý. Chạy: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { deletedRef, deletedTotal, isLimitReply, isOverLimit, limitReply, messagesLeft, quotaLine, WARN_LEFT } from "./chat-quota";

const on = { enabled: true, limit: 20 };

test("tin thứ 20 vẫn được trả lời, tin thứ 21 thì hết lượt", () => {
  assert.equal(isOverLimit(0, on), false);
  assert.equal(isOverLimit(19, on), false);
  assert.equal(isOverLimit(20, on), true);
  assert.equal(isOverLimit(35, on), true);
});

test("số tin còn lại không âm; admin tắt giới hạn thì không đếm và không chặn", () => {
  assert.equal(messagesLeft(3, on), 17);
  assert.equal(messagesLeft(50, on), 0);
  assert.equal(messagesLeft(50, { enabled: false, limit: 20 }), null);
  assert.equal(isOverLimit(50, { enabled: false, limit: 20 }), false);
});

test("chỉ báo khi còn ít tin; lúc hết thì nhắc nút Cần giúp vẫn mở", () => {
  assert.equal(quotaLine("Sóc", null), null);
  assert.equal(quotaLine("Sóc", WARN_LEFT + 1), null);
  assert.match(quotaLine("Sóc", WARN_LEFT) ?? "", /còn 5 tin với Sóc/);
  assert.match(quotaLine("Cú", 0) ?? "", /Cần giúp/);
});

test("câu soạn sẵn nói đúng tên, số tin, nút Cần giúp, và nhận ra lại được", () => {
  const text = limitReply("Kiến", 30);
  assert.match(text, /30 tin với Kiến/);
  assert.match(text, /Cần giúp/);
  assert.ok(isLimitReply(text));
  assert.ok(!isLimitReply("Hôm nay bạn đã làm được nhiều việc rồi."));
});

test("xóa cuộc trò chuyện không làm có thêm lượt: cộng số tin đã xóa, bỏ qua mã khác", () => {
  assert.equal(deletedTotal([deletedRef(7), deletedRef(3), null, "support:abc", "chat-xoa:x", "chat-xoa:-4"]), 10);
  assert.equal(deletedTotal([]), 0);
});
