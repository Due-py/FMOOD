import assert from "node:assert/strict";
import { test } from "node:test";
import { alertForViewer, canHandleAlerts, canSeeAlerts, hideSmall, MIN_GROUP } from "./staff-privacy";

const alert = {
  id: "a1",
  excerpt: "đoạn tin nhắn của học sinh",
  reasons: ["lý do từ nội dung"],
  note: "ghi chú của cán bộ tư vấn tâm lý",
  nickname: "Mèo",
  status: "new" as const,
};

test("nhóm dưới 5 bạn thì ẩn", () => {
  assert.equal(MIN_GROUP, 5);
  assert.equal(hideSmall(4), null);
  assert.equal(hideSmall(5), 5);
  assert.equal(hideSmall(0), null);
});

test("tài khoản GVCN cũ không nhận được nội dung, lý do hay ghi chú của cảnh báo", () => {
  const seen = alertForViewer(alert, "teacher");
  assert.equal(seen.excerpt, null);
  assert.deepEqual(seen.reasons, []);
  assert.equal(seen.note, null);
  assert.equal(seen.contentHidden, true);
  assert.equal(seen.nickname, "Mèo");
});

test("cán bộ tư vấn tâm lý và admin đọc được đoạn đáng lo để xử lý", () => {
  for (const role of ["counselor", "admin"] as const) {
    const seen = alertForViewer(alert, role);
    assert.equal(seen.excerpt, alert.excerpt);
    assert.equal(seen.note, alert.note);
    assert.equal(seen.contentHidden, false);
  }
});

test("tài khoản GVCN cũ không thấy và không đổi được cảnh báo (vai trò bỏ từ 26/12)", () => {
  assert.equal(canSeeAlerts("teacher"), false);
  assert.equal(canHandleAlerts("teacher"), false);
});

test("cán bộ tư vấn tâm lý và admin xử lý cảnh báo", () => {
  assert.equal(canHandleAlerts("counselor"), true);
  assert.equal(canHandleAlerts("admin"), true);
});

test("GVBM Wellbeing (Demo 3): không thấy danh sách cảnh báo, không đọc nội dung, không xử lý", () => {
  assert.equal(canSeeAlerts("wellbeing"), false);
  assert.equal(canHandleAlerts("wellbeing"), false);
  const seen = alertForViewer(alert, "wellbeing");
  assert.equal(seen.excerpt, null);
  assert.deepEqual(seen.reasons, []);
  assert.equal(seen.note, null);
  assert.equal(seen.contentHidden, true);
  // chỉ cán bộ tư vấn tâm lý và admin thấy danh sách
  for (const role of ["counselor", "admin"] as const) assert.equal(canSeeAlerts(role), true, role);
  assert.equal(canSeeAlerts("student"), false);
});
