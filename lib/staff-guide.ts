import type { Role } from "@/lib/auth";
import { canHandleAlerts, canSeeAlerts, MIN_GROUP } from "@/lib/staff-privacy";

// NỘI DUNG TRANG HƯỚNG DẪN SỬ DỤNG CHO THẦY CÔ (/staff/huong-dan, Demo 3).
// Góp ý chuyên gia 14/11 (phiếu SUS phân hệ tham vấn): cần trang hướng dẫn chi tiết và làm rõ phần chia sẻ với thầy cô khác.
// Bảng "Ai thấy gì" lấy từ đúng các hàm chặn của app (staff-privacy.ts), có test để chữ không lệch với code.

export type StaffRole = Exclude<Role, "student" | "teacher">;
export const GUIDE_ROLES: StaffRole[] = ["wellbeing", "counselor", "admin"];

export const GUIDE_ROLE_NAME: Record<StaffRole, string> = {
  wellbeing: "GVBM Wellbeing",
  counselor: "Cán bộ tư vấn tâm lý",
  admin: "Admin",
};

export type GuideStep = { title: string; detail: string; href?: string };

/** Việc hằng ngày của từng vai trò, theo đúng thứ tự làm. */
export const ROLE_STEPS: Record<StaffRole, GuideStep[]> = {
  wellbeing: [
    { title: "Nhờ admin gán lớp mình dạy", detail: "Tài khoản GVBM Wellbeing mới chưa có lớp. Admin gán ở trang lớp, mục GVBM Wellbeing." },
    { title: "Xem tình hình lớp", detail: `Cảm xúc chung 7 ngày và tiến độ bài luyện (số bạn đã bắt đầu, đã hoàn thành, đã sửa bài sau góp ý, chia theo 5 năng lực CASEL). Nhóm dưới ${MIN_GROUP} bạn thì ẩn.`, href: "/staff/classes" },
    { title: "Giao bài luyện gắn với bài học Wellbeing", detail: "Sau tiết học, gợi ý cả lớp làm bài luyện cùng chủ đề trong trang Luyện kỹ năng của học sinh. Thầy cô chỉ thấy số gộp, không thấy bài của từng em." },
    { title: "Trả lời lời nhờ gửi thầy cô Wellbeing", detail: "Học sinh lớp mình có thể chọn “Thầy cô Wellbeing” ở nút Cần giúp. Chỉ thầy cô đọc lời nhờ đó.", href: "/staff/loi-nho" },
    { title: "Thấy em cần giúp thêm? Báo cán bộ tư vấn tâm lý", detail: "GVBM không nhận cảnh báo an toàn. Khi lo cho một em, thầy cô báo trực tiếp cán bộ tư vấn tâm lý." },
  ],
  counselor: [
    { title: "Mở trang Hôm nay đầu buổi và trước khi về", detail: "Cảnh báo khẩn chưa ai nhận luôn đứng đầu.", href: "/staff" },
    { title: "Nhận cảnh báo", detail: "Bấm “Tôi nhận” để đồng nghiệp biết đã có người lo. Đọc đoạn tin đáng lo và lý do F-Mood báo.", href: "/staff/alerts" },
    { title: "Gặp em, phối hợp với thầy cô khác khi cần", detail: "Chỉ cán bộ tư vấn tâm lý và admin nhận cảnh báo trên F-Mood. Cần thầy cô ở lớp phối hợp thì báo trực tiếp, đúng phần cần biết (xem mục Chia sẻ với thầy cô bên dưới)." },
    { title: "Ghi chú rồi đánh dấu Đã xong", detail: "Ghi chú xử lý chỉ cán bộ tư vấn tâm lý và admin đọc được, để lần sau xem lại cả quá trình." },
    { title: "Trả lời lời nhờ giúp", detail: "Một câu trả lời là đủ để em biết thầy cô đã đọc. Lời nhờ cũ gửi thầy cô chủ nhiệm cũng nằm ở đây.", href: "/staff/loi-nho" },
    { title: "Duyệt nội dung và bài thư viện", detail: "Học sinh chỉ thấy bài đã duyệt. Thử nội dung mới ở lớp thử trước khi bật cho mọi lớp.", href: "/staff/content/duyet-bai" },
  ],
  admin: [
    { title: "Tạo tài khoản thầy cô", detail: "Trang Tài khoản: chọn vai trò GVBM Wellbeing, Cán bộ tư vấn tâm lý hoặc Admin; đưa mật khẩu tạm cho thầy cô.", href: "/staff/members" },
    { title: "Tạo lớp, gán GVBM Wellbeing", detail: "Trang lớp, mục Cài đặt lớp. Mỗi lớp một GVBM Wellbeing.", href: "/staff/classes" },
    { title: "Kiểm tra phân quyền", detail: "Trang Phân quyền: mỗi nhóm được mở trang nào. Mở thêm trang không mở thêm quyền đọc dữ liệu riêng.", href: "/staff/phan-quyen" },
    { title: "Theo dõi trợ lý và an toàn", detail: "Trợ lý có khỏe không, Bộ câu thử, Khi khẩn cấp (số hỗ trợ và giờ trực).", href: "/staff/may/health" },
  ],
};

export type SeeRow = { what: string; see: Record<StaffRole, string> };

const yes = "Có";
const no = "Không";

/**
 * Bảng "Ai thấy gì". Các dòng về cảnh báo tính từ hàm chặn thật của app (canSeeAlerts, canHandleAlerts),
 * để nếu code đổi thì bảng đổi theo; các dòng còn lại có test đối chiếu (staff-guide.test.ts).
 */
export function whoSeesWhat(): SeeRow[] {
  const alertList = (r: StaffRole) => (canSeeAlerts(r) ? (canHandleAlerts(r) ? "Có, kèm nội dung" : "Có tên, mức độ, không có nội dung") : no);
  return [
    { what: "Tin nhắn học sinh trò chuyện với trợ lý", see: { wellbeing: no, counselor: no, admin: no } },
    { what: "Nhật ký, tâm trạng, bài luyện của từng em", see: { wellbeing: no, counselor: no, admin: no } },
    {
      what: "Cảnh báo an toàn của lớp",
      see: { wellbeing: alertList("wellbeing"), counselor: alertList("counselor"), admin: alertList("admin") },
    },
    { what: "Đoạn tin đáng lo và lý do của cảnh báo", see: { wellbeing: no, counselor: yes, admin: yes } },
    { what: "Ghi chú xử lý cảnh báo", see: { wellbeing: no, counselor: yes, admin: yes } },
    {
      what: `Cảm xúc chung và tiến độ bài luyện của lớp (từ ${MIN_GROUP} bạn)`,
      see: { wellbeing: "Lớp mình dạy", counselor: "Mọi lớp", admin: "Mọi lớp" },
    },
    {
      what: "Lời nhờ giúp (Cần giúp, không khẩn)",
      see: { wellbeing: "Lời nhờ gửi thầy cô Wellbeing", counselor: "Lời nhờ gửi mình, và lời nhờ cũ gửi GVCN", admin: "Lời nhờ gửi cán bộ tư vấn tâm lý" },
    },
  ];
}

/** Cán bộ tư vấn tâm lý chia sẻ gì với thầy cô ở lớp sau khi gặp em. */
export const SHARE_WITH_TEACHERS = {
  share: [
    "Em đang được cán bộ tư vấn tâm lý hỗ trợ, ai là người phụ trách.",
    "Việc thầy cô nên làm: để ý, hỏi han nhẹ nhàng, sắp xếp chỗ ngồi hay bài tập nếu cần, báo lại khi thấy em khác thường.",
    "Lịch gặp tiếp theo nếu cần thầy cô nhắc em.",
  ],
  keep: [
    "Nguyên văn tin nhắn và đoạn tin đáng lo.",
    "Lý do F-Mood báo và ghi chú xử lý của cán bộ tư vấn tâm lý.",
    "Chuyện riêng em kể khi gặp, trừ khi em đồng ý cho kể.",
  ],
  exception: "Em có nguy cơ gặp nguy hiểm ngay: báo ngay thầy cô chủ nhiệm, ban giám hiệu và gia đình theo quy trình của trường; gọi 115. Tổng đài Bảo vệ trẻ em 111.",
  wellbeing: "GVBM Wellbeing không nhận cảnh báo. Nếu cần GVBM phối hợp (ví dụ điều chỉnh bài luyện trên lớp), cán bộ tư vấn tâm lý báo phần việc cần làm, không kể nội dung.",
};
