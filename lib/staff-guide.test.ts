import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultGrants, canOpenPage } from "./permissions-shared";
import { GUIDE_ROLES, ROLE_STEPS, SHARE_WITH_HOMEROOM, whoSeesWhat } from "./staff-guide";
import { alertForViewer } from "./staff-privacy";

test("bảng Ai thấy gì khớp với hàm chặn: chỉ phòng tham vấn và admin đọc nội dung cảnh báo; GVBM không thấy cảnh báo", () => {
  const rows = whoSeesWhat();
  const content = rows.find((r) => r.what.startsWith("Đoạn tin đáng lo"))!;
  const sample = { excerpt: "x", reasons: ["y"], note: "z" };
  for (const r of GUIDE_ROLES) {
    const reads = !alertForViewer(sample, r).contentHidden;
    assert.equal(content.see[r] === "Có", reads, r);
  }
  assert.equal(rows.find((r) => r.what === "Cảnh báo an toàn của lớp")!.see.wellbeing, "Không");
  for (const what of ["Tin nhắn học sinh trò chuyện với trợ lý", "Nhật ký, tâm trạng, bài luyện của từng em"]) {
    const row = rows.find((r) => r.what === what)!;
    assert.ok(GUIDE_ROLES.every((r) => row.see[r] === "Không"), what);
  }
});

test("mọi vai trò thầy cô có hướng dẫn; liên kết trong phần việc của mình mở được với quyền mặc định", () => {
  const g = defaultGrants();
  for (const role of GUIDE_ROLES) {
    assert.ok(ROLE_STEPS[role].length >= 4, role);
    assert.ok(canOpenPage(g, { role, rater: false }, "/staff/huong-dan"), `${role} mở được trang hướng dẫn`);
    for (const s of ROLE_STEPS[role]) {
      if (s.href && s.href !== "/staff") assert.ok(canOpenPage(g, { role, rater: false }, s.href), `${role}: ${s.href}`);
    }
  }
});

test("phần chia sẻ với GVCN không chia sẻ nguyên văn tin nhắn; có số khẩn cấp", () => {
  assert.ok(SHARE_WITH_HOMEROOM.keep.some((s) => s.includes("Nguyên văn tin nhắn")));
  assert.ok(!SHARE_WITH_HOMEROOM.share.some((s) => /nguyên văn|tin nhắn/i.test(s)));
  assert.match(SHARE_WITH_HOMEROOM.exception, /115/);
  assert.match(SHARE_WITH_HOMEROOM.exception, /111/);
});
