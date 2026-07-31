"use client";

// ============================================================
// (protected)/layout.js
//
// FIX (C-3): guards the entire authenticated area client-side (the token
// lives in localStorage, so server middleware can't read it), rendering
// nothing until a token is confirmed and redirecting to /login otherwise.
// Also mounts the <Toaster /> the (protected) group was missing, so toasts
// inside the app actually appear.
//
// FIX (M-12): AppShell (and therefore the Sidebar) is mounted HERE, once, so
// it persists across navigations instead of being re-created by every page.
// Individual pages no longer wrap themselves in AppShell - that used to
// remount the sidebar (and re-fire GET /auth/me) on every route change.
// ============================================================

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Toaster } from "react-hot-toast";
import AppShell from "@/app/modules/sidebar/components/Sidebar";

export default function ProtectedLayout({ children }) {
  const router = useRouter();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!localStorage.getItem("authToken")) {
      router.replace("/login");
      return;
    }
    setChecked(true);
  }, [router]);

  // Render nothing until the token is confirmed - no flash of protected content.
  if (!checked) return null;

  return (
    <>
      <AppShell>{children}</AppShell>
      <Toaster position="top-center" />
    </>
  );
}
