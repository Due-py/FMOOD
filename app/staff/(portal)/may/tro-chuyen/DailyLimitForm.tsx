"use client";

import { useState, useTransition } from "react";
import { saveSettingAction } from "@/app/actions/admin";
import { cn } from "@/components/ui/cn";
import { btn, input } from "@/components/ui/styles";
import { DAILY_LIMIT_MAX, DAILY_LIMIT_MIN, type DailySetting } from "@/lib/chat-quota";

/** Giới hạn số tin mỗi ngày của từng học sinh (cài đặt "chat.daily"). */
export function DailyLimitForm({ initial }: { initial: DailySetting }) {
  const [enabled, setEnabled] = useState(initial.enabled);
  const [limit, setLimit] = useState(String(initial.limit));
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await saveSettingAction("chat.daily", { enabled, limit });
          setNote(res.ok ? { ok: true, text: "Đã lưu. Áp dụng trong khoảng 30 giây." } : { ok: false, text: res.error });
        });
      }}
    >
      <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
        <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="size-5" />
        Giới hạn số tin mỗi ngày
      </label>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label htmlFor="so-tin-moi-ngay" className="font-semibold">
          Mỗi học sinh được gửi
        </label>
        <input
          id="so-tin-moi-ngay"
          type="number"
          required
          min={DAILY_LIMIT_MIN}
          max={DAILY_LIMIT_MAX}
          value={limit}
          disabled={!enabled}
          onChange={(e) => setLimit(e.target.value)}
          className={cn(input, "w-24! disabled:opacity-50")}
        />
        <span>tin mỗi ngày</span>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={btn.primary}>
          {pending ? "Đang lưu…" : "Lưu"}
        </button>
        {note && (
          <span role="status" className={cn("text-sm", !note.ok && "text-danger")}>
            {note.text}
          </span>
        )}
      </div>
    </form>
  );
}
