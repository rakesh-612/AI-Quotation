"use client";

import { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { fetchQuotations } from "@/app/slices/DashboardSlice/DashboardSlice";
import AppShell from "../../sidebar/components/Sidebar";

// ── Status badge ─────────────────────────────────────────────
const STATUS_STYLES = {
    draft:    "bg-slate-100 text-slate-500",
    sent:     "bg-blue-50  text-blue-600",
    accepted: "bg-green-50 text-green-600",
    rejected: "bg-red-50   text-red-500",
};

const StatusBadge = ({ status }) => (
    <span className={`text-xs font-medium px-2.5 py-1 rounded-full capitalize ${STATUS_STYLES[status] ?? STATUS_STYLES.draft}`}>
        {status}
    </span>
);

// ── Filter tabs ──────────────────────────────────────────────
const TABS = ["All", "Draft", "Sent", "Accepted", "Rejected"];

const FilterTabs = ({ active, onChange }) => (
    <div className="flex items-center gap-1.5">
        {TABS.map((tab) => (
            <button
                key={tab}
                onClick={() => onChange(tab)}
                className={`text-sm font-medium px-4 py-2 rounded-lg transition-colors ${
                    active === tab
                        ? "bg-blue-600 text-white"
                        : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
                }`}
            >
                {tab}
            </button>
        ))}
    </div>
);

// ── Empty state ──────────────────────────────────────────────
const EmptyState = ({ onNew }) => (
    <div className="flex flex-col items-center justify-center py-20 gap-4">
        <p className="text-sm text-slate-400">No quotations found.</p>
        <button
            onClick={onNew}
            className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-5 py-2.5 rounded-lg transition-colors"
        >
            Create your first quotation
        </button>
    </div>
);

// ── Quotation row ────────────────────────────────────────────
const QuotationRow = ({ quotation, onClick }) => (
    <div
        onClick={() => onClick(quotation)}
        className="flex items-center justify-between px-6 py-4 border-b border-slate-100 last:border-none hover:bg-slate-50 cursor-pointer transition"
    >
        <div className="flex items-center gap-4">
            <span className="text-sm font-semibold text-slate-800">{quotation.quoteNumber}</span>
            <span className="text-sm text-slate-500">{quotation.customerName}</span>
        </div>
        <div className="flex items-center gap-6">
            <span className="text-sm text-slate-400">{quotation.validUntil}</span>
            <span className="text-sm font-medium text-slate-700">{quotation.grandTotal}</span>
            <StatusBadge status={quotation.status} />
        </div>
    </div>
);

// ── Main Component ───────────────────────────────────────────
const QuotationsList = () => {
    const dispatch  = useDispatch();
    const router    = useRouter();
    const quotations = useSelector((state) => state.quotation?.list ?? []);

    const [searchQuery, setSearchQuery] = useState("");
    const [activeTab,   setActiveTab]   = useState("All");
    const [loading,     setLoading]     = useState(false);

    useEffect(() => {
        setLoading(true);
        dispatch(fetchQuotations({
            onFetchQuotationsSuccess: () => setLoading(false),
            onFetchQuotationsFailure: () => setLoading(false),
            onFetchQuotationsError:   () => setLoading(false),
        }));
    }, [dispatch]);

    const filtered = quotations.filter((q) => {
        const matchTab =
            activeTab === "All" ||
            q.status?.toLowerCase() === activeTab.toLowerCase();

        const term = searchQuery.toLowerCase();
        const matchSearch =
            q.quoteNumber?.toLowerCase().includes(term) ||
            q.customerName?.toLowerCase().includes(term);

        return matchTab && matchSearch;
    });

    const handleNew       = () => router.push("/dashboard/quotations/new");
    const handleRowClick  = (q)  => router.push(`/dashboard/quotations/${q._id || q.id}`);

    return (
        <AppShell>
            <div className="flex-1 p-8 bg-[#F0EFEB] min-h-screen">
                {/* Header */}
                <div className="flex items-center justify-between mb-6">
                    <h1 className="text-2xl font-bold text-slate-800">Quotations</h1>
                    <button
                        onClick={handleNew}
                        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2.5 rounded-lg transition-colors"
                    >
                        <Plus size={15} />
                        New Quotation
                    </button>
                </div>

                {/* Search + Filters */}
                <div className="flex items-center gap-4 mb-5">
                    <div className="relative w-72">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Search by quote# or customer..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-9 pr-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-white placeholder:text-slate-300 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition"
                        />
                    </div>
                    <FilterTabs active={activeTab} onChange={setActiveTab} />
                </div>

                {/* Table */}
                <div className="bg-white rounded-xl border border-slate-100 overflow-hidden">
                    {loading ? (
                        <div className="flex items-center justify-center py-20 text-sm text-slate-400">
                            Loading...
                        </div>
                    ) : filtered.length === 0 ? (
                        <EmptyState onNew={handleNew} />
                    ) : (
                        filtered.map((q) => (
                            <QuotationRow
                                key={q._id || q.id}
                                quotation={q}
                                onClick={handleRowClick}
                            />
                        ))
                    )}
                </div>
            </div>
        </AppShell>
    );
};

export default QuotationsList;
