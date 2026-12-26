import assert from "node:assert/strict";
import { test } from "node:test";
import {
  canHandleHelpRequest,
  composeNote,
  helpInboxScope,
  helpProgress,
  helpRequestSchema,
  partsOf,
  replySchema,
  replyTemplates,
} from "./help-requests-shared";

test("tài khoản GVCN cũ không có hộp lời nhờ, kể cả lời nhờ cũ gửi GVCN", () => {
  assert.equal(helpInboxScope("teacher", ["c1"]), null);
  assert.equal(canHandleHelpRequest("teacher", ["c1"], { to_role: "teacher", class_id: "c1" }), false);
});

test("cán bộ tư vấn tâm lý nhận lời nhờ gửi mình ở mọi lớp, và đọc thay lời nhờ cũ gửi GVCN", () => {
  assert.deepEqual(helpInboxScope("counselor", null), { toRoles: ["counselor", "teacher"], classIds: null });
  assert.equal(canHandleHelpRequest("counselor", null, { to_role: "counselor", class_id: "c9" }), true);
  assert.equal(canHandleHelpRequest("counselor", null, { to_role: "teacher", class_id: "c9" }), true);
});

test("admin đọc lời nhờ gửi cán bộ tư vấn tâm lý, không đọc lời nhờ cũ gửi riêng GVCN", () => {
  assert.deepEqual(helpInboxScope("admin", null), { toRoles: ["counselor"], classIds: null });
  assert.equal(canHandleHelpRequest("admin", null, { to_role: "counselor", class_id: "c9" }), true);
  assert.equal(canHandleHelpRequest("admin", null, { to_role: "teacher", class_id: "c9" }), false);
});

test("lời nhờ mới không gửi được cho GVCN; gửi được cho cán bộ tư vấn tâm lý và thầy cô Wellbeing", () => {
  const base = { when: "any", difficulty: "câu 3", tried: "", want: "giảng lại" };
  assert.equal(helpRequestSchema.safeParse({ ...base, toRole: "teacher" }).success, false);
  for (const toRole of ["counselor", "wellbeing"]) assert.equal(helpRequestSchema.safeParse({ ...base, toRole }).success, true, toRole);
});

test("lời nhờ 3 ý: phải có chỗ khó và điều muốn được giúp; đã thử thì không bắt buộc; mỗi ý tối đa 200 ký tự", () => {
  const base = { toRole: "counselor", when: "any", difficulty: "  em chưa hiểu câu 3  ", tried: "", want: "cô giảng lại giúp em" };
  const ok = helpRequestSchema.parse(base);
  assert.equal(ok.difficulty, "em chưa hiểu câu 3");
  assert.equal(ok.tried, null);
  assert.equal(ok.withBuddy, false);
  assert.equal(helpRequestSchema.parse({ ...base, withBuddy: true }).withBuddy, true);
  assert.equal(helpRequestSchema.safeParse({ ...base, difficulty: "" }).success, false);
  assert.equal(helpRequestSchema.safeParse({ ...base, want: " " }).success, false);
  assert.equal(helpRequestSchema.safeParse({ ...base, tried: "a".repeat(201) }).success, false);
  assert.equal(helpRequestSchema.safeParse({ ...base, toRole: "admin" }).success, false);
});

test("ghép 3 ý thành lời nhắn một ô (bản cũ) không quá 300 ký tự; lời nhờ cũ vẫn hiện được", () => {
  assert.equal(composeNote({ difficulty: "khó", tried: null, want: "giúp" }), "Em đang khó: khó\nEm muốn thầy cô giúp: giúp");
  assert.ok((composeNote({ difficulty: "a".repeat(200), tried: "b".repeat(200), want: "c".repeat(200) }) ?? "").length <= 300);
  assert.deepEqual(partsOf({ difficulty: null, tried: null, want: null, note: "lời cũ" }), [{ label: "Lời nhắn", text: "lời cũ" }]);
  assert.equal(partsOf({ difficulty: "khó", tried: null, want: "giúp", note: null }).length, 2);
});

test("trạng thái lời nhờ chỉ hiện khi sự kiện đã xảy ra thật: gửi ≠ đã xem ≠ đã trả lời", () => {
  const sent = helpProgress({ created_at: "2026-10-30T01:00:00Z", seen_at: null, replied_at: null, reply: null });
  assert.deepEqual(sent.map((p) => Boolean(p.at)), [true, false, false]);
  const seen = helpProgress({ created_at: "2026-10-30T01:00:00Z", seen_at: "2026-10-30T02:00:00Z", replied_at: null, reply: null });
  assert.deepEqual(seen.map((p) => Boolean(p.at)), [true, true, false]);
  // trả lời mà chưa ghi lúc xem (bản cũ): coi như đã xem
  const replied = helpProgress({ created_at: "2026-10-30T01:00:00Z", seen_at: null, replied_at: "2026-10-30T03:00:00Z", reply: "Cô gặp em nhé" });
  assert.deepEqual(replied.map((p) => Boolean(p.at)), [true, true, true]);
});

test("câu mẫu trả lời có sẵn, gọi học sinh là 'em', và lời đáp tối đa 300 ký tự", () => {
  const t = replyTemplates("counselor", "break");
  assert.ok(t.length >= 3);
  assert.ok(t.every((s) => s.length <= 300 && /\bem\b/i.test(s)));
  assert.ok(t[0].includes("giờ ra chơi"));
  assert.equal(replySchema.safeParse("  ").success, false);
  assert.equal(replySchema.safeParse("a".repeat(301)).success, false);
});

test("Demo 3: lời nhờ gửi GVBM Wellbeing chỉ GVBM của đúng lớp đọc; cán bộ tư vấn tâm lý, admin, GVCN cũ không đọc", () => {
  assert.deepEqual(helpInboxScope("wellbeing", ["c1"]), { toRoles: ["wellbeing"], classIds: ["c1"] });
  assert.equal(helpInboxScope("wellbeing", []), null);
  const req = { to_role: "wellbeing" as const, class_id: "c1" };
  assert.equal(canHandleHelpRequest("wellbeing", ["c1"], req), true);
  assert.equal(canHandleHelpRequest("wellbeing", ["c2"], req), false);
  assert.equal(canHandleHelpRequest("teacher", ["c1"], req), false);
  assert.equal(canHandleHelpRequest("counselor", null, req), false);
  assert.equal(canHandleHelpRequest("admin", null, req), false);
  // GVBM không đọc lời nhờ cũ gửi GVCN hay lời nhờ gửi cán bộ tư vấn tâm lý
  assert.equal(canHandleHelpRequest("wellbeing", ["c1"], { to_role: "teacher", class_id: "c1" }), false);
  assert.equal(canHandleHelpRequest("wellbeing", ["c1"], { to_role: "counselor", class_id: "c1" }), false);
});
