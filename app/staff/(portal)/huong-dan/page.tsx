import type { Metadata } from "next";
import Link from "next/link";
import { requirePage } from "@/lib/permissions";
import { PageHeader } from "@/components/PageHeader";
import { card } from "@/components/ui/styles";
import { cn } from "@/components/ui/cn";
import { GUIDE_ROLE_NAME, GUIDE_ROLES, ROLE_STEPS, SHARE_WITH_HOMEROOM, whoSeesWhat, type StaffRole } from "@/lib/staff-guide";

export const metadata: Metadata = { title: "Hướng dẫn sử dụng" };

// Trang hướng dẫn cho mọi thầy cô (Demo 3, góp ý chuyên gia): việc của mình đứng đầu, rồi bảng Ai thấy gì,
// quy trình xử lý cảnh báo và phần phòng tham vấn chia sẻ gì với GVCN.
export default async function GuidePage() {
  const profile = await requirePage("/staff/huong-dan");
  const me = profile.role as StaffRole;
  const order = [me, ...GUIDE_ROLES.filter((r) => r !== me)];
  const rows = whoSeesWhat();

  return (
    <>
      <PageHeader eyebrow="Bắt đầu" title="Hướng dẫn sử dụng">
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Việc của thầy cô ở trên cùng. Bên dưới là việc của các vai trò khác, ai thấy gì, và phòng tham vấn chia sẻ gì với GVCN.
        </p>
      </PageHeader>

      <nav aria-label="Mục trong trang" className="mb-8 flex flex-wrap gap-2 text-sm">
        {[
          ["#viec-cua-toi", "Việc của tôi"],
          ["#ai-thay-gi", "Ai thấy gì"],
          ["#canh-bao", "Khi có cảnh báo"],
          ["#chia-se-gvcn", "Chia sẻ với GVCN"],
          ["#vai-tro-khac", "Vai trò khác"],
        ].map(([href, label]) => (
          <a key={href} href={href} className="rounded-full bg-surface-2 px-3 py-1.5 font-semibold hover:bg-brand-soft">
            {label}
          </a>
        ))}
      </nav>

      <section id="viec-cua-toi" className={cn(card, "mb-10 scroll-mt-6")}>
        <h2 className="font-display text-2xl font-bold tracking-tight">Việc của {GUIDE_ROLE_NAME[me]}</h2>
        <Steps role={me} />
      </section>

      <section id="ai-thay-gi" className="mb-10 scroll-mt-6">
        <h2 className="mb-1 font-display text-2xl font-bold tracking-tight">Ai thấy gì</h2>
        <p className="mb-4 text-sm text-muted">Đúng như app đang chặn. Mở thêm trang ở trang Phân quyền không mở thêm quyền đọc các ô “Không”.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead>
              <tr>
                <th className="border border-line bg-surface-2 px-3 py-2 text-left font-semibold">Thông tin</th>
                {GUIDE_ROLES.map((r) => (
                  <th key={r} className={cn("border border-line px-3 py-2 text-left font-semibold", r === me ? "bg-brand-soft" : "bg-surface-2")}>
                    {GUIDE_ROLE_NAME[r]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.what}>
                  <th scope="row" className="border border-line px-3 py-2 text-left align-top font-medium">
                    {row.what}
                  </th>
                  {GUIDE_ROLES.map((r) => (
                    <td key={r} className={cn("border border-line px-3 py-2 align-top", row.see[r] === "Không" && "text-muted", r === me && "bg-brand-soft/40")}>
                      {row.see[r]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="canh-bao" className={cn(card, "mb-10 scroll-mt-6")}>
        <h2 className="font-display text-2xl font-bold tracking-tight">Khi có cảnh báo an toàn</h2>
        <ol className="mt-4 space-y-3">
          {[
            ["F-Mood báo", "Câu đáng lo trong trò chuyện hoặc lời nhờ, hay cảm xúc nặng lòng nhiều ngày liền tạo cảnh báo. Email báo không chứa nội dung tin nhắn."],
            ["Phòng tham vấn nhận", "Bấm “Tôi nhận”, đọc đoạn tin đáng lo, gặp em sớm nhất có thể (khẩn cấp: trong ngày)."],
            ["GVCN để ý", "GVCN thấy có cảnh báo và ai đang xử lý, không thấy nội dung; hỏi han em nhẹ nhàng, chờ phòng tham vấn liên hệ."],
            ["Phối hợp", "Phòng tham vấn báo GVCN đúng phần cần biết (mục bên dưới). GVBM Wellbeing không nhận cảnh báo."],
            ["Đã xong", "Phòng tham vấn ghi chú cách xử lý rồi đánh dấu Đã xong."],
          ].map(([title, detail], i) => (
            <li key={title} className="flex gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-peach font-bold">{i + 1}</span>
              <div>
                <p className="font-semibold">{title}</p>
                <p className="text-sm text-muted">{detail}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-5 rounded-2xl bg-danger-soft p-4 text-sm">🚨 {SHARE_WITH_HOMEROOM.exception}</p>
      </section>

      <section id="chia-se-gvcn" className={cn(card, "mb-10 scroll-mt-6")}>
        <h2 className="font-display text-2xl font-bold tracking-tight">Phòng tham vấn chia sẻ gì với GVCN</h2>
        <p className="mt-1 text-sm text-muted">Sau khi gặp em, phòng tham vấn báo GVCN để cùng đồng hành, nhưng giữ riêng điều em kể.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl bg-mint/60 p-4">
            <p className="mb-2 font-semibold">✅ Chia sẻ</p>
            <ul className="list-disc space-y-1.5 pl-5 text-sm">
              {SHARE_WITH_HOMEROOM.share.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl bg-surface-2 p-4">
            <p className="mb-2 font-semibold">🔒 Giữ riêng</p>
            <ul className="list-disc space-y-1.5 pl-5 text-sm">
              {SHARE_WITH_HOMEROOM.keep.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
        </div>
        <p className="mt-4 text-sm">🌱 {SHARE_WITH_HOMEROOM.wellbeing}</p>
      </section>

      <section id="vai-tro-khac" className="scroll-mt-6">
        <h2 className="mb-4 font-display text-2xl font-bold tracking-tight">Việc của các vai trò khác</h2>
        <div className="grid gap-4 lg:grid-cols-3">
          {order.slice(1).map((r) => (
            <details key={r} className={cn(card, "group")}>
              <summary className="cursor-pointer font-display text-lg font-bold">{GUIDE_ROLE_NAME[r]}</summary>
              <Steps role={r} compact />
            </details>
          ))}
        </div>
      </section>
    </>
  );
}

function Steps({ role, compact = false }: { role: StaffRole; compact?: boolean }) {
  return (
    <ol className={cn("space-y-3", compact ? "mt-3" : "mt-4")}>
      {ROLE_STEPS[role].map((s, i) => (
        <li key={s.title} className="flex gap-3">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-butter text-sm font-bold">{i + 1}</span>
          <div className="min-w-0">
            <p className="font-semibold">
              {s.href && !compact ? (
                <Link href={s.href} className="underline decoration-line underline-offset-4 hover:decoration-current">
                  {s.title}
                </Link>
              ) : (
                s.title
              )}
            </p>
            <p className="text-sm text-muted">{s.detail}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
