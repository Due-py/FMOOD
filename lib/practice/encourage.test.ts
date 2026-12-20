import assert from "node:assert/strict";
import { test } from "node:test";
import { afterRevise, beforeRevise, changedFields } from "./encourage";

test("đếm ô đã sửa, bỏ qua khoảng trắng thừa", () => {
  assert.equal(changedFields({ a: "học bài", b: "ngủ sớm" }, { a: "học  bài ", b: "ngủ sớm hơn" }), 1);
  assert.equal(changedFields({ a: "x" }, { a: "x", b: "thêm ô mới" }), 1);
  assert.equal(changedFields({ a: "x" }, { a: "x" }), 0);
});

test("trước khi sửa: nhắc đúng điều làm tốt trong góp ý, chỉ cần sửa một chỗ", () => {
  const ai = beforeRevise({ kind: "ai", good: "Bạn gọi đúng tên cảm xúc lo.", fix: "…", question: "…" });
  assert.match(ai.text, /Điều bạn làm tốt: Bạn gọi đúng tên cảm xúc lo\./);
  assert.match(ai.text, /MỘT chỗ/);
  assert.match(beforeRevise({ kind: "criteria", criteria: ["a"] }).text, /MỘT chỗ/);
  assert.match(beforeRevise(null).text, /phần khó nhất/);
});

test("sau khi sửa: nói đúng số ô đã sửa; không có điểm, không so với bạn khác, không gọi em", () => {
  const done = afterRevise({ a: "1", b: "2" }, { a: "1 sửa", b: "2 sửa" });
  assert.match(done.text, /đã sửa 2 ô/);
  const same = afterRevise({ a: "1" }, { a: "1" });
  assert.match(same.text, /giữ nguyên/);
  for (const t of [done.text, same.text, beforeRevise(null).text]) {
    assert.doesNotMatch(t, /điểm|xếp hạng|giỏi hơn|bạn khác|\bem\b/i);
  }
});
