"use client";

import { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-hot-toast";
import { ArrowLeft, Plus, Search, Package } from "lucide-react";
import { fetchProducts, addProduct } from "@/app/slices/DashboardSlice/DashboardSlice";
import AppShell from "../../sidebar/components/Sidebar";

// ── Constants ────────────────────────────────────────────────
const UNIT_OPTIONS = ["Nos", "Kg", "Ton", "Meter", "Litre", "Box", "Bag", "Set", "Pair", "Sq.ft"];
const GST_OPTIONS  = ["0%", "5%", "12%", "18%", "28%"];

const parseGst  = (gstStr) => parseFloat(gstStr.replace("%", "")) / 100;
const formatINR = (val) =>
    `₹${Number(val).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const inputCls =
    "w-full text-sm px-3 py-2.5 rounded-lg border border-slate-200 bg-white placeholder:text-slate-300 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition";

// ── Field wrapper ────────────────────────────────────────────
const Field = ({ label, required, error, children }) => (
    <div>
        <label className="block text-sm text-slate-600 mb-1.5">
            {label}{required && <span className="text-slate-800"> *</span>}
        </label>
        {children}
        {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
);

// ── Price Preview card ───────────────────────────────────────
const PricePreview = ({ basePrice, gstRate }) => {
    const base    = parseFloat(basePrice) || 0;
    const rate    = parseGst(gstRate);
    const gstAmt  = base * rate;
    const halfPct = `${(parseFloat(gstRate) / 2).toFixed(0)}%`;
    const total   = base + gstAmt;

    return (
        <div className="bg-white rounded-xl border border-slate-100 p-6 sticky top-8">
            <h2 className="text-base font-semibold text-slate-800 mb-5">Price Preview</h2>
            <div className="space-y-3 text-sm">
                <div className="flex justify-between text-slate-500">
                    <span>Base Price</span>
                    <span className="font-medium text-slate-700">{formatINR(base)}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                    <span>CGST ({halfPct})</span>
                    <span className="font-medium text-slate-700">{formatINR(gstAmt / 2)}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                    <span>SGST ({halfPct})</span>
                    <span className="font-medium text-slate-700">{formatINR(gstAmt / 2)}</span>
                </div>
                <div className="border-t border-slate-100 pt-3 flex justify-between">
                    <span className="font-semibold text-slate-800">Total</span>
                    <span className="font-bold text-blue-600 text-base">{formatINR(total)}</span>
                </div>
            </div>
        </div>
    );
};

// ── Add Product Form ─────────────────────────────────────────
const AddProductForm = ({ onSuccess, onCancel }) => {
    const dispatch = useDispatch();
    const [form, setForm] = useState({
        productName: "", description: "", hsnCode: "",
        unit: "Nos", basePrice: "", gstRate: "18%",
    });
    const [errors,  setErrors]  = useState({});
    const [loading, setLoading] = useState(false);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
        if (errors[name]) setErrors((prev) => ({ ...prev, [name]: "" }));
    };

    const validate = () => {
        const errs = {};
        if (!form.productName.trim()) errs.productName = "Required";
        if (form.basePrice === "" || form.basePrice === null) errs.basePrice = "Required";
        return errs;
    };

    const handleSubmit = () => {
        const errs = validate();
        if (Object.keys(errs).length) { setErrors(errs); return; }
        setLoading(true);
        dispatch(
            addProduct({
                param: { ...form, basePrice: parseFloat(form.basePrice) || 0 },
                onAddProductSuccess: (response) => {
                    setLoading(false);
                    toast.success(response?.message || "Product added successfully.");
                    onSuccess();
                },
                onAddProductFailure: () => { setLoading(false); toast.error("Failed to add product. Please try again."); },
                onAddProductError:   () => { setLoading(false); toast.error("Something went wrong. Please try again."); },
            })
        );
    };

    return (
        <div className="flex-1 p-8">
            <div className="flex items-center gap-3 mb-8">
                <button onClick={onCancel} className="text-slate-500 hover:text-slate-800 transition">
                    <ArrowLeft size={20} />
                </button>
                <h1 className="text-2xl font-bold text-slate-800">Add Product</h1>
            </div>

            <div className="grid grid-cols-[1fr_260px] gap-5 items-start max-w-4xl">
                <div className="bg-white rounded-xl border border-slate-100 p-7">
                    <h2 className="text-base font-semibold text-slate-800 mb-6">Product Details</h2>

                    <div className="space-y-5">
                        <Field label="Product Name" required error={errors.productName}>
                            <input type="text" name="productName" placeholder="Steel Rod 12mm" autoFocus
                                value={form.productName} onChange={handleChange}
                                className={`${inputCls} ${errors.productName ? "border-blue-400 ring-2 ring-blue-100" : ""}`} />
                        </Field>

                        <Field label="Description">
                            <input type="text" name="description" placeholder="Optional description"
                                value={form.description} onChange={handleChange} className={inputCls} />
                        </Field>

                        <div className="grid grid-cols-2 gap-4">
                            <Field label="HSN/SAC Code">
                                <input type="text" name="hsnCode" placeholder="7214"
                                    value={form.hsnCode} onChange={handleChange} className={inputCls} />
                            </Field>
                            <Field label="Unit">
                                <div className="relative">
                                    <select name="unit" value={form.unit} onChange={handleChange}
                                        className={`${inputCls} appearance-none pr-8`}>
                                        {UNIT_OPTIONS.map((u) => <option key={u}>{u}</option>)}
                                    </select>
                                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">▾</span>
                                </div>
                            </Field>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <Field label="Base Price (₹)" required error={errors.basePrice}>
                                <input type="number" name="basePrice" min={0} placeholder="0"
                                    value={form.basePrice} onChange={handleChange} className={inputCls} />
                            </Field>
                            <Field label="GST Rate">
                                <div className="relative">
                                    <select name="gstRate" value={form.gstRate} onChange={handleChange}
                                        className={`${inputCls} appearance-none pr-8`}>
                                        {GST_OPTIONS.map((g) => <option key={g}>{g}</option>)}
                                    </select>
                                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">▾</span>
                                </div>
                            </Field>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 mt-8">
                        <button onClick={handleSubmit} disabled={loading}
                            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium px-6 py-2.5 rounded-lg transition-colors">
                            {loading ? "Adding..." : "Add Product"}
                        </button>
                        <button onClick={onCancel}
                            className="text-sm font-medium text-slate-600 border border-slate-200 px-6 py-2.5 rounded-lg hover:bg-slate-50 transition-colors">
                            Cancel
                        </button>
                    </div>
                </div>

                <PricePreview basePrice={form.basePrice} gstRate={form.gstRate} />
            </div>
        </div>
    );
};

// ── Product row ──────────────────────────────────────────────
const ProductRow = ({ product }) => (
    <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 last:border-none hover:bg-slate-50 transition cursor-pointer">
        <div>
            <p className="text-sm font-semibold text-slate-800">{product.productName}</p>
            <p className="text-xs text-slate-400 mt-0.5">
                {product.hsnCode && `HSN: ${product.hsnCode} · `}
                {product.unit}
                {product.description && ` · ${product.description}`}
            </p>
        </div>
        <div className="text-right">
            <p className="text-sm font-semibold text-slate-700">{formatINR(product.basePrice)}</p>
            <p className="text-xs text-slate-400 mt-0.5">GST {product.gstRate}</p>
        </div>
    </div>
);

// ── Products List Page ───────────────────────────────────────
const ProductsListPage = ({ onAddProduct }) => {
    const dispatch = useDispatch();
    const products = useSelector((state) => state.product?.list ?? []);
    const [searchQuery, setSearchQuery] = useState("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        // setLoading(true);
        dispatch(fetchProducts({
            onFetchProductsSuccess: () => setLoading(false),
            onFetchProductsFailure: () => setLoading(false),
            onFetchProductsError:   () => setLoading(false),
        }));
    }, [dispatch]);

    const filtered = products.filter((p) => {
        const q = searchQuery.toLowerCase();
        return p.productName?.toLowerCase().includes(q) ||
               p.hsnCode?.toLowerCase().includes(q) ||
               p.description?.toLowerCase().includes(q);
    });

    return (
        <div className="flex-1 p-8">
            <div className="flex items-center justify-between mb-6">
                <h1 className="text-2xl font-bold text-slate-800">Products</h1>
                <button onClick={onAddProduct}
                    className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2.5 rounded-lg transition-colors">
                    <Plus size={15} /> Add Product
                </button>
            </div>

            <div className="relative w-72 mb-5">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type="text" placeholder="Search products..." value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-white placeholder:text-slate-300 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition" />
            </div>

            <div className="bg-white rounded-xl border border-slate-100 overflow-hidden">
                {loading ? (
                    <div className="flex items-center justify-center py-20 text-sm text-slate-400">Loading...</div>
                ) : filtered.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 gap-4">
                        <Package size={36} className="text-slate-200" />
                        <p className="text-sm text-slate-400">
                            {searchQuery ? "No products match your search." : "No products yet."}
                        </p>
                        {!searchQuery && (
                            <button onClick={onAddProduct}
                                className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-5 py-2.5 rounded-lg transition-colors">
                                Add your first product
                            </button>
                        )}
                    </div>
                ) : (
                    filtered.map((product) => (
                        <ProductRow key={product._id || product.id} product={product} />
                    ))
                )}
            </div>
        </div>
    );
};

// ── Root ─────────────────────────────────────────────────────
const Products = () => {
    const [view, setView] = useState("list");

    return (
        <AppShell>
            {view === "add" ? (
                <AddProductForm onSuccess={() => setView("list")} onCancel={() => setView("list")} />
            ) : (
                <ProductsListPage onAddProduct={() => setView("add")} />
            )}
        </AppShell>
    );
};

export default Products;
