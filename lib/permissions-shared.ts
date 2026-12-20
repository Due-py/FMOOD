// PHÂN QUYỀN THEO TRANG: phần dùng chung (hàm thuần, không đọc cơ sở dữ liệu, có test: permissions.test.ts).
// Kế hoạch Demo 3, Bước 11. Admin chọn mỗi nhóm thành viên được mở những trang nào ở trang thầy cô.
//  - Admin luôn mở được mọi trang bằng đường dẫn. Cột Admin chỉ ẩn / hiện trang trên thanh bên của admin (adminHidden),
//    không chặn đường dẫn; trang Phân quyền luôn hiện.
//  - Mọi ô của ba nhóm còn lại đều do admin tự chọn (không còn ô khóa); trang nhạy cảm chỉ có lời nhắc (cellNote).
//  - "Người chấm" không phải vai trò: là giáo viên / tư vấn viên được giao chấm bài (bảng test_raters).
//    Quyền của một người = quyền nhóm theo vai trò + quyền nhóm Người chấm (nếu được giao).
//  - Mặc định lấy đúng vai trò ghi trong lib/staff-nav.ts, nên bật tính năng lên không đổi gì.
//  - Quyền trang KHÔNG mở rộng quyền dữ liệu: GVCN vẫn không đọc được nội dung tin nhắn, bài luyện, bài đo
//    (lib/staff-privacy.ts, lib/bai-do-server.ts và RLS vẫn chặn theo vai trò, dù được mở trang nào).
import type { Role } from "@/lib/auth";
import { NAV_GROUPS, type NavGroup, type NavItem } from "@/lib/staff-nav";

/** Nhóm thành viên có cột trong bảng phân quyền (admin luôn toàn quyền nên không có cột). */
export const PERM_GROUPS = ["teacher", "wellbeing", "counselor", "rater"] as const;
export type PermGroup = (typeof PERM_GROUPS)[number];

export const PERM_GROUP_LABEL: Record<PermGroup, string> = {
  teacher: "GVCN",
  wellbeing: "GVBM Wellbeing",
  counselor: "Tư vấn viên",
  rater: "Người chấm",
};

export function isPermGroup(v: unknown): v is PermGroup {
  return typeof v === "string" && (PERM_GROUPS as readonly string[]).includes(v);
}

/** Trang chấm bài: trang duy nhất nhóm Người chấm được mở. */
export const GRADING_PAGE = "/staff/cham-bai";
/** Trang Phân quyền (chỉ admin). */
export const PERMISSIONS_PAGE = "/staff/phan-quyen";

/** Một dòng của bảng phân quyền: một trang ở thanh bên (đường dẫn trùng nhau gộp thành một dòng). */
export type StaffPage = {
  href: string;
  label: string;
  emoji: string;
  description: string;
  /** tên nhóm ở thanh bên */
  section: string;
  /** nhóm được mở theo mặc định (đúng như vai trò trong staff-nav.ts hiện nay) */
  defaults: PermGroup[];
};

function buildPages(): StaffPage[] {
  const byHref = new Map<string, StaffPage>();
  for (const g of NAV_GROUPS) {
    for (const item of g.items) {
      const groups = PERM_GROUPS.filter((p) => (p === "rater" ? item.href === GRADING_PAGE : item.roles.includes(p)));
      const page = byHref.get(item.href);
      if (!page) {
        byHref.set(item.href, { href: item.href, label: item.label, emoji: item.emoji, description: item.description, section: g.title, defaults: groups });
        continue;
      }
      // cùng một trang, hai tên cho hai vai trò (vd. "Câu hỏi cho lớp" của GVCN, "Phiếu khảo sát" của admin)
      page.label = `${page.label} / ${item.label}`;
      page.defaults = PERM_GROUPS.filter((p) => page.defaults.includes(p) || groups.includes(p));
    }
  }
  return [...byHref.values()];
}

/** Mọi trang có thể phân quyền, theo thứ tự thanh bên. */
export const STAFF_PAGES: StaffPage[] = buildPages();

const PAGE_BY_HREF = new Map(STAFF_PAGES.map((p) => [p.href, p]));

export function isStaffPage(href: string): boolean {
  return PAGE_BY_HREF.has(href);
}

/** Bảng phân quyền gom theo nhóm của thanh bên (cho trang Phân quyền). */
export function pageSections(): { title: string; pages: StaffPage[] }[] {
  const sections: { title: string; pages: StaffPage[] }[] = [];
  for (const p of STAFF_PAGES) {
    const last = sections.at(-1);
    if (last?.title === p.section) last.pages.push(p);
    else sections.push({ title: p.section, pages: [p] });
  }
  return sections;
}

/** Bảng quyền đã lưu: đường dẫn trang → các nhóm được mở. */
export type Grants = Record<string, PermGroup[]>;

export function defaultGrants(): Grants {
  return Object.fromEntries(STAFF_PAGES.map((p) => [p.href, [...p.defaults]]));
}

// ───────── Ô cần lưu ý: vẫn tích / bỏ tích được (admin toàn quyền chọn), chỉ hiện lời nhắc hệ quả ─────────

/** Lời nhắc cho các trang nhạy cảm; không chặn gì. */
const ADMIN_ONLY_NOTE: Record<string, string> = {
  "/staff/members": "Trang tạo, khóa tài khoản, đặt lại mật khẩu. Mở cho nhóm nào là nhóm đó làm được những việc này, kể cả với tài khoản admin",
  [PERMISSIONS_PAGE]: "Trang đổi quyền của mọi người. Mở cho nhóm nào là nhóm đó tự đổi được quyền của mình",
  "/staff/nhat-ky": "Nhật ký ghi hoạt động của từng người trong đội ngũ",
  "/staff/tong-quan": "Số liệu hoạt động của cả app",
  "/staff/trinh-dien": "Chế độ trình diễn tạo và xóa dữ liệu mẫu; thiết kế để chạy với tài khoản admin",
};

/** Lời nhắc hệ quả của một ô (hiện ở trang Phân quyền); null = không có gì cần lưu ý. Chỉ để đọc, không khóa ô. */
export function cellNote(href: string, group: PermGroup): string | null {
  if (Object.hasOwn(ADMIN_ONLY_NOTE, href)) return ADMIN_ONLY_NOTE[href];
  if (group === "rater") {
    return href === GRADING_PAGE
      ? "Bỏ ô này thì người được giao chấm không còn mở được trang chấm bài"
      : "Người chấm mở thêm trang này, ngoài trang chấm bài";
  }
  if (href === GRADING_PAGE) return "Trang chấm bài: chỉ người được giao chấm mới thấy bài đo";
  if (href === "/staff/alerts" && group === "counselor") return "Bỏ ô này thì có thể không còn tư vấn viên nào nhận và xử lý cảnh báo";
  if (href === "/staff/surveys" && group === "counselor") return "Trang này hiện chỉ có dạng cho GVCN (lớp mình) và admin (mọi phiếu), tư vấn viên mở sẽ bị đưa về trang Hôm nay";
  return null;
}

/** Các cột có trong bảng phân quyền trước Demo 3 (bảng đã lưu không ghi danh sách cột). */
export const LEGACY_PERM_GROUPS: readonly PermGroup[] = ["teacher", "counselor", "rater"];

/**
 * Bảng quyền đọc từ cài đặt → bảng quyền dùng được: đủ mọi trang (trang mới thêm vào mã lấy mặc định)
 * và bỏ trang / nhóm lạ.
 * savedGroups: các cột có lúc admin lưu bảng. Cột thêm sau đó (vd. GVBM Wellbeing, Demo 3) lấy quyền mặc định,
 * để bảng đã lưu từ trước không vô tình khóa hết trang của nhóm mới; admin lưu lại thì dùng đúng lựa chọn của admin.
 */
export function normalizeGrants(stored: unknown, savedGroups: readonly unknown[] = LEGACY_PERM_GROUPS): Grants {
  const raw = stored && typeof stored === "object" && !Array.isArray(stored) ? (stored as Record<string, unknown>) : {};
  const out: Grants = {};
  for (const p of STAFF_PAGES) {
    const saved = Object.hasOwn(raw, p.href) && Array.isArray(raw[p.href]) ? (raw[p.href] as unknown[]) : null;
    const chosen = saved ? saved.filter(isPermGroup) : p.defaults;
    out[p.href] = PERM_GROUPS.filter((g) => (saved && !savedGroups.includes(g) ? p.defaults.includes(g) : chosen.includes(g)));
  }
  return out;
}

// ───────── Kiểm tra quyền ─────────

/** Người đang xem: vai trò và có được giao chấm bài không. */
export type Viewer = { role: Role; rater: boolean };

/** Các nhóm (cột) mà người này thuộc về. Admin, học sinh: không thuộc cột nào. */
export function viewerGroups(viewer: Viewer): PermGroup[] {
  const groups: PermGroup[] = [];
  if (viewer.role === "teacher" || viewer.role === "counselor") {
    groups.push(viewer.role);
    if (viewer.rater) groups.push("rater");
  }
  // GVBM Wellbeing không được giao chấm bài (bảng test_raters chỉ có GVCN, tư vấn viên)
  if (viewer.role === "wellbeing") groups.push("wellbeing");
  return groups;
}

/**
 * Người này mở được trang này không. Admin: mọi trang. Học sinh: không trang nào.
 * Trang không có trong danh sách (gõ sai đường dẫn khi gọi): chỉ admin, để quên khai báo thì chặn chứ không mở.
 */
export function canOpenPage(grants: Grants, viewer: Viewer, href: string): boolean {
  if (viewer.role === "admin") return true;
  if (!isStaffPage(href)) return false;
  const allowed = grants[href] ?? [];
  return viewerGroups(viewer).some((g) => allowed.includes(g));
}

/**
 * Kiểm tra chung cho trang và thao tác: mở được ít nhất một trong các trang, và (nếu có) vai trò nằm trong "sàn".
 * Sàn giữ kiểm tra vai trò cũ ở những thao tác mà bỏ đi sẽ mở rộng quyền dữ liệu (vd. chỉ người chấm mới chấm bài).
 */
export function allowsPage(grants: Grants, viewer: Viewer, hrefs: string[], floor?: readonly Role[]): boolean {
  if (floor && !floor.includes(viewer.role)) return false;
  return hrefs.some((h) => canOpenPage(grants, viewer, h));
}

/** Trang Phân quyền luôn hiện ở thanh bên của admin: ẩn nó thì khó tìm lại chỗ để hiện các trang khác. */
export function canHideFromAdmin(href: string): boolean {
  return isStaffPage(href) && href !== PERMISSIONS_PAGE;
}

/** Danh sách trang admin ẩn, đọc từ cài đặt → chỉ giữ trang có thật và được phép ẩn (không trùng). */
export function normalizeAdminHidden(stored: unknown): string[] {
  if (!Array.isArray(stored)) return [];
  return STAFF_PAGES.map((p) => p.href).filter((h) => canHideFromAdmin(h) && stored.includes(h));
}

/** Ẩn / hiện một trang trên thanh bên của admin. null khi trang lạ hoặc không được ẩn. */
export function setAdminHidden(hidden: readonly string[], href: string, hide: boolean): string[] | null {
  if (!canHideFromAdmin(href)) return null;
  const next = new Set(normalizeAdminHidden([...hidden]));
  if (hide) next.add(href);
  else next.delete(href);
  return normalizeAdminHidden([...next]);
}

/**
 * Thanh bên của người này: chỉ trang được mở. Một trang có hai tên (vd. /staff/surveys)
 * thì hiện tên của vai trò mình, không có thì tên đầu tiên.
 * adminHidden: trang admin tự ẩn khỏi thanh bên của mình. Chỉ ảnh hưởng thanh bên; admin vẫn mở được bằng đường dẫn.
 */
export function navFor(grants: Grants, viewer: Viewer, adminHidden: readonly string[] = []): NavGroup[] {
  const hidden = viewer.role === "admin" ? new Set(normalizeAdminHidden([...adminHidden])) : new Set<string>();
  const chosen = new Map<string, NavItem>();
  for (const item of NAV_GROUPS.flatMap((g) => g.items)) {
    const current = chosen.get(item.href);
    if (!current || (!current.roles.includes(viewer.role) && item.roles.includes(viewer.role))) chosen.set(item.href, item);
  }
  return NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => chosen.get(i.href) === i && canOpenPage(grants, viewer, i.href) && !hidden.has(i.href)),
  })).filter((g) => g.items.length > 0);
}

// ───────── Đổi quyền (trang Phân quyền) ─────────

/** Đổi một ô. null khi trang hoặc nhóm lạ. */
export function setCell(grants: Grants, href: string, group: PermGroup, on: boolean): Grants | null {
  if (!isStaffPage(href) || !isPermGroup(group)) return null;
  // bảng truyền vào đã đủ mọi cột (pageGrants), không lấy lại mặc định cho cột nào
  const current = normalizeGrants(grants, PERM_GROUPS);
  const next = new Set(current[href]);
  if (on) next.add(group);
  else next.delete(group);
  return { ...current, [href]: PERM_GROUPS.filter((g) => next.has(g)) };
}

/** Các thay đổi giữa hai bảng quyền, mỗi dòng một câu (ghi nhật ký). */
export function describeChanges(before: Grants, after: Grants): string[] {
  const a = normalizeGrants(before, PERM_GROUPS);
  const b = normalizeGrants(after, PERM_GROUPS);
  const lines: string[] = [];
  for (const p of STAFF_PAGES) {
    for (const g of PERM_GROUPS) {
      const was = a[p.href].includes(g);
      const now = b[p.href].includes(g);
      if (was !== now) lines.push(`${p.label}: ${now ? "mở cho" : "bỏ"} ${PERM_GROUP_LABEL[g]}`);
    }
  }
  return lines;
}

/** Bảng quyền có khác mặc định không. */
export function differsFromDefault(grants: Grants): boolean {
  return describeChanges(defaultGrants(), grants).length > 0;
}
