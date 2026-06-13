"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { toast } from "react-hot-toast";
import { ArrowLeft, Plus, Trash2, Bot, Save } from "lucide-react";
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

const inputCls =
    "w-full text-sm px-3 py-2.5 rounded-lg border border-slate-200 bg-white placeholder:text-slate-300 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition";

// ── Sub-components ───────────────────────────────────────────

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

/** LineItemRow — single editable row inside the line-items table */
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
                    <button
                        onClick={() => onDelete(item.id)}
                        className="text-slate-300 hover:text-red-400 transition"
                    >
                        <Trash2 size={14} />
                    </button>
                )}
            </span>
        </td>
    </tr>
);

/** LineItemsSection — table of line items with AI Extract + Add Row actions */
const LineItemsSection = ({ lineItems, onLineChange, onAddRow, onDeleteRow, onAiExtract }) => (
    <div className="bg-white rounded-xl border border-slate-100 p-6">
        <div className="flex items-center justify-between mb-5">
            <h2 className="text-base font-semibold text-slate-800">Line Items</h2>
            <div className="flex items-center gap-2">
                <button
                    onClick={onAiExtract}
                    className="flex items-center gap-1.5 text-sm text-slate-600 border border-slate-200 px-3 py-1.5 rounded-lg hover:bg-slate-50 transition"
                >
                    <Bot size={14} />
                    AI Extract
                </button>
                <button
                    onClick={onAddRow}
                    className="flex items-center gap-1.5 text-sm text-slate-600 border border-slate-200 px-3 py-1.5 rounded-lg hover:bg-slate-50 transition"
                >
                    <Plus size={14} />
                    Add Row
                </button>
            </div>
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

/** DetailsSection — Valid Until date + Notes */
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

/** SummarySection — Subtotal / CGST / SGST / Grand Total */
const SummarySection = ({ subtotal, cgst, sgst, grandTotal }) => (
    <div className="bg-white rounded-xl border border-slate-100 p-6">
        <h2 className="text-base font-semibold text-slate-800 mb-4">Summary</h2>

        <div className="space-y-2 text-sm">
            <div className="flex justify-between text-slate-500">
                <span>Subtotal</span>
                <span>{formatINR(subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-500">
                <span>CGST</span>
                <span>{formatINR(cgst)}</span>
            </div>
            <div className="flex justify-between text-slate-500">
                <span>SGST</span>
                <span>{formatINR(sgst)}</span>
            </div>
            <div className="border-t border-slate-100 pt-3 mt-3 flex justify-between">
                <span className="font-semibold text-slate-800">Grand Total</span>
                <span className="font-bold text-blue-600 text-base">{formatINR(grandTotal)}</span>
            </div>
        </div>
    </div>
);

// ── Page Component ───────────────────────────────────────────
const NewQuotation = () => {
    const router = useRouter();
    const dispatch = useDispatch();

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
    const handleAiExtract = () => toast("AI Extract coming soon!", { icon: "🤖" });

    // ── Summary ─────────────────────────────────────────────
    const subtotal = lineItems.reduce((sum, item) => sum + calcLineAmount(item), 0);
    const totalGst = lineItems.reduce((sum, item) => sum + calcLineAmount(item) * parseGst(item.gst), 0);
    const cgst = totalGst / 2;
    const sgst = totalGst / 2;
    const grandTotal = subtotal + totalGst;

    // ── Save as Draft ────────────────────────────────────────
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
                onCreateQuotationFailure: () => {
                    setLoading(false);
                    toast.error("Failed to save. Please try again.");
                },
                onCreateQuotationError: () => {
                    setLoading(false);
                    toast.error("Something went wrong. Please try again.");
                },
            })
        );
    };

    // ── Render ───────────────────────────────────────────────
    return (
        <AppShell>
            <div className="flex-1 p-8 bg-[#F0EFEB] min-h-screen">
                {/* Header */}
                <div className="flex items-center gap-3 mb-8">
                    {/* <button
                        onClick={() => router.back()}
                        className="text-slate-500 hover:text-slate-800 transition"
                    >
                        <ArrowLeft size={20} />
                    </button> */}
                    <h1 className="text-2xl font-bold text-slate-800">New Quotation</h1>
                </div>

                <div className="grid grid-cols-[1fr_340px] gap-5 items-start">
                    {/* Left column */}
                    <div className="space-y-5">
                        <CustomerSection
                            value={customerQuery}
                            onChange={(val) => {
                                setCustomerQuery(val);
                                setSelectedCustomer(null);
                            }}
                        />
                        <LineItemsSection
                            lineItems={lineItems}
                            onLineChange={handleLineChange}
                            onAddRow={handleAddRow}
                            onDeleteRow={handleDeleteRow}
                            onAiExtract={handleAiExtract}
                        />
                    </div>

                    {/* Right column */}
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
                        <button
                            onClick={handleSaveAsDraft}
                            disabled={loading}
                            className="w-full flex items-center justify-center gap-2 bg-blue-500 hover:bg-blue-600 disabled:opacity-60 text-white text-sm font-medium py-3 rounded-xl transition-colors"
                        >
                            <Save size={15} />
                            {loading ? "Saving..." : "Save as Draft"}
                        </button>
                    </div>
                </div>
            </div>
        </AppShell>
    );
};

export default NewQuotation;
