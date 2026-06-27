"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-hot-toast";
import {
    TrendingUp,
    CheckCircle,
    Clock,
    FileStack,
    Plus,
    ArrowUpRight,
} from "lucide-react";
import {
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
} from "recharts";
import { fetchDashboardSummary, fetchStatusSummary, fetchRecentQuotations, fetchRevenueTrend } from "@/app/slices/DashboardSlice/DashboardSlice";
import { fetchCustomers } from "@/app/slices/CustomerSlice/CustomerSlice";
import AppShell from "../../sidebar/components/Sidebar";

const formatINR = (val) =>
    `₹${Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// ── Stat Card ────────────────────────────────────────────────
const StatCard = ({ label, value, icon: Icon, iconClass, valueClass, isRevenue, loading }) => (
    <div className="bg-white rounded-xl border border-slate-100 p-5 flex items-center justify-between">
        <div className="min-w-0">
            <p className="text-xs font-semibold tracking-widest text-slate-400 mb-2">{label}</p>
            {loading ? (
                <div className={`animate-pulse h-7 rounded bg-slate-100 ${isRevenue ? "w-28" : "w-14"}`} />
            ) : (
                <p className={`font-semibold ${isRevenue ? "text-2xl" : "text-3xl"} ${valueClass}`}>
                    {value}
                </p>
            )}
        </div>
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${iconClass}`}>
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

// ── Status row (for "By Status" panel) ───────────────────────
const STATUS_ROW_STYLES = {
    draft: "bg-slate-100 text-slate-500",
    sent: "bg-blue-50  text-blue-600",
    approved: "bg-green-50 text-green-600",
    rejected: "bg-red-50   text-red-500",
};

const StatusRow = ({ label, count }) => (
    <div className="flex items-center justify-between py-2.5">
        <span className={`text-xs font-medium px-2.5 py-1 rounded-full capitalize ${STATUS_ROW_STYLES[label] ?? STATUS_ROW_STYLES.draft}`}>
            {label}
        </span>
        <span className="text-sm font-semibold text-slate-700">{count}</span>
    </div>
);

// ── Recent quotation row ─────────────────────────────────────
const RecentQuotationRow = ({ quotation, customerName, onClick }) => (
    <div
        onClick={() => onClick(quotation)}
        className="flex items-center justify-between py-3 border-b border-slate-50 last:border-none hover:bg-slate-50 cursor-pointer transition px-1 -mx-1 rounded"
    >
        <div>
            <p className="text-sm font-semibold text-slate-800">{quotation.quoteNumber}</p>
            <p className="text-xs text-slate-400">{customerName}</p>
        </div>
        <span className="text-sm font-medium text-slate-700">{formatINR(quotation.grandTotal)}</span>
    </div>
);

// ── Revenue trend chart ───────────────────────────────────────
// NEW (Point 10 enhancement). Requires the `recharts` package — install
// with `npm install recharts` if it isn't already a dependency.
const RevenueTrendChart = ({ data, loading }) => {
    if (loading) {
        return <div className="h-64 bg-slate-50 rounded-lg animate-pulse" />;
    }

    const hasData = data.some((d) => d.revenue > 0);

    if (!hasData) {
        return (
            <div className="h-64 flex items-center justify-center text-sm text-slate-400">
                No revenue yet — once you have quotations, this chart fills in automatically.
            </div>
        );
    }

    return (
        <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                    <YAxis
                        tick={{ fontSize: 11, fill: "#94a3b8" }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                    />
                    <Tooltip
                        formatter={(value) => formatINR(value)}
                        contentStyle={{ borderRadius: 8, border: "1px solid #f1f5f9", fontSize: 12 }}
                    />
                    <Line
                        type="monotone"
                        dataKey="revenue"
                        stroke="#2563eb"
                        strokeWidth={2.5}
                        dot={{ r: 3, fill: "#2563eb" }}
                        activeDot={{ r: 5 }}
                    />
                </LineChart>
            </ResponsiveContainer>
        </div>
    );
};

// ── Main Dashboard ───────────────────────────────────────────
const Dashboard = () => {

    const router = useRouter();
    const dispatch = useDispatch();

    const summary = useSelector((state) => state.dashboard?.summary);
    const statusSummary = useSelector((state) => state.dashboard?.statusSummary);
    const recentQuotations = useSelector((state) => state.dashboard?.recentQuotations ?? []);
    const revenueTrend = useSelector((state) => state.dashboard?.revenueTrend ?? []);
    const customers = useSelector((state) => state.customer?.list ?? []);

    const [loadingRecent, setLoadingRecent] = useState(true);
    const [loadingStatus, setLoadingStatus] = useState(true);
    const [loadingSummary, setLoadingSummary] = useState(true);
    const [loadingTrend, setLoadingTrend] = useState(true);

    const handleNewQuotation = () => router.push("/new-quotation");

    useEffect(() => {
        dispatch(fetchDashboardSummary({
            onFetchDashboardSummarySuccess: () => setLoadingSummary(false),
            onFetchDashboardSummaryFailure: () => { setLoadingSummary(false); toast.error("Failed to load dashboard summary."); },
            onFetchDashboardSummaryError: () => { setLoadingSummary(false); toast.error("Something went wrong loading the dashboard."); },
        }));

        dispatch(fetchStatusSummary({
            onFetchStatusSummarySuccess: () => setLoadingStatus(false),
            onFetchStatusSummaryFailure: () => setLoadingStatus(false),
            onFetchStatusSummaryError: () => setLoadingStatus(false),
        }));

        dispatch(fetchRecentQuotations({
            param: { limit: 5 },
            onFetchRecentQuotationsSuccess: () => setLoadingRecent(false),
            onFetchRecentQuotationsFailure: () => setLoadingRecent(false),
            onFetchRecentQuotationsError: () => setLoadingRecent(false),
        }));

        // NEW (Point 10) — last 6 months of revenue for the trend chart.
        dispatch(fetchRevenueTrend({
            param: { months: 6 },
            onFetchRevenueTrendSuccess: () => setLoadingTrend(false),
            onFetchRevenueTrendFailure: () => setLoadingTrend(false),
            onFetchRevenueTrendError: () => setLoadingTrend(false),
        }));

        dispatch(fetchCustomers({
            param: { limit: 1000 },
            onFetchCustomersSuccess: () => { },
            onFetchCustomersFailure: () => { },
            onFetchCustomersError: () => { },
        }));
    }, [dispatch]);

    const customerLookup = customers.reduce((acc, c) => {
        const id = c._id || c.id;
        acc[id] = c.companyName;
        return acc;
    }, {});

    const resolveCustomerName = (quotation) =>
        customerLookup[quotation.customerId] || quotation.customerName || `Customer #${quotation.customerId}`;

    const KNOWN_STATUSES = ["draft", "sent", "approved", "rejected"];
    if (process.env.NODE_ENV !== "production" && statusSummary) {
        const unknown = Object.keys(statusSummary).filter((k) => !KNOWN_STATUSES.includes(k));
        if (unknown.length) {
            console.warn(
                `Dashboard: status-summary returned unrecognized status key(s) [${unknown.join(", ")}]. ` +
                `pendingCount (draft + sent) and the "By Status" panel may need updating.`
            );
        }
    }
    const pendingCount = (statusSummary?.draft ?? 0) + (statusSummary?.sent ?? 0);

    const statCards = [
        {
            label: "TOTAL QUOTES",
            value: summary?.totalQuotations ?? 0,
            icon: FileStack,
            iconClass: "text-blue-400 bg-blue-50",
            valueClass: "text-slate-800",
            loading: loadingSummary,
        },
        {
            label: "ACCEPTED",
            value: statusSummary?.approved ?? 0,
            icon: CheckCircle,
            iconClass: "text-green-500 bg-green-50",
            valueClass: "text-green-600",
            loading: loadingStatus,
        },
        {
            label: "PENDING",
            value: pendingCount,
            icon: Clock,
            iconClass: "text-orange-400 bg-orange-50",
            valueClass: "text-orange-500",
            loading: loadingStatus,
        },
        {
            label: "TOTAL REVENUE",
            value: formatINR(summary?.totalRevenue),
            icon: TrendingUp,
            iconClass: "text-blue-500 bg-blue-50",
            valueClass: "text-slate-800",
            isRevenue: true,
            loading: loadingSummary,
        },
    ];

    const statusRows = [
        { label: "draft", count: statusSummary?.draft ?? 0 },
        { label: "sent", count: statusSummary?.sent ?? 0 },
        { label: "approved", count: statusSummary?.approved ?? 0 },
        { label: "rejected", count: statusSummary?.rejected ?? 0 },
    ];
    const hasStatusData = statusRows.some((r) => r.count > 0);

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
                    {statCards.map((card) => (
                        <StatCard key={card.label} {...card} />
                    ))}
                </div>

                {/* NEW (Point 10): Revenue trend chart */}
                <div className="bg-white rounded-xl border border-slate-100 p-6 mb-6">
                    <h2 className="text-base font-semibold text-slate-800 mb-4">Revenue Trend (Last 6 Months)</h2>
                    <RevenueTrendChart data={revenueTrend} loading={loadingTrend} />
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
                        <div className="border-t border-slate-100 pt-2">
                            {loadingRecent ? (
                                <div className="animate-pulse space-y-3 py-1">
                                    {[...Array(5)].map((_, i) => (
                                        <div key={i} className="flex items-center justify-between py-2">
                                            <div className="space-y-1.5">
                                                <div className="h-3.5 w-24 bg-slate-100 rounded" />
                                                <div className="h-3 w-32 bg-slate-100 rounded" />
                                            </div>
                                            <div className="h-3.5 w-16 bg-slate-100 rounded" />
                                        </div>
                                    ))}
                                </div>
                            ) : recentQuotations.length === 0 ? (
                                <EmptyState
                                    message="No quotations yet."
                                    linkText="Create your first one."
                                    onLinkClick={handleNewQuotation}
                                />
                            ) : (
                                recentQuotations.map((q) => (
                                    <RecentQuotationRow
                                        key={q.id}
                                        quotation={q}
                                        customerName={resolveCustomerName(q)}
                                        onClick={(quotation) => router.push(`/quotations/${quotation.id}`)}
                                    />
                                ))
                            )}
                        </div>
                    </div>

                    {/* By Status */}
                    <div className="bg-white rounded-xl border border-slate-100 p-6">
                        <h2 className="text-base font-semibold text-slate-800 mb-4">By Status</h2>
                        <div className="border-t border-slate-100 pt-2">
                            {loadingStatus ? (
                                <div className="animate-pulse space-y-1 py-1">
                                    {[...Array(4)].map((_, i) => (
                                        <div key={i} className="flex items-center justify-between py-2.5">
                                            <div className="h-5 w-16 bg-slate-100 rounded-full" />
                                            <div className="h-3.5 w-6 bg-slate-100 rounded" />
                                        </div>
                                    ))}
                                </div>
                            ) : !hasStatusData ? (
                                <EmptyState message="No data yet" />
                            ) : (
                                statusRows.map((row) => <StatusRow key={row.label} {...row} />)
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </AppShell>
    );
};

export default Dashboard;