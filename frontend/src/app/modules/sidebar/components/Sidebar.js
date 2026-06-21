"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useDispatch } from "react-redux";
import {
    LayoutDashboard,
    FilePlus,
    FileText,
    Users,
    Package,
    MessageSquare,
    Settings,
    LogOut,
} from "lucide-react";
import { logout, fetchCurrentUser } from "@/app/slices/LoginSlice/LoginSlice";

// ── Nav items ────────────────────────────────────────────────
export const NAV_ITEMS = [
    { label: "Dashboard", icon: LayoutDashboard, href: "/dashboard" },
    { label: "New Quotation", icon: FilePlus, href: "/new-quotation" },
    { label: "Quotations", icon: FileText, href: "/quotations" },
    { label: "Customers", icon: Users, href: "/customers" },
    { label: "Products", icon: Package, href: "/products" },
    { label: "AI Chat", icon: MessageSquare, href: "/ai-chat" },
];

// ── Sidebar ──────────────────────────────────────────────────
export const Sidebar = () => {
    const router = useRouter();
    const pathname = usePathname();
    const dispatch = useDispatch();

    // FIX: previously read directly from localStorage on every render with
    // no server confirmation — if that single key ever went stale (cleared
    // manually, multi-tab edge cases, etc.) the sidebar would show wrong
    // info indefinitely. Now seeds from localStorage immediately (no flash
    // of "user@example.com"), then confirms/refreshes via GET /auth/me.
    const [userEmail, setUserEmail] = useState(
        typeof window !== "undefined" ? localStorage.getItem("userEmail") || "" : ""
    );

    useEffect(() => {
        dispatch(
            fetchCurrentUser({
                onFetchCurrentUserSuccess: (user) => {
                    if (user?.email) setUserEmail(user.email);
                },
                onFetchCurrentUserFailure: () => { },
                onFetchCurrentUserError: () => { },
            })
        );
    }, [dispatch]);

    const handleLogout = () => {
        localStorage.removeItem("authToken");
        localStorage.removeItem("userEmail");
        dispatch(logout());
        router.push("/");
    };

    return (
        <aside className="w-[230px] min-h-screen bg-white border-r border-slate-100 flex flex-col shrink-0">
            {/* Brand */}
            <div className="px-5 py-5 border-b border-slate-100">
                <span className="text-sm font-medium text-slate-500 tracking-wide">
                    Quotation Management
                </span>
            </div>

            {/* Nav */}
            <nav className="flex-1 py-4 px-3 space-y-0.5">
                {NAV_ITEMS.map(({ label, icon: Icon, href }) => {
                    const active = pathname === href;
                    return (
                        <button
                            key={href}
                            onClick={() => router.push(href)}
                            className={`
                                w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
                                transition-colors text-left
                                ${active
                                    ? "bg-blue-600 text-white"
                                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-800"
                                }
                            `}
                        >
                            <Icon size={16} />
                            {label}
                        </button>
                    );
                })}
            </nav>

            {/* Footer */}
            <div className="px-4 py-4 border-t border-slate-100 space-y-2">
                <button
                    onClick={() => router.push("/settings")}
                    className={`
                        w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors
                        ${pathname === "/settings"
                            ? "bg-blue-600 text-white"
                            : "text-slate-500 hover:bg-slate-100"
                        }
                    `}
                >
                    <Settings size={15} />
                    Settings
                </button>

                <p className="px-3 text-xs text-slate-400 truncate">{userEmail || "—"}</p>

                <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-red-500 hover:bg-red-50 transition-colors"
                >
                    <LogOut size={15} />
                    Logout
                </button>
            </div>
        </aside>
    );
};

// ── Shell — wraps every page with the sidebar ────────────────
// Usage:  <AppShell><YourPageContent /></AppShell>
const AppShell = ({ children }) => (
    <div className="flex min-h-screen bg-[#F0EFEB]">
        <Sidebar />
        <main className="flex-1 flex flex-col min-w-0">
            {children}
        </main>
    </div>
);

export default AppShell;