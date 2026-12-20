// Đăng nhập tài khoản TEST chụp ảnh rồi in cookie phiên (JSON) để Playwright dùng lại,
// khỏi phải điền form đăng nhập (form khác nhau giữa các phiên bản).
// Dùng: npx tsx scripts/nhat-ky/lay-cookie.ts hs|admin|gvbm   (gvbm: GVBM Wellbeing TEST của lớp chụp ảnh, Demo 3)
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { need } from "../_env";
import { studentEmail } from "../../lib/student-email";

async function emailHocSinh(): Promise<string> {
  const admin = createClient(need("NEXT_PUBLIC_SUPABASE_URL"), need("SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false },
  });
  const { data: cls } = await admin.from("classes").select("id").eq("code", need("NHATKY_CLASS_CODE")).single();
  const { data: p } = await admin
    .from("profiles")
    .select("id")
    .eq("class_id", cls!.id)
    .eq("nickname", need("NHATKY_NICKNAME"))
    .single();
  return studentEmail(p!.id);
}

async function main() {
  const vai = process.argv[2] === "admin" ? "admin" : process.argv[2] === "gvbm" ? "gvbm" : "hs";
  const email = vai === "admin" ? need("NHATKY_ADMIN_EMAIL") : vai === "gvbm" ? need("NHATKY_GVBM_EMAIL") : await emailHocSinh();
  const password = need(vai === "admin" ? "NHATKY_ADMIN_PASSWORD" : vai === "gvbm" ? "NHATKY_GVBM_PASSWORD" : "NHATKY_HS_PASSWORD");

  const jar = new Map<string, string>();
  const supabase = createServerClient(need("NEXT_PUBLIC_SUPABASE_URL"), need("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
    },
  });
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  console.log(JSON.stringify([...jar].map(([name, value]) => ({ name, value }))));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
