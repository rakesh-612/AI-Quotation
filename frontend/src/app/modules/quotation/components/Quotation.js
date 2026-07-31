"use client";

// ============================================================
// Quotation.js  (exported as NewQuotation)
// Route: /new-quotation and /new-quotation/create both render this.
//
// Flow:
//   1. Pick a customer.
//   2. Either:
//        a) Type a free-text requirement and click "Generate Line Items"
//           -> POST /ai-quotation/generate -> review matched products
//           -> "Add to Quotation" merges them into the line items table.
//        b) Add products manually via the dropdown.
//   3. Adjust discount / GST, see the live Summary panel.
//   4. "Save as Draft" -> POST /quotations/ -> on success, opens the same
//      detail view built in Point 1 as a popup (Case-1 of the requirements).
// ============================================================

import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import { Sparkles, Plus, Trash2, Save, AlertTriangle, CheckCircle2 } from "lucide-react";

import { fetchCustomers } from "@/app/slices/CustomerSlice/CustomerSlice";
import { fetchProducts } from "@/app/slices/ProductSlice/ProductSlice";
import { generateAiQuotation, createQuotation } from "@/app/slices/QuotationSlice/QuotationSlice";
import QuotationViewModal from "./QuotationViewModal";

const formatINR = (val) =>
    `₹${Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const inputCls =
    "w-full text-sm px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white placeholder:text-slate-300 text-slate-700 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition";

const NewQuotation = () => {
    const dispatch = useDispatch();
    const router = useRouter();

    const customers = useSelector((state) => state.customer?.list ?? []);
    const products = useSelector((state) => state.product?.list ?? []);

    const [customerId, setCustomerId] = useState("");
    const [requirement, setRequirement] = useState("");
    const [discount, setDiscount] = useState(0);
    const [tax, setTax] = useState(18);
    // NEW (Point 10) — defaults to 15 days out, matching the backend's
    // own default when this is left unset, so the field shown here is
    // never misleading about what will actually be saved.
    const [validUntil, setValidUntil] = useState(() => {
        const d = new Date();
        d.setDate(d.getDate() + 15);
        return d.toISOString().slice(0, 10);
    });

    const [lineItems, setLineItems] = useState([]); // { product_id, productName, quantity, unitPrice, gstRate, fromAi }
    const [manualProductId, setManualProductId] = useState("");
    const [manualQty, setManualQty] = useState(1);

    const [aiReview, setAiReview] = useState(null); // { items, unmatched_products }
    const [aiLoading, setAiLoading] = useState(false);
    const [aiError, setAiError] = useState("");
    const [activeMode, setActiveMode] = useState("ai"); // "ai" | "manual"

    const [loadingLookups, setLoadingLookups] = useState(true);
    const [saving, setSaving] = useState(false);
    const [createdQuotationId, setCreatedQuotationId] = useState(null);

    // ── Load customers + products ─────────────────────────────
    useEffect(() => {
        let pending = 2;
        const done = () => {
            pending -= 1;
            if (pending <= 0) setLoadingLookups(false);
        };

        dispatch(
            fetchCustomers({
                param: { limit: 1000 },
                onFetchCustomersSuccess: done,
                onFetchCustomersFailure: done,
                onFetchCustomersError: done,
            })
        );
        dispatch(
            fetchProducts({
                param: { limit: 1000 },
                onFetchProductsSuccess: done,
                onFetchProductsFailure: done,
                onFetchProductsError: done,
            })
        );
    }, [dispatch]);

    // ── AI Generate ────────────────────────────────────────────
    const handleGenerate = () => {
        const trimmed = requirement.trim();
        if (!trimmed) return;

        setAiLoading(true);
        setAiError("");
        setAiReview(null);

        dispatch(
            generateAiQuotation({
                param: { requirement: trimmed },
                onGenerateAiQuotationSuccess: (data) => {
                    setAiLoading(false);
                    setAiReview(data);
                    if ((data?.items || []).length === 0) {
                        // NOTE: a fully-up-to-date backend returns
                        // `unmatched_products` listing exactly which extracted
                        // names didn't match your catalog. If your deployed
                        // backend predates that field, this still tells the
                        // user *something* useful instead of silently doing
                        // nothing.
                        const named = data?.unmatched_products?.length
                            ? ` (${data.unmatched_products.join(", ")})`
                            : "";
                        toast.error(
                            `No matching products found in your catalog${named}. Add them as products first, or use the Manual tab.`
                        );
                    }
                },
                onGenerateAiQuotationFailure: (data) => {
                    setAiLoading(false);
                    setAiError(data?.detail || "AI matching failed. Please try again or add items manually.");
                },
                onGenerateAiQuotationError: (error) => {
                    setAiLoading(false);
                    // Backend returns a real reason via HTTPException detail
                    // (see ai_quotation.py / quotation_ai_service.py fixes) —
                    // surface that instead of a generic message.
                    const detail = error?.response?.data?.detail;
                    setAiError(detail || "AI matching failed. Please try again or add items manually.");
                },
            })
        );
    };

    const handleAddAiItemsToQuotation = () => {
        if (!aiReview?.items?.length) return;

        setLineItems((prev) => {
            const next = [...prev];
            aiReview.items.forEach((item) => {
                const existingIdx = next.findIndex((li) => li.product_id === item.product_id);
                if (existingIdx >= 0) {
                    next[existingIdx] = {
                        ...next[existingIdx],
                        quantity: next[existingIdx].quantity + item.quantity,
                    };
                } else {
                    next.push({
                        product_id: item.product_id,
                        productName: item.product_name,
                        quantity: item.quantity,
                        unitPrice: item.unit_price,
                        fromAi: true,
                    });
                }
            });
            return next;
        });

        toast.success(`${aiReview.items.length} item(s) added to quotation.`);
        setAiReview(null);
        setRequirement("");
    };

    // ── Manual add ─────────────────────────────────────────────
    const handleManualAdd = () => {
        if (!manualProductId || manualQty <= 0) return;
        const product = products.find((p) => String(p.id) === String(manualProductId));
        if (!product) return;

        setLineItems((prev) => {
            const existingIdx = prev.findIndex((li) => li.product_id === product.id);
            if (existingIdx >= 0) {
                const next = [...prev];
                next[existingIdx] = {
                    ...next[existingIdx],
                    quantity: next[existingIdx].quantity + Number(manualQty),
                };
                return next;
            }
            return [
                ...prev,
                {
                    product_id: product.id,
                    productName: product.productName,
                    quantity: Number(manualQty),
                    unitPrice: product.basePrice,
                    fromAi: false,
                },
            ];
        });

        setManualProductId("");
        setManualQty(1);
    };

    const handleQtyChange = (productId, qty) => {
        setLineItems((prev) =>
            prev.map((li) => (li.product_id === productId ? { ...li, quantity: Math.max(1, Number(qty) || 1) } : li))
        );
    };

    const handleRemoveItem = (productId) => {
        setLineItems((prev) => prev.filter((li) => li.product_id !== productId));
    };

    // ── Totals (live summary) ───────────────────────────────────
    const subtotal = useMemo(
        () => lineItems.reduce((sum, li) => sum + li.quantity * li.unitPrice, 0),
        [lineItems]
    );
    const taxAmount = useMemo(
        () => ((subtotal - Number(discount || 0)) * Number(tax || 0)) / 100,
        [subtotal, discount, tax]
    );
    const grandTotal = subtotal - Number(discount || 0) + taxAmount;
    const halfTax = taxAmount / 2;

    // ── Save ─────────────────────────────────────────────────
    // FIX: previously this only checked customer+items+saving, so once a
    // quotation was successfully created and the view popup opened, the
    // form underneath was still fully interactive — clicking "Save as
    // Draft" again would create a second, duplicate quotation with the
    // same items before the user navigated away. Now locked once
    // createdQuotationId is set.
    const canSave = Boolean(customerId) && lineItems.length > 0 && !saving && !createdQuotationId;

    const handleSave = () => {
        if (!canSave) return;
        setSaving(true);

        dispatch(
            createQuotation({
                param: {
                    customer_id: Number(customerId),
                    discount: Number(discount) || 0,
                    tax: Number(tax) || 0,
                    valid_until: validUntil ? new Date(validUntil).toISOString() : undefined,
                    items: lineItems.map((li) => ({
                        product_id: li.product_id,
                        quantity: li.quantity,
                    })),
                },
                onCreateQuotationSuccess: (quotation) => {
                    setSaving(false);
                    toast.success("Quotation saved as draft.");
                    setCreatedQuotationId(quotation.id);
                },
                onCreateQuotationFailure: (data) => {
                    setSaving(false);
                    toast.error(data?.detail || "Failed to save quotation.");
                },
                onCreateQuotationError: () => {
                    setSaving(false);
                    toast.error("Something went wrong. Please try again.");
                },
            })
        );
    };

    const handleCloseViewModal = () => {
        setCreatedQuotationId(null);
        router.push("/quotations");
    };

    return (
        <>
            <div className="flex-1 p-4 sm:p-6 lg:p-8 bg-[#F0EFEB] min-h-screen">
                <h1 className="text-2xl font-bold text-slate-800 mb-6">New Quotation</h1>

                <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4">
                    {/* ── Left column ─────────────────────────── */}
                    <div className="space-y-4">
                        {/* Customer */}
                        <div className="bg-white rounded-xl border border-slate-100 p-6">
                            <label className="block text-sm font-semibold text-slate-800 mb-2">Customer</label>
                            {loadingLookups ? (
                                <div className="h-10 bg-slate-100 rounded-lg animate-pulse" />
                            ) : (
                                <select
                                    value={customerId}
                                    onChange={(e) => setCustomerId(e.target.value)}
                                    className={inputCls}
                                >
                                    <option value="">Select a customer...</option>
                                    {customers.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.companyName}
                                        </option>
                                    ))}
                                </select>
                            )}
                            {customers.length === 0 && !loadingLookups && (
                                <p className="text-xs text-amber-600 mt-2">
                                    No customers yet — add one from the Customers page first.
                                </p>
                            )}
                        </div>

                        {/* Mode tabs */}
                        <div className="bg-white rounded-xl border border-slate-100 p-2 flex items-center gap-1.5">
                            <button
                                onClick={() => setActiveMode("ai")}
                                className={`flex items-center justify-center gap-1.5 flex-1 text-sm font-medium px-4 py-2.5 rounded-lg transition-colors ${
                                    activeMode === "ai"
                                        ? "bg-blue-600 text-white"
                                        : "text-slate-600 hover:bg-slate-50"
                                }`}
                            >
                                <Sparkles size={14} /> AI Generate
                            </button>
                            <button
                                onClick={() => setActiveMode("manual")}
                                className={`flex items-center justify-center gap-1.5 flex-1 text-sm font-medium px-4 py-2.5 rounded-lg transition-colors ${
                                    activeMode === "manual"
                                        ? "bg-blue-600 text-white"
                                        : "text-slate-600 hover:bg-slate-50"
                                }`}
                            >
                                <Plus size={14} /> Manual
                            </button>
                        </div>

                        {/* AI Generator */}
                        {activeMode === "ai" && (
                        <div className="bg-white rounded-xl border border-slate-100 p-6">
                            <div className="flex items-center gap-2 mb-3">
                                <Sparkles size={16} className="text-blue-500" />
                                <h2 className="text-sm font-semibold text-slate-800">AI Generator</h2>
                            </div>
                            <textarea
                                rows={3}
                                placeholder="e.g. Need 20 steel racks and 50 storage boxes"
                                value={requirement}
                                onChange={(e) => setRequirement(e.target.value)}
                                className={`${inputCls} resize-none mb-3`}
                            />
                            <button
                                onClick={handleGenerate}
                                disabled={!requirement.trim() || aiLoading}
                                className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium px-4 py-2.5 rounded-lg transition-colors"
                            >
                                <Sparkles size={14} />
                                {aiLoading ? "Generating..." : "Generate Line Items"}
                            </button>
                            <p className="text-xs text-slate-400 text-center mt-2">
                                AI matches your product catalog and fills in quantities, prices, and GST automatically.
                            </p>

                            {aiError && (
                                <div className="mt-4 flex items-start gap-2 bg-amber-50 border border-amber-100 rounded-lg px-4 py-3">
                                    <AlertTriangle size={15} className="text-amber-500 mt-0.5 shrink-0" />
                                    <p className="text-sm text-amber-700">{aiError}</p>
                                </div>
                            )}

                            {/* Visible even on a stale deploy missing unmatched_products,
                                since we infer the empty case from items.length === 0. */}
                            {aiReview && (aiReview.items || []).length === 0 && (
                                <div className="mt-4 flex items-start gap-2 bg-amber-50 border border-amber-100 rounded-lg px-4 py-3">
                                    <AlertTriangle size={15} className="text-amber-500 mt-0.5 shrink-0" />
                                    <div className="text-sm text-amber-700">
                                        <p className="font-medium">No matching products found in your catalog.</p>
                                        {aiReview.unmatched_products?.length > 0 ? (
                                            <p className="mt-1">
                                                Looked for: {aiReview.unmatched_products.join(", ")}. Add these as
                                                products first, or switch to the Manual tab.
                                            </p>
                                        ) : (
                                            <p className="mt-1">
                                                The AI extracted item names that don&apos;t match anything in your
                                                product list yet. Add matching products first, or switch to the
                                                Manual tab to add items directly.
                                            </p>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                        )}

                        {/* Manual add */}
                        {activeMode === "manual" && (
                        <div className="bg-white rounded-xl border border-slate-100 p-6">
                            <h2 className="text-sm font-semibold text-slate-800 mb-3">Add Product Manually</h2>
                            <div className="flex items-center gap-3">
                                <select
                                    value={manualProductId}
                                    onChange={(e) => setManualProductId(e.target.value)}
                                    disabled={loadingLookups}
                                    className={`${inputCls} flex-1 disabled:opacity-50`}
                                >
                                    <option value="">
                                        {loadingLookups ? "Loading products..." : "Select a product..."}
                                    </option>
                                    {products.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            {p.productName} — {formatINR(p.basePrice)}
                                        </option>
                                    ))}
                                </select>
                                <input
                                    type="number"
                                    min={1}
                                    value={manualQty}
                                    onChange={(e) => setManualQty(e.target.value)}
                                    disabled={loadingLookups}
                                    className={`${inputCls} w-24 disabled:opacity-50`}
                                />
                                <button
                                    onClick={handleManualAdd}
                                    disabled={!manualProductId || loadingLookups}
                                    className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-sm font-medium px-4 py-2.5 rounded-lg transition-colors"
                                >
                                    <Plus size={14} /> Add
                                </button>
                            </div>
                            {products.length === 0 && (
                                <p className="text-xs text-amber-600 mt-3">
                                    No products in your catalog yet — add one from the Products page first.
                                </p>
                            )}
                        </div>
                        )}

                        {/* AI Review (only relevant while on the AI tab) */}
                        {activeMode === "ai" && aiReview && aiReview.items?.length > 0 && (
                            <div className="bg-white rounded-xl border border-slate-100 overflow-hidden">
                                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                                    <div>
                                        <h2 className="text-sm font-semibold text-slate-800">Review Generated Items</h2>
                                        <p className="text-xs text-slate-400 mt-0.5">
                                            {aiReview.items.length} item(s) found — click the button to add them to your quotation
                                        </p>
                                    </div>
                                    <button
                                        onClick={handleAddAiItemsToQuotation}
                                        className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
                                    >
                                        <CheckCircle2 size={14} /> Add to Quotation
                                    </button>
                                </div>
                                <div className="overflow-x-auto">
                                <table className="w-full text-sm min-w-[640px]">
                                    <thead>
                                        <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
                                            <th className="px-6 py-2.5 font-medium">Description</th>
                                            <th className="px-6 py-2.5 font-medium text-right">Qty</th>
                                            <th className="px-6 py-2.5 font-medium text-right">Unit Price</th>
                                            <th className="px-6 py-2.5 font-medium text-right">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {aiReview.items.map((item) => (
                                            <tr key={item.product_id} className="border-b border-slate-50 last:border-none">
                                                <td className="px-6 py-3">
                                                    <span className="font-medium text-slate-800">{item.product_name}</span>
                                                    <span className="ml-2 text-xs bg-green-50 text-green-600 px-1.5 py-0.5 rounded">
                                                        from catalog
                                                    </span>
                                                </td>
                                                <td className="px-6 py-3 text-right">{item.quantity}</td>
                                                <td className="px-6 py-3 text-right">{formatINR(item.unit_price)}</td>
                                                <td className="px-6 py-3 text-right font-medium">
                                                    {formatINR(item.line_total)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                </div>
                                {aiReview.unmatched_products?.length > 0 && (
                                    <div className="px-6 py-3 bg-amber-50 border-t border-amber-100 text-xs text-amber-700">
                                        Not found in your catalog: {aiReview.unmatched_products.join(", ")}. Add these
                                        products first, or include them manually below.
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Line items table */}
                        <div className="bg-white rounded-xl border border-slate-100 overflow-hidden">
                            <div className="px-6 py-4 border-b border-slate-100">
                                <h2 className="text-sm font-semibold text-slate-800">Quotation Items</h2>
                            </div>
                            {lineItems.length === 0 ? (
                                <div className="px-6 py-10 text-center text-sm text-slate-400">
                                    No items yet. Use the AI Generator or add products manually above.
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                <table className="w-full text-sm min-w-[640px]">
                                    <thead>
                                        <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
                                            <th className="px-6 py-2.5 font-medium">Description</th>
                                            <th className="px-6 py-2.5 font-medium text-right">Qty</th>
                                            <th className="px-6 py-2.5 font-medium text-right">Unit Price</th>
                                            <th className="px-6 py-2.5 font-medium text-right">Amount</th>
                                            <th className="px-6 py-2.5 w-10" />
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {lineItems.map((li) => (
                                            <tr key={li.product_id} className="border-b border-slate-50 last:border-none">
                                                <td className="px-6 py-3 font-medium text-slate-800">{li.productName}</td>
                                                <td className="px-6 py-3 text-right">
                                                    <input
                                                        type="number"
                                                        min={1}
                                                        value={li.quantity}
                                                        onChange={(e) => handleQtyChange(li.product_id, e.target.value)}
                                                        className="w-16 text-right text-sm border border-slate-200 rounded-md px-2 py-1"
                                                    />
                                                </td>
                                                <td className="px-6 py-3 text-right">{formatINR(li.unitPrice)}</td>
                                                <td className="px-6 py-3 text-right font-medium">
                                                    {formatINR(li.quantity * li.unitPrice)}
                                                </td>
                                                <td className="px-6 py-3 text-right">
                                                    <button
                                                        onClick={() => handleRemoveItem(li.product_id)}
                                                        className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50"
                                                    >
                                                        <Trash2 size={13} />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* ── Right column: Summary ──────────────── */}
                    <div className="space-y-4">
                        <div className="bg-white rounded-xl border border-slate-100 p-6">
                            <h2 className="text-base font-semibold text-slate-800 mb-4">Summary</h2>

                            <div className="grid grid-cols-2 gap-3 mb-4">
                                <div>
                                    <label className="block text-xs text-slate-500 mb-1.5">Discount (₹)</label>
                                    <input
                                        type="number"
                                        min={0}
                                        value={discount}
                                        onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))}
                                        className="w-full text-sm px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs text-slate-500 mb-1.5">GST (%)</label>
                                    <input
                                        type="number"
                                        min={0}
                                        value={tax}
                                        onChange={(e) => setTax(Math.max(0, Number(e.target.value) || 0))}
                                        className="w-full text-sm px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                                    />
                                </div>
                                <div className="col-span-2">
                                    <label className="block text-xs text-slate-500 mb-1.5">Valid Until</label>
                                    <input
                                        type="date"
                                        value={validUntil}
                                        onChange={(e) => setValidUntil(e.target.value)}
                                        className="w-full text-sm px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2.5 text-sm border-t border-slate-100 pt-4">
                                <div className="flex items-center justify-between">
                                    <span className="text-slate-500">Subtotal</span>
                                    <span className="font-medium text-slate-800">{formatINR(subtotal)}</span>
                                </div>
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
                                    <span className="font-semibold text-blue-600">{formatINR(grandTotal)}</span>
                                </div>
                            </div>
                        </div>

                        <button
                            onClick={handleSave}
                            disabled={!canSave}
                            className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium px-4 py-3 rounded-lg transition-colors"
                        >
                            <Save size={15} />
                            {saving ? "Saving..." : "Save as Draft"}
                        </button>
                        {!customerId && (
                            <p className="text-xs text-slate-400 text-center">Select a customer to enable saving.</p>
                        )}
                        {customerId && lineItems.length === 0 && (
                            <p className="text-xs text-slate-400 text-center">
                                Generate items or add at least one product to enable saving.
                            </p>
                        )}
                        {createdQuotationId && (
                            <p className="text-xs text-slate-400 text-center">
                                Quotation saved — close the popup to start a new one.
                            </p>
                        )}
                    </div>
                </div>
            </div>

            {/* Case-1 popup: shows the newly created quotation immediately */}
            {createdQuotationId && (
                <QuotationViewModal quotationId={createdQuotationId} onClose={handleCloseViewModal} />
            )}
        </>
    );
};

export default NewQuotation;