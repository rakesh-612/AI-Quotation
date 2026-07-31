"use client";

// ============================================================
// QuotationDetailView.js
// Shared "read" component for a single quotation.
//
// Used by:
//   1. app/(protected)/quotations/[id]/page.js   (variant="page")
//   2. QuotationViewModal.js — popup shown right after a quotation
//      is created from the AI generator flow (variant="modal")
//   3. Dashboard.js "Recent Quotations" row click -> navigates to
//      /quotations/{id} which renders this same component (variant="page")
//
// Backend behaviour this component relies on:
//   - QuotationItem now stores a product_name / hsn_code / gst_rate snapshot
//     (M-1), so line items display correctly even after a product is renamed
//     or deleted - no live product lookup needed.
//   - QuotationResponse returns a single `tax` percentage, not a CGST/SGST
//     split. We compute the 50/50 split client-side purely for display,
//     matching the UI shown in the AI-generation preview.
//   - PATCH /quotations/{id}/status now validates against a fixed enum
//     {draft, sent, approved, rejected} (H-8), so Accept / Reject / Reopen
//     all go through updateQuotationStatus with one of those values.
// ============================================================

import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import {
    Download,
    Send,
    Copy,
    Pencil,
    Trash2,
    CheckCircle2,
    XCircle,
    RotateCcw,
    Building2,
    Mail,
    Calendar,
    X,
} from "lucide-react";

import {
    fetchQuotationById,
    fetchQuotationItems,
    downloadQuotationPdf,
    sendQuotation,
    updateQuotationStatus,
    updateQuotation,
    deleteQuotation,
    duplicateQuotation,
} from "@/app/slices/QuotationSlice/QuotationSlice";
import { fetchCustomerById } from "@/app/slices/CustomerSlice/CustomerSlice";

const formatINR = (val) =>
    `₹${Number(val || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

const formatDate = (val) => {
    if (!val) return "-";
    try {
        return new Date(val).toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    } catch {
        return "-";
    }
};

const STATUS_STYLES = {
    draft: "bg-slate-100 text-slate-500",
    sent: "bg-blue-50 text-blue-600",
    approved: "bg-green-50 text-green-600",
    rejected: "bg-red-50 text-red-500",
};

const StatusBadge = ({ status }) => (
    <span
        className={`text-xs font-medium px-2.5 py-1 rounded-full capitalize ${
            STATUS_STYLES[status] ?? STATUS_STYLES.draft
        }`}
    >
        {status}
    </span>
);

// ── Loading skeleton ─────────────────────────────────────────
const DetailSkeleton = () => (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4 animate-pulse">
        <div className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-100 p-6 h-28" />
            <div className="bg-white rounded-xl border border-slate-100 p-6 h-48" />
        </div>
        <div className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-100 p-6 h-40" />
            <div className="bg-white rounded-xl border border-slate-100 p-6 h-28" />
        </div>
    </div>
);

// ── Inline edit panel (discount / tax — the only fields the
//    backend QuotationUpdate schema accepts besides status) ──
const EditPanel = ({ quotation, onCancel, onSaved }) => {
    const dispatch = useDispatch();
    const [discount, setDiscount] = useState(quotation.discount ?? 0);
    const [tax, setTax] = useState(quotation.tax ?? 18);
    const [validUntil, setValidUntil] = useState(
        quotation.validUntilRaw ? new Date(quotation.validUntilRaw).toISOString().slice(0, 10) : ""
    );
    const [saving, setSaving] = useState(false);

    // FIX: the `min="0"` HTML attribute only blocks the spinner arrows from
    // going negative — typing "-50" directly bypasses it entirely. Clamp
    // on every change instead of relying on the attribute alone.
    const handleDiscountChange = (e) => setDiscount(Math.max(0, Number(e.target.value) || 0));
    const handleTaxChange = (e) => setTax(Math.max(0, Number(e.target.value) || 0));

    const handleSave = () => {
        setSaving(true);
        dispatch(
            updateQuotation({
                param: {
                    quotationId: quotation.id,
                    discount: Math.max(0, Number(discount) || 0),
                    tax: Math.max(0, Number(tax) || 0),
                    valid_until: validUntil ? new Date(validUntil).toISOString() : undefined,
                },
                onUpdateQuotationSuccess: () => {
                    setSaving(false);
                    toast.success("Quotation updated successfully.");
                    onSaved();
                },
                onUpdateQuotationFailure: () => {
                    setSaving(false);
                    toast.error("Failed to update quotation.");
                },
                onUpdateQuotationError: () => {
                    setSaving(false);
                    toast.error("Something went wrong. Please try again.");
                },
            })
        );
    };

    return (
        <div className="bg-white rounded-xl border border-slate-100 p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-800">Edit Quotation</h2>
            <div className="grid grid-cols-2 gap-4">
                <div>
                    <label className="block text-xs text-slate-500 mb-1.5">Discount (₹)</label>
                    <input
                        type="number"
                        min="0"
                        value={discount}
                        onChange={handleDiscountChange}
                        className="w-full text-sm px-3 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    />
                </div>
                <div>
                    <label className="block text-xs text-slate-500 mb-1.5">GST Rate (%)</label>
                    <input
                        type="number"
                        min="0"
                        value={tax}
                        onChange={handleTaxChange}
                        className="w-full text-sm px-3 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    />
                </div>
            </div>
            <div>
                <label className="block text-xs text-slate-500 mb-1.5">Valid Until</label>
                <input
                    type="date"
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className="w-full text-sm px-3 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                />
            </div>
            <p className="text-xs text-slate-400">
                Note: line items cannot be edited once a quotation is created. To change
                products or quantities, create a new quotation.
            </p>
            <div className="flex items-center gap-3">
                <button
                    onClick={handleSave}
                    disabled={saving}
                    className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium px-5 py-2.5 rounded-lg transition-colors"
                >
                    {saving ? "Saving..." : "Save Changes"}
                </button>
                <button
                    onClick={onCancel}
                    disabled={saving}
                    className="text-sm font-medium px-5 py-2.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
                >
                    Cancel
                </button>
            </div>
        </div>
    );
};

// ============================================================
// MAIN COMPONENT
// ============================================================
const QuotationDetailView = ({ quotationId, variant = "page", onClose, initialEdit = false }) => {
    const dispatch = useDispatch();
    const router = useRouter();

    const quotation = useSelector((state) => state.quotation?.selected);
    const items = useSelector((state) => state.quotation?.items ?? []);
    const products = useSelector((state) => state.product?.list ?? []);
    const selectedCustomer = useSelector((state) => state.customer?.selected);

    const [loading, setLoading] = useState(true);
    const [editing, setEditing] = useState(initialEdit);
    const [downloading, setDownloading] = useState(false);
    const [sending, setSending] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [duplicating, setDuplicating] = useState(false);
    const [updatingStatus, setUpdatingStatus] = useState(false);

    // ── Load everything the detail view needs ────────────────
    useEffect(() => {
        if (!quotationId) return;
        let pending = 2;

        setLoading(true);

        const maybeDone = () => {
            pending -= 1;
            if (pending <= 0) setLoading(false);
        };

        dispatch(
            fetchQuotationById({
                param: { quotationId },
                onFetchQuotationByIdSuccess: maybeDone,
                onFetchQuotationByIdFailure: () => {
                    maybeDone();
                    toast.error("Failed to load quotation.");
                },
                onFetchQuotationByIdError: () => {
                    maybeDone();
                    toast.error("Something went wrong loading the quotation.");
                },
            })
        );

        dispatch(
            fetchQuotationItems({
                param: { quotationId },
                onFetchQuotationItemsSuccess: maybeDone,
                onFetchQuotationItemsFailure: maybeDone,
                onFetchQuotationItemsError: maybeDone,
            })
        );

        // FIX (M-5, M-1): the `fetchProducts({ limit: 1000 })` call is gone.
        // Line items now carry their own product_name / hsn_code / gst_rate
        // snapshot, so we no longer download the whole product catalogue just
        // to label six rows. The customer header is resolved by a single
        // fetchCustomerById below (and the quotation itself carries
        // customer_name as a fallback).
    }, [dispatch, quotationId]);

    // Resolve customer details once we know the quotation's customer_id
    useEffect(() => {
        if (quotation?.customerId) {
            dispatch(
                fetchCustomerById({
                    param: { customerId: quotation.customerId },
                    onFetchCustomerByIdSuccess: () => {},
                    onFetchCustomerByIdFailure: () => {},
                    onFetchCustomerByIdError: () => {},
                })
            );
        }
    }, [dispatch, quotation?.customerId]);

    // Only a fallback for legacy rows created before the snapshot columns
    // existed; normally the store's product list is empty here and line items
    // describe themselves.
    const productLookup = useMemo(
        () =>
            products.reduce((acc, p) => {
                acc[p.id] = p;
                return acc;
            }, {}),
        [products]
    );

    // GST split for display only — backend stores a single `tax` %.
    const taxAmount = useMemo(() => {
        if (!quotation) return 0;
        return (quotation.grandTotal ?? 0) - (quotation.subtotal ?? 0) + (quotation.discount ?? 0);
    }, [quotation]);
    const halfTax = taxAmount / 2;

    // ── Actions ───────────────────────────────────────────────
    const handleDownloadPdf = () => {
        setDownloading(true);
        dispatch(
            downloadQuotationPdf({
                param: {
                    quotationId,
                    fileName: `${quotation?.quoteNumber || "quotation"}.pdf`,
                },
                onDownloadQuotationPdfSuccess: () => {
                    setDownloading(false);
                    toast.success("PDF downloaded.");
                },
                onDownloadQuotationPdfFailure: () => {
                    setDownloading(false);
                    toast.error("Failed to download PDF.");
                },
                onDownloadQuotationPdfError: () => {
                    setDownloading(false);
                    toast.error("Something went wrong. Please try again.");
                },
            })
        );
    };

    const handleSendToCustomer = () => {
        if (!selectedCustomer?.email) {
            toast.error("This customer has no email address on file.");
            return;
        }
        setSending(true);
        dispatch(
            sendQuotation({
                param: { quotationId },
                onSendQuotationSuccess: () => {
                    setSending(false);
                    toast.success(`Quotation emailed to ${selectedCustomer.email}.`);
                },
                onSendQuotationFailure: () => {
                    setSending(false);
                    toast.error("Failed to send quotation email.");
                },
                onSendQuotationError: () => {
                    setSending(false);
                    toast.error("Something went wrong. Please try again.");
                },
            })
        );
    };

    const handleStatusChange = (status) => {
        setUpdatingStatus(true);
        dispatch(
            updateQuotationStatus({
                param: { quotationId, status },
                onUpdateQuotationStatusSuccess: () => {
                    setUpdatingStatus(false);
                    toast.success(`Quotation marked as ${status}.`);
                },
                onUpdateQuotationStatusFailure: (data) => {
                    setUpdatingStatus(false);
                    toast.error(data?.detail || "Failed to update status.");
                },
                onUpdateQuotationStatusError: () => {
                    setUpdatingStatus(false);
                    toast.error("Something went wrong. Please try again.");
                },
            })
        );
    };

    // NEW (Point 10) — "Duplicate Quotation": delegates to the
    // duplicateQuotation saga, which fetches the source quotation + items
    // and creates a fresh draft from them in one action (new quotation
    // number, status reset to draft, fresh 15-day validity window via the
    // backend's own default).
    const handleDuplicate = () => {
        setDuplicating(true);
        dispatch(
            duplicateQuotation({
                param: { quotationId },
                onDuplicateQuotationSuccess: (newQuotation) => {
                    setDuplicating(false);
                    toast.success(`Duplicated as ${newQuotation.quoteNumber}.`);
                    router.push(`/quotations/${newQuotation.id}`);
                },
                onDuplicateQuotationFailure: (data) => {
                    setDuplicating(false);
                    toast.error(data?.detail || "Failed to duplicate quotation.");
                },
                onDuplicateQuotationError: () => {
                    setDuplicating(false);
                    toast.error("Something went wrong. Please try again.");
                },
            })
        );
    };

    const handleDelete = () => {
        if (!window.confirm(`Delete quotation "${quotation?.quoteNumber}"? This cannot be undone.`)) {
            return;
        }
        setDeleting(true);
        dispatch(
            deleteQuotation({
                param: { quotationId },
                onDeleteQuotationSuccess: () => {
                    setDeleting(false);
                    toast.success("Quotation deleted successfully.");
                    if (variant === "modal" && onClose) {
                        onClose();
                    } else {
                        router.push("/quotations");
                    }
                },
                onDeleteQuotationFailure: () => {
                    setDeleting(false);
                    toast.error("Failed to delete quotation.");
                },
                onDeleteQuotationError: () => {
                    setDeleting(false);
                    toast.error("Something went wrong. Please try again.");
                },
            })
        );
    };

    // ── Render ────────────────────────────────────────────────
    if (loading) {
        return (
            <div className={variant === "page" ? "flex-1 p-8" : "p-6"}>
                <DetailSkeleton />
            </div>
        );
    }

    if (!quotation) {
        return (
            <div className={variant === "page" ? "flex-1 p-8" : "p-6"}>
                <div className="bg-white rounded-xl border border-slate-100 p-10 text-center text-sm text-slate-400">
                    Quotation not found.
                </div>
            </div>
        );
    }

    const isDraftOrSent = quotation.status === "draft" || quotation.status === "sent";

    return (
        <div className={variant === "page" ? "flex-1 p-8" : "p-6"}>
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                    {variant === "modal" ? (
                        <button
                            onClick={onClose}
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400"
                        >
                            <X size={18} />
                        </button>
                    ) : null}
                    <div>
                        <h1 className="text-xl font-bold text-slate-800">{quotation.quoteNumber}</h1>
                        <p className="text-xs text-slate-400 mt-0.5">
                            Created {formatDate(quotation.createdAt)}
                        </p>
                    </div>
                    <StatusBadge status={quotation.status} />
                </div>

                {/* Primary actions */}
                <div className="flex items-center gap-2">
                    <button
                        onClick={handleDownloadPdf}
                        disabled={downloading}
                        className="flex items-center gap-1.5 text-sm font-medium px-3.5 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-50 transition-colors"
                    >
                        <Download size={14} />
                        {downloading ? "Downloading..." : "Download PDF"}
                    </button>
                    <button
                        onClick={handleSendToCustomer}
                        disabled={sending}
                        className="flex items-center gap-1.5 text-sm font-medium px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white transition-colors"
                    >
                        <Send size={14} />
                        {sending ? "Sending..." : "Send to Customer"}
                    </button>
                    <button
                        onClick={() => setEditing((v) => !v)}
                        title="Edit quotation"
                        className="p-2.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 transition-colors"
                    >
                        <Pencil size={15} />
                    </button>
                    <button
                        onClick={handleDuplicate}
                        disabled={duplicating}
                        title="Duplicate quotation"
                        className="p-2.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-50 transition-colors"
                    >
                        <Copy size={15} />
                    </button>
                    <button
                        onClick={handleDelete}
                        disabled={deleting}
                        title="Delete quotation"
                        className="p-2.5 rounded-lg border border-slate-200 text-red-500 hover:bg-red-50 disabled:opacity-50 transition-colors"
                    >
                        <Trash2 size={15} />
                    </button>
                </div>
            </div>

            {/* Accept / Reject flow — only actionable while draft/sent */}
            {isDraftOrSent && (
                <div className="flex items-center gap-2 mb-6">
                    <button
                        onClick={() => handleStatusChange("approved")}
                        disabled={updatingStatus}
                        className="flex items-center gap-1.5 text-sm font-medium px-4 py-2 rounded-lg bg-green-50 text-green-600 hover:bg-green-100 disabled:opacity-50 transition-colors"
                    >
                        <CheckCircle2 size={14} /> Accept
                    </button>
                    <button
                        onClick={() => handleStatusChange("rejected")}
                        disabled={updatingStatus}
                        className="flex items-center gap-1.5 text-sm font-medium px-4 py-2 rounded-lg bg-red-50 text-red-500 hover:bg-red-100 disabled:opacity-50 transition-colors"
                    >
                        <XCircle size={14} /> Reject
                    </button>
                </div>
            )}

            {/* FIX (L-9): Accept/Reject used to be a one-way door - once a
                quotation was approved or rejected there was no way back, so a
                misclick or a customer changing their mind meant re-creating the
                whole quotation. A decided quotation can now be reopened to
                draft (the status enum already permits it; H-8). */}
            {!isDraftOrSent && (
                <div className="flex items-center gap-2 mb-6">
                    <button
                        onClick={() => handleStatusChange("draft")}
                        disabled={updatingStatus}
                        className="flex items-center gap-1.5 text-sm font-medium px-4 py-2 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 disabled:opacity-50 transition-colors"
                    >
                        <RotateCcw size={14} /> Reopen
                    </button>
                </div>
            )}

            {editing && (
                <div className="mb-6">
                    <EditPanel
                        quotation={quotation}
                        onCancel={() => setEditing(false)}
                        onSaved={() => setEditing(false)}
                    />
                </div>
            )}

            {/* Body */}
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4">
                <div className="space-y-4">
                    {/* Customer card */}
                    <div className="bg-white rounded-xl border border-slate-100 p-6">
                        <h2 className="text-base font-semibold text-slate-800 mb-4">Customer</h2>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="flex items-start gap-2">
                                <Building2 size={15} className="text-slate-400 mt-0.5" />
                                <div>
                                    <p className="text-xs text-slate-400">Company</p>
                                    <p className="text-sm font-medium text-slate-800">
                                        {selectedCustomer?.companyName ||
                                            quotation.customerName ||
                                            `Customer #${quotation.customerId}`}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-start gap-2">
                                <Mail size={15} className="text-slate-400 mt-0.5" />
                                <div>
                                    <p className="text-xs text-slate-400">Email</p>
                                    <p className="text-sm font-medium text-slate-800">
                                        {selectedCustomer?.email || "—"}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Line items */}
                    <div className="bg-white rounded-xl border border-slate-100 overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-100">
                            <h2 className="text-base font-semibold text-slate-800">Line Items</h2>
                        </div>
                        <div className="overflow-x-auto">
                        <table className="w-full text-sm min-w-[640px]">
                            <thead>
                                <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
                                    <th className="px-6 py-3 font-medium">#</th>
                                    <th className="px-6 py-3 font-medium">Description</th>
                                    <th className="px-6 py-3 font-medium text-right">Qty</th>
                                    <th className="px-6 py-3 font-medium text-right">Unit Price</th>
                                    <th className="px-6 py-3 font-medium text-right">GST%</th>
                                    <th className="px-6 py-3 font-medium text-right">Amount</th>
                                </tr>
                            </thead>
                            <tbody>
                                {items.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-6 py-8 text-center text-slate-400">
                                            No line items.
                                        </td>
                                    </tr>
                                ) : (
                                    items.map((item, idx) => {
                                        // FIX (M-1): use the line item's own
                                        // name/GST snapshot, captured at creation
                                        // time, instead of looking the product up
                                        // live - so a renamed or deleted product
                                        // doesn't turn a historic quotation into
                                        // "Product #12". Falls back to the live
                                        // product only for legacy rows that
                                        // predate the snapshot columns.
                                        const legacy = productLookup[item.product_id];
                                        const name = item.product_name || legacy?.productName || `Product #${item.product_id}`;
                                        const gst = item.gst_rate != null ? `${item.gst_rate}%` : (legacy?.gstRate ?? "18%");
                                        return (
                                            <tr key={item.id} className="border-b border-slate-50 last:border-none">
                                                <td className="px-6 py-3 text-slate-400">{idx + 1}</td>
                                                <td className="px-6 py-3 font-medium text-slate-800">
                                                    {name}
                                                </td>
                                                <td className="px-6 py-3 text-right">{item.quantity}</td>
                                                <td className="px-6 py-3 text-right">{formatINR(item.unit_price)}</td>
                                                <td className="px-6 py-3 text-right">
                                                    {gst}
                                                </td>
                                                <td className="px-6 py-3 text-right font-medium">
                                                    {formatINR(item.line_total)}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                        </div>
                    </div>
                </div>

                {/* Right column */}
                <div className="space-y-4">
                    <div className="bg-white rounded-xl border border-slate-100 p-6">
                        <h2 className="text-base font-semibold text-slate-800 mb-4">GST Summary</h2>
                        <div className="space-y-2.5 text-sm">
                            <div className="flex items-center justify-between">
                                <span className="text-slate-500">Subtotal</span>
                                <span className="font-medium text-slate-800">{formatINR(quotation.subtotal)}</span>
                            </div>
                            {quotation.discount > 0 && (
                                <div className="flex items-center justify-between">
                                    <span className="text-slate-500">Discount</span>
                                    <span className="font-medium text-slate-800">
                                        - {formatINR(quotation.discount)}
                                    </span>
                                </div>
                            )}
                            <div className="flex items-center justify-between">
                                <span className="text-slate-500">CGST</span>
                                <span className="font-medium text-slate-800">{formatINR(halfTax)}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-slate-500">SGST</span>
                                <span className="font-medium text-slate-800">{formatINR(halfTax)}</span>
                            </div>
                            <div className="border-t border-slate-100 pt-2.5 flex items-center justify-between">
                                <span className="font-semibold text-slate-800">Grand Total</span>
                                <span className="font-semibold text-blue-600">
                                    {formatINR(quotation.grandTotal)}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-xl border border-slate-100 p-6">
                        <h2 className="text-base font-semibold text-slate-800 mb-4">Details</h2>
                        <div className="space-y-3">
                            <div className="flex items-start gap-2">
                                <Calendar size={15} className="text-slate-400 mt-0.5" />
                                <div>
                                    <p className="text-xs text-slate-400">Created</p>
                                    <p className="text-sm font-medium text-slate-800">
                                        {formatDate(quotation.createdAt)}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-start gap-2">
                                <Calendar size={15} className="text-slate-400 mt-0.5" />
                                <div>
                                    <p className="text-xs text-slate-400">Valid Until</p>
                                    <p className="text-sm font-medium text-slate-800">
                                        {/* FIX (L-6): dropped the dead `|| "—"`.
                                            formatDate() already returns "-" for a
                                            null/invalid date, so the fallback could
                                            never fire (a non-empty string is always
                                            truthy) - it just implied a code path
                                            that didn't exist. */}
                                        {formatDate(quotation.validUntilRaw)}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default QuotationDetailView;