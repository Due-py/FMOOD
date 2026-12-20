-- F-Mood Demo 3: VAI TRÒ GIÁO VIÊN BỘ MÔN WELLBEING (GVBM)
-- Góp ý chuyên gia và bảng chốt Web ↔ Báo cáo (20/12/2026):
--   GVBM Wellbeing xem tiến độ bài luyện và cảm xúc chung của lớp mình dạy (số gộp, nhóm từ 5 học sinh),
--   KHÔNG đọc tin nhắn, nhật ký, bài luyện hay cảnh báo của từng học sinh; học sinh gửi được lời nhờ Cần giúp cho GVBM.
-- File này chỉ nới ràng buộc và thêm một cột, không đổi dữ liệu cũ. An toàn để chạy nhiều lần.
-- Chạy trong Supabase SQL Editor TRƯỚC khi deploy bản Demo 3.

-- 1. Vai trò mới: wellbeing
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('student', 'teacher', 'counselor', 'admin', 'wellbeing'));

-- 2. Mỗi lớp gán một GVBM Wellbeing (một GVBM dạy được nhiều lớp)
alter table public.classes add column if not exists wellbeing_teacher_id uuid
  references public.profiles (id) on delete set null;
create index if not exists classes_wellbeing_idx on public.classes (wellbeing_teacher_id);

-- 3. Lời nhờ Cần giúp gửi được cho GVBM Wellbeing của lớp
alter table public.help_requests drop constraint if exists help_requests_to_role_check;
alter table public.help_requests
  add constraint help_requests_to_role_check check (to_role in ('teacher', 'counselor', 'wellbeing'));

-- Kiểm tra sau khi chạy:
--   select conname, pg_get_constraintdef(oid) from pg_constraint
--   where conname in ('profiles_role_check', 'help_requests_to_role_check');
--   select column_name from information_schema.columns where table_name = 'classes' and column_name = 'wellbeing_teacher_id';
