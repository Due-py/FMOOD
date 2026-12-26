"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { recordLogin } from "@/app/actions/activity";
import { RememberCheckbox, useSavedLogin } from "@/app/_components/RememberCheckbox";
import { createClient } from "@/lib/supabase/browser";
import { setRememberChoice, writeSavedLogin } from "@/lib/remember";
import { btn, input } from "@/components/ui/styles";
import { cn } from "@/components/ui/cn";

export function StaffLoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // đăng nhập xong, đang mở trang mới: vẫn khóa nút cho tới khi chuyển trang xong
  const [entering, setEntering] = useState(false);
  const busy = pending || entering;
  // điền sẵn email nếu lần trước đã tick "Nhớ tài khoản"
  const savedEmail = useSavedLogin()?.email ?? null;
  const [rememberChoice, setRemember] = useState<boolean | null>(null);
  const remember = rememberChoice ?? Boolean(savedEmail);

  function onSubmit(formData: FormData) {
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const password = String(formData.get("password") ?? "");
    if (busy) return;
    setError(null);
    startTransition(async () => {
      setRememberChoice(remember);
      const { error } = await createClient().auth.signInWithPassword({ email, password });
      if (error) {
        setError(
          error.code === "user_banned"
            ? "Tài khoản này đang bị khóa. Liên hệ admin của trường."
            : error.status === 429
              ? "Thử quá nhiều lần. Đợi một lát rồi thử lại."
              : "Email hoặc mật khẩu chưa đúng.",
        );
        return;
      }
      writeSavedLogin(remember ? { email } : null);
      // nhật ký hoạt động: ghi lần đăng nhập trang thầy cô, không chờ
      void recordLogin().catch(() => {});
      // trang /staff tự kiểm tra vai trò (học sinh sẽ được đưa về trang của mình)
      setEntering(true);
      router.replace("/staff");
      router.refresh();
    });
  }

  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-sm">
      <form
        // dùng onSubmit (không dùng action) để form KHÔNG tự xóa khi đăng nhập sai
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(new FormData(e.currentTarget));
        }}
        className="space-y-3"
      >
        <Field label="Email">
          <input
            key={savedEmail ?? ""}
            name="email"
            type="email"
            required
            defaultValue={savedEmail ?? undefined}
            autoComplete="email"
            className={input}
            placeholder="ten@truong.edu.vn"
          />
        </Field>
        <Field label="Mật khẩu">
          <input
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className={input}
          />
        </Field>
        <RememberCheckbox checked={remember} onChange={setRemember} />

        {error && (
          <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} aria-busy={busy} className={cn(btn.primary, "w-full")}>
          {entering ? "Đang vào…" : pending ? "Đang xử lý…" : "Đăng nhập"}
        </button>
      </form>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      {children}
    </label>
  );
}
