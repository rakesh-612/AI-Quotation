"use client";

import { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import { Plus, Search, Eye, Pencil, Copy, Trash2, ChevronLeft, ChevronRight } from "lucide-react";
import { fetchQuotations, duplicateQuotation, deleteQuotation } from "@/app/slices/QuotationSlice/QuotationSlice";
import { fetchCustomers } from "@/app/slices/CustomerSlice/CustomerSlice";
import AppShell from "../../sidebar/components/Sidebar";

const PAGE_LIMIT = 10;

const formatINR = (val) =>
    `₹${Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const STATUS_STYLES = {
    draft: "bg-slate-100 text-slate-500",
    sent: "bg-blue-50  text-blue-600",
    approved: "bg-green-50 text-green-600",
    rejected: "bg-red-50   text-red-500",
};

const StatusBadge = ({ status }) => (
    <span className={`text-xs font-medium px-2.5 py-1 rounded-full capitalize ${STATUS_STYLES[status] ?? STATUS_STYLES.draft}`}>
        {status}
    </span>
);

const TABS = [
    { label: "All", value: "All" },
    { label: "Draft", value: "draft" },
    { label: "Sent", value: "sent" },
    { label: "Accepted", value: "approved" },
    { label: "Rejected", value: "rejected" },
];

const FilterTabs = ({ active, onChange }) => (
    <div className="flex items-center gap-1.5">
        {TABS.map((tab) => (
            <button
                key={tab.value}
                onClick={() => onChange(tab.value)}
                className={`text-sm font-medium px-4 py-2 rounded-lg transition-colors ${active === tab.value
                        ? "bg-blue-600 text-white"
                        : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
                    }`}
            >
                {tab.label}
            </button>
        ))}
    </div>
);

const EmptyState = ({ onNew, filtered }) => (
    <div className="flex flex-col items-center justify-center py-20 gap-4">
        <p className="text-sm text-slate-400">
            {filtered ? "No quotations match your search/filter." : "No quotations found."}
        </p>
        {!filtered && (
            <button
                onClick={onNew}
                className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-5 py-2.5 rounded-lg transition-colors"
            >
                Create your first quotation
            </button>
        )}
    </div>
);

const ListSkeleton = () => (
    <div className="animate-pulse">
        {[...Array(6)].map((_, i) => (
            <div key={i} className="flex items-center justify-between px-6 py-4 border-b border-slate-100 last:border-none">
                <div className="flex items-center gap-4">
                    <div className="h-4 w-20 bg-slate-100 rounded" />
                    <div className="h-4 w-32 bg-slate-100 rounded" />
                </div>
                <div className="flex items-center gap-6">
                    <div className="h-4 w-16 bg-slate-100 rounded" />
                    <div className="h-6 w-16 bg-slate-100 rounded-full" />
                </div>
            </div>
        ))}
    </div>
);

const PaginationBar = ({ page, hasNext, onPrev, onNext, disabled }) => (
    <div className="flex items-center justify-between px-6 py-3 border-t border-slate-100">
        <span className="text-xs text-slate-400">Page {page}</span>
        <div className="flex items-center gap-2">
            <button
                onClick={onPrev}
                disabled={disabled || page <= 1}
                className="flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
                <ChevronLeft size={13} /> Prev
            </button>
            <button
                onClick={onNext}
                disabled={disabled || !hasNext}
                className="flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
                Next <ChevronRight size={13} />
            </button>
        </div>
    </div>
);

const QuotationRow = ({ quotation, customerName, onView, onEdit, onDuplicate, onDelete, deleting, duplicating }) => (
    <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 last:border-none hover:bg-slate-50 transition group">
        <div onClick={() => onView(quotation)} className="flex items-center gap-4 flex-1 cursor-pointer">
            <span className="text-sm font-semibold text-blue-600">{quotation.quoteNumber}</span>
            <span className="text-sm text-slate-500">{customerName}</span>
        </div>
        <div className="flex items-center gap-6">
            {quotation.validUntil && (
                <span className="text-sm text-slate-400">{quotation.validUntil}</span>
            )}
            <span className="text-sm font-medium text-slate-700">{formatINR(quotation.grandTotal)}</span>
            <StatusBadge status={quotation.status} />
            <div className="flex items-center gap-1">
                <button
                    onClick={(e) => { e.stopPropagation(); onView(quotation); }}
                    title="View quotation"
                    className="p-2 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                >
                    <Eye size={14} />
                </button>
                <button
                    onClick={(e) => { e.stopPropagation(); onEdit(quotation); }}
                    title="Edit quotation"
                    className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                >
                    <Pencil size={14} />
                </button>
                <button
                    onClick={(e) => { e.stopPropagation(); onDuplicate(quotation); }}
                    title="Duplicate quotation"
                    disabled={duplicating}
                    className="p-2 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 disabled:opacity-50 transition-colors"
                >
                    <Copy size={14} />
                </button>
                <button
                    onClick={(e) => { e.stopPropagation(); onDelete(quotation); }}
                    title="Delete quotation"
                    disabled={deleting}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-50 transition-colors"
                >
                    <Trash2 size={14} />
                </button>
            </div>
        </div>
    </div>
);

const QuotationsList = () => {
    const dispatch = useDispatch();
    const router = useRouter();

    const quotations = useSelector((state) => state.quotation?.list ?? []);
    const customers = useSelector((state) => state.customer?.list ?? []);

    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    const [activeTab, setActiveTab] = useState("All");
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [deletingId, setDeletingId] = useState(null);
    const [duplicatingId, setDuplicatingId] = useState(null);

    useEffect(() => {
        const handle = setTimeout(() => {
            setSearch(searchInput.trim());
            setPage(1);
        }, 400);
        return () => clearTimeout(handle);
    }, [searchInput]);

    useEffect(() => { setPage(1); }, [activeTab]);

    useEffect(() => {
        dispatch(fetchCustomers({
            param: { limit: 1000 },
            onFetchCustomersSuccess: () => { },
            onFetchCustomersFailure: () => { },
            onFetchCustomersError: () => { },
        }));
    }, [dispatch]);

    const customerLookup = customers.reduce((acc, c) => {
        acc[c._id || c.id] = c.companyName;
        return acc;
    }, {});

    const fetchList = () => {
        setLoading(true);
        dispatch(fetchQuotations({
            param: {
                page,
                limit: PAGE_LIMIT + 1,
                search: search || undefined,
                status: activeTab === "All" ? undefined : activeTab,
                customerLookup,
            },
            onFetchQuotationsSuccess: () => setLoading(false),
            onFetchQuotationsFailure: () => setLoading(false),
            onFetchQuotationsError: () => setLoading(false),
        }));
    };

    useEffect(() => {
        fetchList();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dispatch, page, search, activeTab, customers.length]);

    const resolveCustomerName = (q) =>
        customerLookup[q.customerId] || q.customerName || `Customer #${q.customerId}`;

    const clientFiltered = search
        ? quotations.filter(
              (q) =>
                  q.quoteNumber?.toLowerCase().includes(search.toLowerCase()) ||
                  resolveCustomerName(q)?.toLowerCase().includes(search.toLowerCase())
          )
        : quotations;

    const hasNext = clientFiltered.length > PAGE_LIMIT;
    const visible = clientFiltered.slice(0, PAGE_LIMIT);

    const handleNew = () => router.push("/new-quotation");
    const handleView = (q) => router.push(`/quotations/${q._id || q.id}`);
    const handleEdit = (q) => router.push(`/quotations/${q._id || q.id}?edit=1`);

    // NEW (Point 10) — "Duplicate Quotation": delegates to the
    // duplicateQuotation saga (fetches source quotation + items, creates
    // a fresh draft from them in one action).
    const handleDuplicate = (quotation) => {
        const id = quotation._id || quotation.id;
        setDuplicatingId(id);
        dispatch(
            duplicateQuotation({
                param: { quotationId: id, customerLookup },
                onDuplicateQuotationSuccess: (newQuotation) => {
                    setDuplicatingId(null);
                    toast.success(`Duplicated as ${newQuotation.quoteNumber}.`);
                    router.push(`/quotations/${newQuotation.id}`);
                },
                onDuplicateQuotationFailure: (data) => {
                    setDuplicatingId(null);
                    toast.error(data?.detail || "Failed to duplicate quotation.");
                },
                onDuplicateQuotationError: () => {
                    setDuplicatingId(null);
                    toast.error("Something went wrong. Please try again.");
                },
            })
        );
    };

    const handleDelete = (quotation) => {
        const id = quotation._id || quotation.id;
        if (!window.confirm(`Delete quotation "${quotation.quoteNumber}"? This cannot be undone.`)) return;

        setDeletingId(id);
        dispatch(deleteQuotation({
            param: { quotationId: id },
            onDeleteQuotationSuccess: () => {
                setDeletingId(null);
                toast.success("Quotation deleted successfully.");
                if (visible.length === 1 && page > 1) setPage((p) => p - 1);
                else fetchList();
            },
            onDeleteQuotationFailure: () => {
                setDeletingId(null);
                toast.error("Failed to delete quotation. Please try again.");
            },
            onDeleteQuotationError: () => {
                setDeletingId(null);
                toast.error("Something went wrong. Please try again.");
            },
        }));
    };

    return (
        <AppShell>
            <div className="flex-1 p-8 bg-[#F0EFEB] min-h-screen">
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

                <div className="flex items-center gap-4 mb-5">
                    <div className="relative w-72">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Search by quote# or customer..."
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            className="w-full pl-9 pr-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-white placeholder:text-slate-300 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition"
                        />
                    </div>
                    <FilterTabs active={activeTab} onChange={setActiveTab} />
                </div>

                <div className="bg-white rounded-xl border border-slate-100 overflow-hidden">
                    {loading ? (
                        <ListSkeleton />
                    ) : visible.length === 0 ? (
                        <EmptyState onNew={handleNew} filtered={Boolean(search) || activeTab !== "All"} />
                    ) : (
                        <>
                            {visible.map((q) => (
                                <QuotationRow
                                    key={q._id || q.id}
                                    quotation={q}
                                    customerName={resolveCustomerName(q)}
                                    onView={handleView}
                                    onEdit={handleEdit}
                                    onDuplicate={handleDuplicate}
                                    onDelete={handleDelete}
                                    deleting={deletingId === (q._id || q.id)}
                                    duplicating={duplicatingId === (q._id || q.id)}
                                />
                            ))}
                            <PaginationBar
                                page={page}
                                hasNext={hasNext}
                                onPrev={() => setPage((p) => Math.max(1, p - 1))}
                                onNext={() => setPage((p) => p + 1)}
                                disabled={loading}
                            />
                        </>
                    )}
                </div>
            </div>
        </AppShell>
    );
};

export default QuotationsList;