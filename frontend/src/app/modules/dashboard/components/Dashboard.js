"use client";

import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import {
    TrendingUp,
    CheckCircle,
    Clock,
    FileStack,
    Plus,
    ArrowUpRight,
} from "lucide-react";
import AppShell from "../../sidebar/components/Sidebar";

// ── Stat card config ─────────────────────────────────────────
const STAT_CARDS = [
    {
        label: "TOTAL QUOTES",
        value: 0,
        icon: FileStack,
        iconClass: "text-blue-400 bg-blue-50",
        valueClass: "text-slate-800",
    },
    {
        label: "ACCEPTED",
        value: 0,
        icon: CheckCircle,
        iconClass: "text-green-500 bg-green-50",
        valueClass: "text-green-600",
    },
    {
        label: "PENDING",
        value: 0,
        icon: Clock,
        iconClass: "text-orange-400 bg-orange-50",
        valueClass: "text-orange-500",
    },
    {
        label: "REVENUE THIS MONTH",
        value: "₹0.00",
        icon: TrendingUp,
        iconClass: "text-blue-500 bg-blue-50",
        valueClass: "text-slate-800",
        isRevenue: true,
    },
];

// ── Stat Card ────────────────────────────────────────────────
const StatCard = ({ label, value, icon: Icon, iconClass, valueClass, isRevenue }) => (
    <div className="bg-white rounded-xl border border-slate-100 p-5 flex items-center justify-between">
        <div>
            <p className="text-xs font-semibold tracking-widest text-slate-400 mb-2">{label}</p>
            <p className={`font-semibold ${isRevenue ? "text-2xl" : "text-3xl"} ${valueClass}`}>
                {value}
            </p>
        </div>
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${iconClass}`}>
            <Icon size={20} />
        </div>
    </div>
);

// ── Empty State ──────────────────────────────────────────────
const EmptyState = ({ message, linkText, onLinkClick }) => (
    <div className="flex items-center justify-center h-24 text-sm text-slate-400">
        {message}&nbsp;
        {linkText && (
            <button onClick={onLinkClick} className="text-blue-500 hover:underline font-medium">
                {linkText}
            </button>
        )}
    </div>
);

// ── Main Dashboard ───────────────────────────────────────────
const Dashboard = () => {
    
    const router = useRouter();

    const handleNewQuotation = () => router.push("/new-quotation");
    

    return (
        <AppShell>
            <div className="flex-1 p-8">
                {/* Page header */}
                <div className="flex items-start justify-between mb-8">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-800">Dashboard</h1>
                        <p className="text-sm text-slate-400 mt-1">Overview of your quotation pipeline</p>
                    </div>
                    <button
                        onClick={handleNewQuotation}
                        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2.5 rounded-lg transition-colors"
                    >
                        <Plus size={15} />
                        New Quotation
                    </button>
                </div>

                {/* Stat cards grid */}
                <div className="grid grid-cols-4 gap-4 mb-6">
                    {STAT_CARDS.map((card) => (
                        <StatCard key={card.label} {...card} />
                    ))}
                </div>

                {/* Lower panels */}
                <div className="grid grid-cols-[1fr_340px] gap-4">
                    {/* Recent Quotations */}
                    <div className="bg-white rounded-xl border border-slate-100 p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-base font-semibold text-slate-800">Recent Quotations</h2>
                            <button
                                onClick={() => router.push("/quotations")}
                                className="flex items-center gap-1 text-sm text-blue-500 hover:underline"
                            >
                                View all <ArrowUpRight size={13} />
                            </button>
                        </div>
                        <div className="border-t border-slate-100 pt-4">
                            <EmptyState
                                message="No quotations yet."
                                linkText="Create your first one."
                                onLinkClick={handleNewQuotation}
                            />
                        </div>
                    </div>

                    {/* By Status */}
                    <div className="bg-white rounded-xl border border-slate-100 p-6">
                        <h2 className="text-base font-semibold text-slate-800 mb-4">By Status</h2>
                        <div className="border-t border-slate-100 pt-4">
                            <EmptyState message="No data yet" />
                        </div>
                    </div>
                </div>
            </div>
        </AppShell>
    );
};

export default Dashboard;
