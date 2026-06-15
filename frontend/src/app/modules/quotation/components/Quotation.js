"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-hot-toast";
import { ArrowLeft, Plus, Trash2, Bot, Save, Sparkles, ClipboardList } from "lucide-react";
import { createQuotation } from "@/app/slices/DashboardSlice/DashboardSlice";
import AppShell from "../../sidebar/components/Sidebar";

// ── Constants ────────────────────────────────────────────────
const GST_OPTIONS = ["0%", "5%", "12%", "18%", "28%"];

// ── Helpers ──────────────────────────────────────────────────
const defaultLineItem = () => ({
    id: Date.now() + Math.random(),
    description: "",
    qty: 1,
    unitPrice: 0,
    gst: "18%",
});

const parseGst = (gstStr) => parseFloat(gstStr.replace("%", "")) / 100;
const calcLineAmount = (item) => item.qty * item.unitPrice;

const formatINR = (val) =>
    `₹${Number(val).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

const inputCls = "w-full text-sm px-3 py-2.5 rounded-lg border border-slate-200 bg-white placeholder:text-slate-300 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition";

// ════════════════════════════════════════════════════════════
// SHARED SUB-COMPONENTS
// ════════════════════════════════════════════════════════════

/** Tab switcher — Manual | AI Generator */
const TabSwitcher = ({ active, onChange }) => (
    <div className="inline-flex items-center bg-slate-100 rounded-lg p-1 gap-1">
        <button
            onClick={() => onChange("manual")}
            className={`flex items-center gap-1.5 text-sm font-medium px-4 py-2 rounded-md transition-colors ${active === "manual"
                    ? "bg-white text-slate-800 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
        >
            <ClipboardList size={14} />
            Manual
        </button>
        <button
            onClick={() => onChange("ai")}
            className={`flex items-center gap-1.5 text-sm font-medium px-4 py-2 rounded-md transition-colors ${active === "ai"
                    ? "bg-white text-slate-800 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
        >
            <Sparkles size={14} />
            AI Generator
        </button>
    </div>
);

/** CustomerSection — search / select a customer */
const CustomerSection = ({ value, onChange }) => (
    <div className="bg-white rounded-xl border border-slate-100 p-6">
        <h2 className="text-base font-semibold text-slate-800 mb-4">Customer</h2>
        <input
            type="text"
            placeholder="Search customer by name..."
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full text-sm px-4 py-3 rounded-lg border border-slate-200 bg-slate-50 placeholder:text-slate-300 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition"
        />
    </div>
);

/** LineItemRow — single editable row */
const LineItemRow = ({ item, index, onChange, onDelete, canDelete }) => (
    <tr>
        <td className="py-3 px-4 text-sm text-slate-400 w-8">{index + 1}</td>
        <td className="py-3 px-2">
            <input
                type="text"
                placeholder="Product or description"
                value={item.description}
                onChange={(e) => onChange(item.id, "description", e.target.value)}
                className="w-full text-sm px-3 py-2 rounded-lg border border-slate-200 bg-white placeholder:text-slate-300 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition"
            />
        </td>
        <td className="py-3 px-2 w-20">
            <input
                type="number"
                min={1}
                value={item.qty}
                onChange={(e) => onChange(item.id, "qty", Number(e.target.value))}
                className="w-full text-sm px-3 py-2 rounded-lg border border-slate-200 bg-white text-center focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition"
            />
        </td>
        <td className="py-3 px-2 w-28">
            <input
                type="number"
                min={0}
                value={item.unitPrice}
                onChange={(e) => onChange(item.id, "unitPrice", Number(e.target.value))}
                className="w-full text-sm px-3 py-2 rounded-lg border border-slate-200 bg-white text-center focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition"
            />
        </td>
        <td className="py-3 px-2 w-28">
            <div className="relative">
                <select
                    value={item.gst}
                    onChange={(e) => onChange(item.id, "gst", e.target.value)}
                    className="w-full appearance-none text-sm px-3 py-2 pr-7 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition"
                >
                    {GST_OPTIONS.map((g) => <option key={g}>{g}</option>)}
                </select>
                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 text-xs">▾</span>
            </div>
        </td>
        <td className="py-3 px-4 text-sm text-slate-700 text-right w-28">
            <span className="flex items-center justify-end gap-2">
                {formatINR(calcLineAmount(item))}
                {canDelete && (
                    <button onClick={() => onDelete(item.id)} className="text-slate-300 hover:text-red-400 transition">
                        <Trash2 size={14} />
                    </button>
                )}
            </span>
        </td>
    </tr>
);

/** LineItemsSection — table with Add Row action (manual mode) */
const LineItemsSection = ({ lineItems, onLineChange, onAddRow, onDeleteRow }) => (
    <div className="bg-white rounded-xl border border-slate-100 p-6">
        <div className="flex items-center justify-between mb-5">
            <h2 className="text-base font-semibold text-slate-800">Line Items</h2>
            <button
                onClick={onAddRow}
                className="flex items-center gap-1.5 text-sm text-slate-600 border border-slate-200 px-3 py-1.5 rounded-lg hover:bg-slate-50 transition"
            >
                <Plus size={14} />
                Add Row
            </button>
        </div>
        <table className="w-full">
            <thead>
                <tr className="border-b border-slate-100">
                    <th className="pb-3 px-4 text-left text-xs font-semibold text-slate-400 w-8">#</th>
                    <th className="pb-3 px-2 text-left text-xs font-semibold text-slate-400">Product / Description</th>
                    <th className="pb-3 px-2 text-center text-xs font-semibold text-slate-400 w-20">Qty</th>
                    <th className="pb-3 px-2 text-center text-xs font-semibold text-slate-400 w-28">Unit Price</th>
                    <th className="pb-3 px-2 text-center text-xs font-semibold text-slate-400 w-28">GST%</th>
                    <th className="pb-3 px-4 text-right text-xs font-semibold text-slate-400 w-28">Amount</th>
                </tr>
            </thead>
            <tbody>
                {lineItems.map((item, index) => (
                    <LineItemRow
                        key={item.id}
                        item={item}
                        index={index}
                        onChange={onLineChange}
                        onDelete={onDeleteRow}
                        canDelete={lineItems.length > 1}
                    />
                ))}
            </tbody>
        </table>
    </div>
);

/** DetailsSection — Valid Until + Notes (right panel, shared) */
const DetailsSection = ({ validUntil, onValidUntilChange, notes, onNotesChange }) => (
    <div className="bg-white rounded-xl border border-slate-100 p-6 space-y-5">
        <h2 className="text-base font-semibold text-slate-800">Details</h2>
        <div>
            <label className="block text-sm text-slate-500 mb-1.5">Valid Until</label>
            <input
                type="date"
                value={validUntil}
                onChange={(e) => onValidUntilChange(e.target.value)}
                className={inputCls}
            />
        </div>
        <div>
            <label className="block text-sm text-slate-500 mb-1.5">Notes</label>
            <textarea
                placeholder="Terms, delivery notes, etc."
                value={notes}
                onChange={(e) => onNotesChange(e.target.value)}
                rows={4}
                className={`${inputCls} resize-none`}
            />
        </div>
    </div>
);

/** SummarySection — totals (right panel, shared) */
const SummarySection = ({ subtotal, cgst, sgst, grandTotal }) => (
    <div className="bg-white rounded-xl border border-slate-100 p-6">
        <h2 className="text-base font-semibold text-slate-800 mb-4">Summary</h2>
        <div className="space-y-2 text-sm">
            <div className="flex justify-between text-slate-500">
                <span>Subtotal</span><span>{formatINR(subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-500">
                <span>CGST</span><span>{formatINR(cgst)}</span>
            </div>
            <div className="flex justify-between text-slate-500">
                <span>SGST</span><span>{formatINR(sgst)}</span>
            </div>
            <div className="border-t border-slate-100 pt-3 mt-3 flex justify-between">
                <span className="font-semibold text-slate-800">Grand Total</span>
                <span className="font-bold text-blue-600 text-base">{formatINR(grandTotal)}</span>
            </div>
        </div>
    </div>
);

// ════════════════════════════════════════════════════════════
// AI GENERATOR TAB
// ════════════════════════════════════════════════════════════

/**
 * AiGeneratorTab
 * Step 1 — text area to describe requirements
 * Step 2 — preview generated line items (editable) before saving
 */
const AiGeneratorTab = ({ onItemsGenerated }) => {
    const [requirement, setRequirement] = useState("");
    const [generating, setGenerating] = useState(false);
    const [preview, setPreview] = useState(null); // null | { items: LineItem[] }

    const handleGenerate = async () => {
        if (!requirement.trim()) {
            toast.error("Please describe the customer requirement.");
            return;
        }
        setGenerating(true);
        try {
            const res = await fetch("/api/ai/generate-quotation", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ requirement }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data?.message || "Generation failed");

            // Expect: { items: [{ description, qty, unitPrice, gst }] }
            const items = (data.items || []).map((it) => ({
                ...defaultLineItem(),
                description: it.description ?? "",
                qty: it.qty ?? 1,
                unitPrice: it.unitPrice ?? 0,
                gst: it.gst ?? "18%",
            }));
            setPreview({ items });
        } catch (err) {
            toast.error(err.message || "Something went wrong.");
        } finally {
            setGenerating(false);
        }
    };

    const handlePreviewChange = (id, field, value) =>
        setPreview((prev) => ({
            ...prev,
            items: prev.items.map((it) => (it.id === id ? { ...it, [field]: value } : it)),
        }));

    const handlePreviewDelete = (id) =>
        setPreview((prev) => ({
            ...prev,
            items: prev.items.filter((it) => it.id !== id),
        }));

    const handleUseItems = () => {
        if (!preview?.items?.length) return;
        onItemsGenerated(preview.items);
        toast.success("Line items applied! Review and save.");
    };

    const handleReset = () => { setPreview(null); setRequirement(""); };

    // ── Step 1: Input ────────────────────────────────────────
    if (!preview) {
        return (
            <div className="bg-white rounded-xl border border-slate-100 p-6 space-y-5">
                <div className="flex items-center gap-2">
                    <Sparkles size={16} className="text-blue-500" />
                    <h2 className="text-base font-semibold text-slate-800">Describe the Requirement</h2>
                </div>

                <p className="text-sm text-slate-400">
                    Describe what the customer needs in plain language. The AI will match your products and fill in quantities and prices.
                </p>

                <textarea
                    value={requirement}
                    onChange={(e) => setRequirement(e.target.value)}
                    placeholder={"e.g. Need 20 steel racks and 50 storage boxes for a warehouse setup"}
                    rows={5}
                    className={`${inputCls} resize-none`}
                />

                <button
                    onClick={handleGenerate}
                    disabled={generating}
                    className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium px-5 py-2.5 rounded-lg transition-colors"
                >
                    <Sparkles size={14} />
                    {generating ? "Generating..." : "Generate Quotation"}
                </button>
            </div>
        );
    }

    // ── Step 2: Preview ──────────────────────────────────────
    const previewSubtotal = preview.items.reduce((s, it) => s + calcLineAmount(it), 0);
    const previewGst = preview.items.reduce((s, it) => s + calcLineAmount(it) * parseGst(it.gst), 0);
    const previewTotal = previewSubtotal + previewGst;

    return (
        <div className="space-y-5">
            {/* Generated items table */}
            <div className="bg-white rounded-xl border border-slate-100 p-6">
                <div className="flex items-center justify-between mb-5">
                    <div className="flex items-center gap-2">
                        <Sparkles size={15} className="text-blue-500" />
                        <h2 className="text-base font-semibold text-slate-800">Generated Items</h2>
                        <span className="text-xs text-slate-400 bg-slate-50 border border-slate-100 px-2 py-0.5 rounded-full">
                            Review & edit before saving
                        </span>
                    </div>
                    <button
                        onClick={handleReset}
                        className="text-xs text-slate-400 hover:text-slate-600 transition underline underline-offset-2"
                    >
                        Start over
                    </button>
                </div>

                <table className="w-full">
                    <thead>
                        <tr className="border-b border-slate-100">
                            <th className="pb-3 px-4 text-left text-xs font-semibold text-slate-400 w-8">#</th>
                            <th className="pb-3 px-2 text-left text-xs font-semibold text-slate-400">Product / Description</th>
                            <th className="pb-3 px-2 text-center text-xs font-semibold text-slate-400 w-20">Qty</th>
                            <th className="pb-3 px-2 text-center text-xs font-semibold text-slate-400 w-28">Unit Price</th>
                            <th className="pb-3 px-2 text-center text-xs font-semibold text-slate-400 w-28">GST%</th>
                            <th className="pb-3 px-4 text-right text-xs font-semibold text-slate-400 w-28">Amount</th>
                        </tr>
                    </thead>
                    <tbody>
                        {preview.items.map((item, index) => (
                            <LineItemRow
                                key={item.id}
                                item={item}
                                index={index}
                                onChange={handlePreviewChange}
                                onDelete={handlePreviewDelete}
                                canDelete={preview.items.length > 1}
                            />
                        ))}
                    </tbody>
                </table>

                {/* Quick total */}
                <div className="mt-4 pt-4 border-t border-slate-100 flex justify-end">
                    <div className="text-sm space-y-1 text-right">
                        <p className="text-slate-500">Subtotal: <span className="font-medium text-slate-700">{formatINR(previewSubtotal)}</span></p>
                        <p className="text-slate-500">GST: <span className="font-medium text-slate-700">{formatINR(previewGst)}</span></p>
                        <p className="text-slate-800 font-semibold">Grand Total: <span className="text-blue-600 text-base">{formatINR(previewTotal)}</span></p>
                    </div>
                </div>
            </div>

            {/* Apply CTA */}
            <button
                onClick={handleUseItems}
                className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium py-3 rounded-xl transition-colors"
            >
                <ClipboardList size={15} />
                Apply to Quotation Form
            </button>
        </div>
    );
};

// ════════════════════════════════════════════════════════════
// PAGE COMPONENT
// ════════════════════════════════════════════════════════════
const NewQuotation = () => {
    const router = useRouter();
    const dispatch = useDispatch();

    const [activeTab, setActiveTab] = useState("manual"); // "manual" | "ai"
    const [customerQuery, setCustomerQuery] = useState("");
    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [lineItems, setLineItems] = useState([defaultLineItem()]);
    const [validUntil, setValidUntil] = useState("");
    const [notes, setNotes] = useState("");
    const [loading, setLoading] = useState(false);

    // ── Line item handlers ──────────────────────────────────
    const handleLineChange = (id, field, value) =>
        setLineItems((prev) =>
            prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
        );
    const handleAddRow = () => setLineItems((prev) => [...prev, defaultLineItem()]);
    const handleDeleteRow = (id) => setLineItems((prev) => prev.filter((item) => item.id !== id));

    // Called when AI tab "Apply to Quotation Form" is clicked
    const handleAiItemsGenerated = (items) => {
        setLineItems(items);
        setActiveTab("manual"); // switch to manual tab so user can review + save
    };

    // ── Summary ─────────────────────────────────────────────
    const subtotal = lineItems.reduce((sum, item) => sum + calcLineAmount(item), 0);
    const totalGst = lineItems.reduce((sum, item) => sum + calcLineAmount(item) * parseGst(item.gst), 0);
    const cgst = totalGst / 2;
    const sgst = totalGst / 2;
    const grandTotal = subtotal + totalGst;

    // ── Save ─────────────────────────────────────────────────
    const handleSaveAsDraft = () => {
        if (!selectedCustomer && !customerQuery.trim()) {
            toast.error("Please select or enter a customer.");
            return;
        }
        setLoading(true);
        const payload = {
            customer: selectedCustomer || { name: customerQuery.trim() },
            lineItems: lineItems.map(({ id, ...rest }) => rest),
            validUntil,
            notes,
            status: "draft",
        };
        dispatch(
            createQuotation({
                param: payload,
                onCreateQuotationSuccess: (response) => {
                    setLoading(false);
                    toast.success(response?.message || "Quotation saved as draft.");
                    router.push("/dashboard/quotations");
                },
                onCreateQuotationFailure: () => { setLoading(false); toast.error("Failed to save. Please try again."); },
                onCreateQuotationError: () => { setLoading(false); toast.error("Something went wrong. Please try again."); },
            })
        );
    };

    // ── Render ───────────────────────────────────────────────
    return (
        <AppShell>
            <div className="flex-1 p-8 bg-[#F0EFEB] min-h-screen">
                {/* Header */}
                <div className="flex items-center justify-between mb-8">
                    <h1 className="text-2xl font-bold text-slate-800">New Quotation</h1>
                    <TabSwitcher active={activeTab} onChange={setActiveTab} />
                </div>

                <div className="grid grid-cols-[1fr_340px] gap-5 items-start">
                    {/* ── Left column ─────────────────────────────── */}
                    <div className="space-y-5">
                        {activeTab === "manual" ? (
                            <>
                                <CustomerSection
                                    value={customerQuery}
                                    onChange={(val) => { setCustomerQuery(val); setSelectedCustomer(null); }}
                                />
                                <LineItemsSection
                                    lineItems={lineItems}
                                    onLineChange={handleLineChange}
                                    onAddRow={handleAddRow}
                                    onDeleteRow={handleDeleteRow}
                                />
                            </>
                        ) : (
                            <>
                                <CustomerSection
                                    value={customerQuery}
                                    onChange={(val) => { setCustomerQuery(val); setSelectedCustomer(null); }}
                                />
                                <AiGeneratorTab onItemsGenerated={handleAiItemsGenerated} />
                            </>
                        )}
                    </div>

                    {/* ── Right column (always visible) ───────────── */}
                    <div className="space-y-4">
                        <DetailsSection
                            validUntil={validUntil}
                            onValidUntilChange={setValidUntil}
                            notes={notes}
                            onNotesChange={setNotes}
                        />
                        <SummarySection
                            subtotal={subtotal}
                            cgst={cgst}
                            sgst={sgst}
                            grandTotal={grandTotal}
                        />
                        {/* Save button only shown on Manual tab (AI tab has its own Apply CTA) */}
                        {activeTab === "manual" && (
                            <button
                                onClick={handleSaveAsDraft}
                                disabled={loading}
                                className="w-full flex items-center justify-center gap-2 bg-blue-500 hover:bg-blue-600 disabled:opacity-60 text-white text-sm font-medium py-3 rounded-xl transition-colors"
                            >
                                <Save size={15} />
                                {loading ? "Saving..." : "Save as Draft"}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </AppShell>
    );
};

export default NewQuotation;
