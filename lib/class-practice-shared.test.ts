import assert from "node:assert/strict";
import { test } from "node:test";
import { practiceProgress, type PracticeRow } from "./class-practice-shared";

const row = (user: string, state: string, subskill: string | null = "recognize_feelings_thoughts", id = `${user}-${state}`): PracticeRow => ({
  user_id: user,
  state,
  subskill,
  skill: null,
  session_id: id,
});

test("dưới 5 bạn bắt đầu luyện: không hiện số nào (không đoán ra được ai)", () => {
  const p = practiceProgress([row("a", "completed"), row("b", "in_progress"), row("c", "completed"), row("d", "completed")], [], 30);
  assert.equal(p.enough, false);
  assert.equal(p.started, null);
  assert.equal(p.completed, null);
  assert.equal(p.revised, null);
  assert.ok(p.byCasel.every((c) => c.started === null && c.completed === null));
});

test("đếm bạn chứ không đếm lượt; nhóm con dưới 5 bạn thì ẩn; phiên chưa bắt đầu không tính", () => {
  const rows = [
    ...["a", "b", "c", "d", "e"].map((u) => row(u, "completed")),
    row("a", "completed", "recognize_feelings_thoughts", "a-2"),
    row("f", "in_progress", "ask_for_help"),
    row("g", "not_started"),
  ];
  const p = practiceProgress(rows, [{ session_id: "a-completed", version: 2 }, { session_id: "b-completed", version: 1 }], 30);
  assert.equal(p.enough, true);
  assert.equal(p.started, 6);
  assert.equal(p.completed, 5);
  assert.equal(p.revised, null, "chỉ 1 bạn sửa bài lần 2: ẩn");
  const self = p.byCasel.find((c) => c.key === "self_awareness")!;
  assert.equal(self.started, 5);
  assert.equal(self.completed, 5);
  assert.ok(p.byCasel.filter((c) => c.key !== "self_awareness").every((c) => c.started === null));
});

test("không có tên, câu trả lời hay mã học sinh trong kết quả", () => {
  const rows = ["an", "binh", "chi", "dung", "em"].map((u) => row(u, "completed"));
  const text = JSON.stringify(practiceProgress(rows, [], 30));
  for (const u of ["an", "binh", "chi", "dung", "em"]) assert.ok(!text.includes(`"${u}"`), u);
});
