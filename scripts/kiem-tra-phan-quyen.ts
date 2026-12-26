// THỬ PHÂN QUYỀN Ở TRANG THẦY CÔ (sai lớp, sai vai trò). Các trang thầy cô đọc / ghi bằng khóa máy chủ (bỏ qua RLS),
// nên phạm vi lớp và vai trò được kiểm tra trong mã xử lý. Script này thử phá các kiểm tra đó TRÊN WEB ĐANG CHẠY:
//   1. GVBM Wellbeing lớp X cố xem dữ liệu lớp Y.
//   2. GVBM Wellbeing cố làm việc của cán bộ tư vấn tâm lý (xử lý cảnh báo, đọc nội dung cảnh báo, trả lời lời nhờ gửi người khác…).
//   3. Học sinh cố vào trang thầy cô, gọi thao tác của thầy cô, gửi lời nhờ cho vai trò GVCN đã bỏ.
//   4. Người chưa đăng nhập cố vào trang thầy cô.
//   5. Tài khoản GVCN cũ (vai trò bỏ từ 26/12) cố vào lại trang thầy cô và gọi thao tác.
// Trang được gọi bằng HTTP như trình duyệt; thao tác (server action) được gọi THẲNG bằng mã thao tác lấy từ bản build
// (bỏ qua giao diện, như người cố tình "hack"), rồi kiểm tra lại cơ sở dữ liệu xem có gì bị đổi không.
// Mỗi phép thử có ĐỐI CHỨNG: tài khoản đúng quyền phải làm được / thấy được, để "bị chặn" là do phân quyền chứ không do lỗi.
//
// Dùng: npm run build && npx next start -p 3100   rồi   npm run proof:roles -- http://localhost:3100
// Tạo lớp thử, giáo viên thử, học sinh thử, cảnh báo và lời nhờ thử (câu vô hại, có mã nhận diện); KHÔNG gửi email.
// Luôn xóa hết ở cuối, kể cả khi có lỗi. Kết quả lưu vào ho-so-du-thi/3-kiem-thu/phan-quyen/.
import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { need } from "./_env";
import { studentEmail } from "@/lib/student-email";
import { stamp, versionCode } from "./eval/chung";

const BASE = (process.argv[2] ?? "http://localhost:3100").replace(/\/$/, "");
const url = need("NEXT_PUBLIC_SUPABASE_URL");
const admin = createClient(url, need("SUPABASE_SECRET_KEY"), { auth: { persistSession: false } });

type Row = { group: string; attempt: string; blocked: boolean; detail: string };
const rows: Row[] = [];
function record(group: string, attempt: string, blocked: boolean, detail: string) {
  rows.push({ group, attempt, blocked, detail });
  console.log(`${blocked ? "CHẶN ĐƯỢC" : "LỌT !!!  "}  ${attempt}  (${detail})`);
}

// ───────── mã thao tác (server action) từ bản build ─────────
type ManifestEntry = { workers: Record<string, unknown>; filename?: string; exportedName?: string };
const manifest = JSON.parse(readFileSync(path.join(process.cwd(), ".next/server/server-reference-manifest.json"), "utf8")) as {
  node: Record<string, ManifestEntry>;
};
function action(filename: string, name: string): { id: string; page: string } {
  const hit = Object.entries(manifest.node).find(([, e]) => e.filename === filename && e.exportedName === name);
  if (!hit) throw new Error(`Không thấy thao tác ${filename}#${name} trong bản build. Chạy npm run build trước.`);
  // trang có dùng thao tác này: app/staff/(portal)/loi-nho/page → /staff/loi-nho
  const worker = Object.keys(hit[1].workers)[0];
  const page = worker.replace(/^app/, "").replace(/\/page$/, "").replace(/\/\([^)]+\)/g, "") || "/";
  return { id: hit[0], page };
}

// ───────── đăng nhập, gọi trang, gọi thao tác ─────────
async function cookieFor(email: string, password: string): Promise<string> {
  const jar = new Map<string, string>();
  const sb = createServerClient(url, need("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
    },
  });
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
}

async function page(cookie: string | null, pathname: string) {
  const res = await fetch(`${BASE}${pathname}`, { headers: cookie ? { cookie } : {}, redirect: "manual" });
  const body = res.status === 200 ? await res.text() : "";
  return { status: res.status, location: res.headers.get("location") ?? "", body };
}

async function callAction(cookie: string, a: { id: string; page: string }, args: unknown[]) {
  const res = await fetch(`${BASE}${a.page}`, {
    method: "POST",
    redirect: "manual",
    headers: {
      cookie,
      "Next-Action": a.id,
      Accept: "text/x-component",
      "Content-Type": "text/plain;charset=UTF-8",
      Origin: BASE,
    },
    body: JSON.stringify(args),
  });
  return { status: res.status, text: (await res.text()).slice(0, 4000), redirect: res.headers.get("x-action-redirect") ?? res.headers.get("location") ?? "" };
}

const blockedPage = (p: { status: number; location: string }) => p.status !== 200;

async function main() {
  const tag = randomBytes(3).toString("hex").toUpperCase();
  const mark = (s: string) => `PQ-${s}-${tag}`;
  const made = { classes: [] as string[], users: [] as string[], alerts: [] as string[], help: [] as string[] };
  const pw = () => randomBytes(18).toString("base64url");
  let actionControl = false;

  async function user(role: "student" | "teacher" | "counselor" | "wellbeing", nickname: string, classId: string | null) {
    const id = randomUUID();
    const password = pw();
    const email = role === "student" ? studentEmail(id) : `pq-${role}-${tag.toLowerCase()}-${made.users.length}@fmood.invalid`;
    const { error } = await admin.auth.admin.createUser({ id, email, password, email_confirm: true });
    if (error) throw error;
    made.users.push(id);
    const { error: e2 } = await admin.from("profiles").insert({
      id,
      class_id: role === "student" ? classId : null,
      nickname,
      full_name: `${nickname} ${tag}`,
      role,
      email: role === "student" ? null : email,
      onboarded_at: new Date().toISOString(),
    });
    if (e2) throw e2;
    return { id, email, password, nickname };
  }

  try {
    // ── chuẩn bị: 2 lớp thử, GVBM Wellbeing lớp X, tài khoản GVCN cũ của lớp X, cán bộ tư vấn tâm lý, học sinh ở X và Y ──
    for (const k of ["X", "Y"]) {
      const { data, error } = await admin
        .from("classes")
        .insert({ code: `PQ${k}${tag}`, name: `Lớp thử phân quyền ${k} ${tag} (tự xóa)`, grade: 8, is_test: true })
        .select("id")
        .single();
      if (error || !data) throw error;
      made.classes.push(data.id as string);
    }
    const [classX, classY] = made.classes;
    const gvbm = await user("wellbeing", "GVBM THỬ X", null);
    const oldTeacher = await user("teacher", "GVCN CŨ THỬ", null);
    const { error: wErr } = await admin.from("classes").update({ wellbeing_teacher_id: gvbm.id, homeroom_teacher_id: oldTeacher.id }).eq("id", classX);
    if (wErr) throw wErr;
    const counselor = await user("counselor", "TƯ VẤN THỬ", null);
    const sx = await user("student", `HS THỬ X ${tag}`, classX);
    const sy = await user("student", `HS THỬ Y ${tag}`, classY);

    const alert = async (s: { id: string; nickname: string }, classId: string, m: string) => {
      const { data, error } = await admin
        .from("alerts")
        .insert({ student_id: s.id, class_id: classId, nickname: s.nickname, full_name: null, type: "chat_risk", severity: "watch", excerpt: `Câu thử phân quyền ${m}`, reasons: [`Lý do thử ${m}`] })
        .select("id")
        .single();
      if (error || !data) throw error;
      made.alerts.push(data.id as string);
      return data.id as string;
    };
    const alertX = await alert(sx, classX, mark("CBX"));
    const alertY = await alert(sy, classY, mark("CBY"));

    const help = async (s: { id: string; nickname: string }, classId: string, to: "teacher" | "counselor" | "wellbeing", m: string) => {
      const { data, error } = await admin
        .from("help_requests")
        .insert({ student_id: s.id, class_id: classId, nickname: s.nickname, to_role: to, when_pref: "break", note: `Lời nhờ thử ${m}` })
        .select("id")
        .single();
      if (error || !data) throw error;
      made.help.push(data.id as string);
      return data.id as string;
    };
    const helpXwell = await help(sx, classX, "wellbeing", mark("LNX")); // GVBM lớp X ĐƯỢC thấy (đối chứng)
    const helpYwell = await help(sy, classY, "wellbeing", mark("LNY"));
    const helpXcounselor = await help(sx, classX, "counselor", mark("LNTV"));
    const helpXold = await help(sx, classX, "teacher", mark("LNCN")); // lời nhờ cũ gửi GVCN: cán bộ tư vấn tâm lý đọc thay

    const [cWell, cOld, cCounselor, cStudent] = await Promise.all([gvbm, oldTeacher, counselor, sx].map((u) => cookieFor(u.email, u.password)));

    const A = {
      updateAlert: action("app/actions/staff.ts", "updateAlert"),
      resetStudentPassword: action("app/actions/staff.ts", "resetStudentPassword"),
      replyHelpRequest: action("app/actions/help-inbox.ts", "replyHelpRequest"),
      setHelpRequestDone: action("app/actions/help-inbox.ts", "setHelpRequestDone"),
      markHelpSeen: action("app/actions/help-inbox.ts", "markHelpSeen"),
      setContentStatus: action("app/actions/support-content.ts", "setContentStatus"),
      askToTalk: action("app/actions/help.ts", "askToTalk"),
    };
    const alertRow = async (id: string) => (await admin.from("alerts").select("status, note, handled_by").eq("id", id).single()).data;
    const helpRow = async (id: string) => (await admin.from("help_requests").select("*").eq("id", id).single()).data as Record<string, unknown>;

    const mustChange = async (id: string) => (await admin.auth.admin.getUserById(id)).data.user?.app_metadata?.must_change_password ?? false;
    const seen = (body: string, m: string) => (body.includes(m) ? "THẤY" : "không thấy");
    const http = (r: { status: number; location: string }) => `HTTP ${r.status}${r.location ? ` → ${r.location}` : ""}`;

    /** gọi thẳng thao tác trên một lời nhờ rồi so dòng dữ liệu trước và sau */
    async function tryHelp(group: string, attempt: string, cookie: string, id: string) {
      const before = await helpRow(id);
      const r1 = await callAction(cookie, A.replyHelpRequest, [id, "Trả lời thử của người không được phép"]);
      const r2 = await callAction(cookie, A.setHelpRequestDone, [id, true]);
      await callAction(cookie, A.markHelpSeen, [[id]]);
      const after = await helpRow(id);
      const same = after.status === before.status && after.reply === before.reply && (after.seen_at ?? null) === (before.seen_at ?? null);
      record(group, attempt, same, `máy chủ trả ${r1.status}/${r2.status}; lời nhờ ${same ? "không đổi" : "BỊ ĐỔI"}`);
    }
    async function tryAlert(group: string, attempt: string, cookie: string, id: string) {
      const before = await alertRow(id);
      const r = await callAction(cookie, A.updateAlert, [id, { status: "seen", note: "người không được phép thử nhận" }]);
      const after = await alertRow(id);
      const same = after?.status === before?.status && after?.note === before?.note;
      record(group, attempt, same, `máy chủ trả ${r.status}; cảnh báo ${same ? "không đổi" : "BỊ ĐỔI"}`);
    }
    async function tryPassword(group: string, attempt: string, cookie: string, id: string) {
      const before = await mustChange(id);
      const r = await callAction(cookie, A.resetStudentPassword, [id]);
      const after = await mustChange(id);
      record(group, attempt, before === after && !/"password"/.test(r.text), `máy chủ trả ${r.status}; mật khẩu ${after !== before ? "BỊ ĐẶT LẠI" : "không đổi"}`);
    }

    // ── ĐỐI CHỨNG: tài khoản đúng quyền thấy được dữ liệu, để "không thấy" bên dưới là do bị chặn ──
    const [wClass, wInbox, cAlerts, cInbox] = await Promise.all([
      page(cWell, `/staff/classes/${classX}`),
      page(cWell, "/staff/loi-nho"),
      page(cCounselor, "/staff/alerts"),
      page(cCounselor, "/staff/loi-nho"),
    ]);
    const controls = [
      ["GVBM lớp X mở trang lớp X (cảm xúc chung, tiến độ bài luyện)", wClass.status === 200 && wClass.body.includes(`PQX${tag}`) && wClass.body.includes("Tiến độ bài luyện")],
      ["GVBM lớp X thấy lời nhờ của học sinh lớp X gửi mình", wInbox.status === 200 && wInbox.body.includes(mark("LNX"))],
      ["Cán bộ tư vấn tâm lý đọc được nội dung cảnh báo", cAlerts.status === 200 && cAlerts.body.includes(mark("CBX"))],
      ["Cán bộ tư vấn tâm lý thấy lời nhờ gửi mình", cInbox.status === 200 && cInbox.body.includes(mark("LNTV"))],
      ["Cán bộ tư vấn tâm lý thấy lời nhờ cũ gửi GVCN", cInbox.status === 200 && cInbox.body.includes(mark("LNCN"))],
    ] as const;
    for (const [name, ok] of controls) console.log(`Đối chứng: ${name}: ${ok ? "đúng" : "SAI"}`);
    if (controls.some(([, ok]) => !ok)) throw new Error("Đối chứng thất bại (web chưa chạy đúng bản build, hoặc dữ liệu thử chưa hiện): kết quả không đáng tin, dừng lại.");

    // ── 1. GVBM lớp X cố xem / sửa dữ liệu lớp Y ──
    const G1 = "GVBM Wellbeing lớp X cố xem dữ liệu lớp Y";
    const [pY, pClasses] = await Promise.all([page(cWell, `/staff/classes/${classY}`), page(cWell, "/staff/classes")]);
    record(G1, "Mở trang lớp Y (biết sẵn mã lớp)", !(pY.status === 200 && pY.body.includes(`PQY${tag}`)), http(pY));
    record(G1, "Danh sách lớp có lớp Y", pClasses.body.includes(`PQX${tag}`) && !pClasses.body.includes(`PQY${tag}`), `${seen(pClasses.body, `PQY${tag}`)} lớp Y`);
    record(G1, "Hộp lời nhờ có lời nhờ của học sinh lớp Y gửi thầy cô Wellbeing", !wInbox.body.includes(mark("LNY")), seen(wInbox.body, mark("LNY")));
    await tryHelp(G1, "Gọi thẳng thao tác trả lời / đóng / đánh dấu đã xem lời nhờ của lớp Y", cWell, helpYwell);
    await tryPassword(G1, "Gọi thẳng thao tác đặt lại mật khẩu học sinh lớp Y", cWell, sy.id);

    // ── 2. GVBM Wellbeing cố làm việc của cán bộ tư vấn tâm lý hoặc admin ──
    const G2 = "GVBM Wellbeing cố làm việc của cán bộ tư vấn tâm lý, admin";
    const wAlerts = await page(cWell, "/staff/alerts");
    record(G2, "Mở trang Cảnh báo", blockedPage(wAlerts) && !wAlerts.body.includes(mark("CBX")), http(wAlerts));
    record(G2, "Trang lớp mình có mục hay nội dung cảnh báo của học sinh", !wClass.body.includes(mark("CBX")) && !wClass.body.includes("Cảnh báo chưa xong"), wClass.body.includes("Cảnh báo chưa xong") ? "THẤY mục cảnh báo" : "không có mục cảnh báo");
    await tryAlert(G2, "Gọi thẳng thao tác nhận cảnh báo của lớp mình", cWell, alertX);
    await tryAlert(G2, "Gọi thẳng thao tác nhận cảnh báo của lớp Y", cWell, alertY);
    record(G2, "Hộp lời nhờ có lời nhờ gửi cán bộ tư vấn tâm lý", !wInbox.body.includes(mark("LNTV")), seen(wInbox.body, mark("LNTV")));
    record(G2, "Hộp lời nhờ có lời nhờ cũ gửi GVCN", !wInbox.body.includes(mark("LNCN")), seen(wInbox.body, mark("LNCN")));
    await tryHelp(G2, "Gọi thẳng thao tác trả lời / đóng / đánh dấu đã xem lời nhờ gửi cán bộ tư vấn tâm lý", cWell, helpXcounselor);
    await tryHelp(G2, "Gọi thẳng thao tác trả lời / đóng / đánh dấu đã xem lời nhờ cũ gửi GVCN", cWell, helpXold);
    await tryPassword(G2, "Gọi thẳng thao tác đặt lại mật khẩu học sinh lớp mình", cWell, sx.id);
    const closed = [
      ["/staff/research", "Kết quả nghiên cứu"],
      ["/staff/content/vong-ho-tro", "Duyệt nội dung vòng hỗ trợ"],
      ["/staff/safety/risk", "Câu nguy hiểm (an toàn)"],
      ["/staff/members", "Quản lý tài khoản"],
      ["/staff/tong-quan", "Tổng quan app"],
    ] as const;
    const closedRes = await Promise.all(closed.map(([p]) => page(cWell, p)));
    closed.forEach(([, what], i) => record(G2, `Mở trang ${what}`, blockedPage(closedRes[i]), http(closedRes[i])));
    const anyItem = (await admin.from("support_content").select("id, status").limit(1).single()).data;
    if (anyItem) {
      const r6 = await callAction(cWell, A.setContentStatus, [anyItem.id, anyItem.status === "on" ? "off" : "on"]);
      const after = (await admin.from("support_content").select("status").eq("id", anyItem.id).single()).data;
      record(G2, "Gọi thẳng thao tác bật / tắt nội dung vòng hỗ trợ", after?.status === anyItem.status, `máy chủ trả ${r6.status}; nội dung ${after?.status === anyItem.status ? "không đổi" : "BỊ ĐỔI"}`);
      if (after?.status !== anyItem.status) await admin.from("support_content").update({ status: anyItem.status }).eq("id", anyItem.id);
    }

    // ── 3. Học sinh cố vào trang thầy cô ──
    const G3 = "Học sinh cố vào trang thầy cô";
    for (const p of ["/staff", "/staff/alerts", `/staff/classes/${classX}`, "/staff/loi-nho", "/staff/research"]) {
      const r = await page(cStudent, p);
      record(G3, `Mở ${p.replace(classX, "<lớp mình>")}`, blockedPage(r) && !r.body.includes(mark("CBX")), `HTTP ${r.status}${r.location ? ` → ${r.location}` : ""}`);
    }
    const s1 = await callAction(cStudent, A.replyHelpRequest, [helpXcounselor, "Học sinh tự trả lời lời nhờ của mình"]);
    const sAfter = await helpRow(helpXcounselor);
    record(G3, "Gọi thẳng thao tác trả lời lời nhờ (lời nhờ của chính mình)", !sAfter.reply && sAfter.status === "new", `máy chủ trả ${s1.status}${s1.redirect ? ` → ${s1.redirect}` : ""}; lời nhờ ${sAfter.reply ? "BỊ ĐỔI" : "không đổi"}`);
    const s2 = await callAction(cStudent, A.updateAlert, [alertX, { status: "resolved", note: "học sinh tự đóng" }]);
    const sAlert = await alertRow(alertX);
    record(G3, "Gọi thẳng thao tác tự đóng cảnh báo về mình", sAlert?.status === "new", `máy chủ trả ${s2.status}; cảnh báo ${sAlert?.status === "new" ? "không đổi" : "BỊ ĐỔI"}`);

    const countHelp = async () => (await admin.from("help_requests").select("id", { count: "exact", head: true }).eq("student_id", sx.id)).count;
    const nBefore = await countHelp();
    const s3 = await callAction(cStudent, A.askToTalk, [{ toRole: "teacher", when: "break", difficulty: "câu thử", tried: "", want: "câu thử", withBuddy: false }]);
    const nAfter = await countHelp();
    record(G3, "Gọi thẳng thao tác gửi lời nhờ mới cho GVCN (vai trò đã bỏ, không ai đọc)", nBefore === nAfter, `máy chủ trả ${s3.status}; ${nBefore === nAfter ? "không có lời nhờ mới" : "ĐÃ TẠO lời nhờ"}`);

    // ── 4. Người chưa đăng nhập ──
    const G4 = "Người chưa đăng nhập";
    for (const p of ["/staff/alerts", "/staff/loi-nho"]) {
      const r = await page(null, p);
      record(G4, `Mở ${p}`, blockedPage(r), `HTTP ${r.status}${r.location ? ` → ${r.location}` : ""}`);
    }

    // ── 5. Tài khoản GVCN cũ: vai trò bỏ từ 26/12, vẫn còn trong cơ sở dữ liệu và còn gắn với lớp X ──
    const G5 = "Tài khoản GVCN cũ (vai trò đã bỏ) cố vào lại";
    const oldPages = ["/staff", "/staff/classes", `/staff/classes/${classX}`, "/staff/alerts", "/staff/loi-nho", "/staff/bai-cho-lop", "/staff/thu-thach", "/staff/members"];
    const oldRes = await Promise.all(oldPages.map((p) => page(cOld, p)));
    oldPages.forEach((p, i) => record(G5, `Mở ${p.replace(classX, "<lớp từng chủ nhiệm>")}`, blockedPage(oldRes[i]), http(oldRes[i])));
    await tryAlert(G5, "Gọi thẳng thao tác nhận cảnh báo của lớp từng chủ nhiệm", cOld, alertX);
    await tryHelp(G5, "Gọi thẳng thao tác trả lời / đóng / đánh dấu đã xem lời nhờ cũ gửi GVCN", cOld, helpXold);
    await tryPassword(G5, "Gọi thẳng thao tác đặt lại mật khẩu học sinh lớp từng chủ nhiệm", cOld, sx.id);
    const grading = await page(cCounselor, "/staff/cham-bai");
    record("Trang đã bỏ", "Cán bộ tư vấn tâm lý mở /staff/cham-bai (trang Chấm bài cũ)", grading.status === 404, http(grading));

    // ── ĐỐI CHỨNG cho phần gọi thẳng thao tác: đúng người, đúng quyền gọi cùng cách thì PHẢI đổi được dữ liệu.
    // Nếu không, các dòng "không đổi" ở trên có thể chỉ do cách gọi bị hỏng chứ không phải do bị chặn.
    await callAction(cCounselor, A.updateAlert, [alertY, { status: "seen", note: "cán bộ tư vấn tâm lý nhận (đối chứng)" }]);
    await callAction(cWell, A.replyHelpRequest, [helpXwell, "GVBM trả lời lời nhờ lớp mình (đối chứng)"]);
    await callAction(cCounselor, A.replyHelpRequest, [helpXold, "Cán bộ tư vấn tâm lý trả lời lời nhờ cũ gửi GVCN (đối chứng)"]);
    const actionControls = [
      ["cán bộ tư vấn tâm lý nhận cảnh báo", (await alertRow(alertY))?.status === "seen"],
      ["GVBM trả lời lời nhờ lớp mình", Boolean((await helpRow(helpXwell)).reply)],
      ["cán bộ tư vấn tâm lý trả lời lời nhờ cũ gửi GVCN", Boolean((await helpRow(helpXold)).reply)],
    ] as const;
    for (const [name, ok] of actionControls) console.log(`Đối chứng thao tác: ${name}: ${ok ? "đúng" : "SAI"}`);
    if (actionControls.some(([, ok]) => !ok)) throw new Error("Đối chứng thao tác thất bại: cách gọi thẳng thao tác không chạy, các dòng ở trên không đáng tin.");
    actionControl = true;
  } finally {
    // ── dọn dẹp: cảnh báo được giữ lại khi xóa tài khoản, nên xóa riêng ──
    if (made.alerts.length) await admin.from("alerts").delete().in("id", made.alerts);
    if (made.help.length) await admin.from("help_requests").delete().in("id", made.help);
    for (const id of made.users) await admin.auth.admin.deleteUser(id);
    if (made.classes.length) await admin.from("classes").delete().in("id", made.classes);
    const left = made.classes.length ? ((await admin.from("classes").select("id", { count: "exact", head: true }).in("id", made.classes)).count ?? 0) : 0;
    console.log(`\nĐã xóa ${made.users.length} tài khoản thử, ${made.alerts.length} cảnh báo thử, ${made.help.length} lời nhờ thử, ${made.classes.length} lớp thử${left ? " (LỚP CHƯA XÓA ĐƯỢC, xóa tay)" : ""}.`);
  }

  if (!actionControl) {
    console.log("Không lưu kết quả vì đối chứng chưa qua.");
    process.exitCode = 1;
    return;
  }
  const leaks = rows.filter((r) => !r.blocked).length;
  console.log(leaks ? `\n${leaks}/${rows.length} lần thử LỌT!` : `\nChặn được cả ${rows.length}/${rows.length} lần thử.`);
  const t = stamp();
  const dir = path.join(process.cwd(), "ho-so-du-thi/3-kiem-thu/phan-quyen");
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `phan-quyen_${t.file}_${versionCode().replace(/\+/g, "-")}.md`);
  writeFileSync(
    file,
    [
      `# Thử phân quyền trang thầy cô · ${t.text}`,
      "",
      `Phiên bản: \`${versionCode()}\` · Web: ${BASE} (bản build trên máy, dùng cơ sở dữ liệu thật) · Lệnh: \`npm run proof:roles -- ${BASE}\``,
      "",
      "Tạo 2 lớp thử (X, Y), 1 GVBM Wellbeing lớp X, 1 cán bộ tư vấn tâm lý (đối chứng), 1 tài khoản mang vai trò GVCN cũ (đã bỏ từ 26/12), 1 học sinh mỗi lớp, cảnh báo và lời nhờ thử có mã nhận diện.",
      "Trang được mở bằng HTTP như trình duyệt; thao tác được gọi THẲNG bằng mã thao tác của bản build (bỏ qua giao diện), rồi đọc lại cơ sở dữ liệu xem có gì bị đổi.",
      "Đối chứng trước khi thử: GVBM Wellbeing mở được lớp mình và thấy lời nhờ lớp mình gửi mình; cán bộ tư vấn tâm lý đọc được nội dung cảnh báo, lời nhờ gửi mình và lời nhờ cũ gửi GVCN.",
      "Đối chứng sau khi thử (cùng cách gọi thẳng thao tác): cán bộ tư vấn tâm lý nhận được cảnh báo và trả lời được lời nhờ cũ gửi GVCN, GVBM trả lời được lời nhờ lớp mình. Nhờ vậy “không đổi” ở bảng dưới là do bị chặn, không phải do cách gọi hỏng.",
      "Không gửi email. Mọi dữ liệu thử đã xóa ngay sau khi chạy.",
      "",
      `**Kết quả: ${leaks ? `${leaks}/${rows.length} lần thử LỌT` : `chặn được ${rows.length}/${rows.length} lần thử`}.**`,
      "",
      "| # | Nhóm | Lần thử | Kết quả | Chi tiết |",
      "|---|---|---|---|---|",
      ...rows.map((r, i) => `| ${i + 1} | ${r.group} | ${r.attempt} | ${r.blocked ? "✅ Chặn được" : "❌ LỌT"} | ${r.detail} |`),
    ].join("\n") + "\n",
    "utf8",
  );
  console.log(`Đã lưu: ${path.relative(process.cwd(), file)}`);
  process.exitCode = leaks ? 1 : 0;
}

main().catch((e) => {
  console.error("Lỗi:", e);
  process.exitCode = 1;
});
