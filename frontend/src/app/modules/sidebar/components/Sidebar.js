"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import {
    LayoutDashboard,
    FilePlus,
    FileText,
    Users,
    Package,
    MessageSquare,
    Settings,
    LogOut,
    Menu,
} from "lucide-react";
import { userLogout, fetchCurrentUser } from "@/app/slices/LoginSlice/LoginSlice";
import NetworkManager from "@/app/services/NetworkManager";
import { clearSession } from "@/app/shared/auth";

// ── Nav items ────────────────────────────────────────────────
export const NAV_ITEMS = [
    { label: "Dashboard", icon: LayoutDashboard, href: "/dashboard" },
    { label: "New Quotation", icon: FilePlus, href: "/new-quotation" },
    { label: "Quotations", icon: FileText, href: "/quotations" },
    { label: "Customers", icon: Users, href: "/customers" },
    { label: "Products", icon: Package, href: "/products" },
    { label: "AI Chat", icon: MessageSquare, href: "/ai-chat" },
];

// ── Sidebar panel (shared by desktop rail + mobile drawer) ───
const SidebarPanel = ({ onNavigate }) => {
    const router = useRouter();
    const pathname = usePathname();
    const dispatch = useDispatch();

    const currentUser = useSelector((s) => s.loginSlice?.currentUser);

    const [userEmail, setUserEmail] = useState(
        typeof window !== "undefined" ? localStorage.getItem("userEmail") || "" : ""
    );

    // FIX (M-12): only hit GET /auth/me when the user isn't already in the
    // store. The sidebar now mounts ONCE (in the protected layout) rather than
    // re-mounting on every page, so this fires at most once per session
    // instead of on every navigation.
    useEffect(() => {
        if (currentUser?.email) {
            setUserEmail(currentUser.email);
            return;
        }
        dispatch(
            fetchCurrentUser({
                onFetchCurrentUserSuccess: (user) => {
                    if (user?.email) setUserEmail(user.email);
                },
                onFetchCurrentUserFailure: () => {},
                onFetchCurrentUserError: () => {},
            })
        );
    }, [dispatch, currentUser]);

    const go = (href) => {
        router.push(href);
        if (onNavigate) onNavigate();
    };

    const handleLogout = async () => {
        // FIX (H-1): revoke server-side (M-6), reset the whole store via
        // userLogout, clear persisted store + tokens, then go to /login.
        try {
            await NetworkManager.logout();
        } catch {
            // best-effort; clear locally regardless
        }
        dispatch(userLogout());
        clearSession();
        router.push("/login");
    };

    return (
        <div className="w-[230px] h-full bg-white border-r border-slate-100 flex flex-col shrink-0">
            <div className="px-5 py-5 border-b border-slate-100">
                <span className="text-sm font-medium text-slate-500 tracking-wide">
                    Quotation Management
                </span>
            </div>

            <nav className="flex-1 py-4 px-3 space-y-0.5 overflow-y-auto">
                {NAV_ITEMS.map(({ label, icon: Icon, href }) => {
                    const active = pathname === href;
                    return (
                        <button
                            key={href}
                            onClick={() => go(href)}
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

            <div className="px-4 py-4 border-t border-slate-100 space-y-2">
                <button
                    onClick={() => go("/settings")}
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
        </div>
    );
};

// Kept as a named export for any code that imported the rail directly.
export const Sidebar = SidebarPanel;

// ── Shell — wraps every page with the sidebar ────────────────
// FIX (M-10): the sidebar was a fixed 230px rail with no mobile handling, so
// on a phone it ate most of the width and the content was unusable. It's now
// a persistent rail on lg+ screens and a slide-in drawer (behind a hamburger
// in a top bar) on smaller ones.
const AppShell = ({ children }) => {
    const [drawerOpen, setDrawerOpen] = useState(false);

    return (
        <div className="flex min-h-screen bg-[#F0EFEB]">
            {/* Desktop rail */}
            <div className="hidden lg:block">
                <SidebarPanel />
            </div>

            {/* Mobile drawer + backdrop */}
            {drawerOpen && (
                <div className="fixed inset-0 z-40 lg:hidden">
                    <div
                        className="absolute inset-0 bg-black/40"
                        onClick={() => setDrawerOpen(false)}
                    />
                    <div className="absolute left-0 top-0 h-full">
                        <SidebarPanel onNavigate={() => setDrawerOpen(false)} />
                    </div>
                </div>
            )}

            <main className="flex-1 flex flex-col min-w-0">
                {/* Mobile top bar */}
                <div className="lg:hidden flex items-center gap-3 px-4 py-3 bg-white border-b border-slate-100 sticky top-0 z-30">
                    <button
                        onClick={() => setDrawerOpen(true)}
                        className="p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
                        aria-label="Open menu"
                    >
                        <Menu size={20} />
                    </button>
                    <span className="text-sm font-medium text-slate-500">Quotation Management</span>
                </div>

                {children}
            </main>
        </div>
    );
};

export default AppShell;
