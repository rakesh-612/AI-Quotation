"use client";

// ============================================================
// Product.js
// Full Products screen: search, pagination, add/edit modal, delete.
//
// Backend contract (product_schema.py):
//   ProductCreate requires: name, unit_price
//   Everything else is optional, gst_rate defaults to 18.
// The Save button is disabled until both required fields are filled —
// per Point 4.
// ============================================================

import { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-hot-toast";
import { Plus, Search, Pencil, Trash2, ChevronLeft, ChevronRight, X } from "lucide-react";
import {
    fetchProducts,
    addProduct,
    updateProduct,
    deleteProduct,
} from "@/app/slices/ProductSlice/ProductSlice";

const PAGE_LIMIT = 10;

const formatINR = (val) =>
    `₹${Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const inputCls =
    "w-full text-sm px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white placeholder:text-slate-300 text-slate-700 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition";

const EMPTY_FORM = {
    productName: "",
    description: "",
    category: "",
    unit: "",
    basePrice: "",
    hsnCode: "",
    gstRate: "18%",
};

const ListSkeleton = () => (
    <div className="animate-pulse">
        {[...Array(6)].map((_, i) => (
            <div key={i} className="flex items-center justify-between px-6 py-4 border-b border-slate-100 last:border-none">
                <div className="space-y-1.5">
                    <div className="h-4 w-32 bg-slate-100 rounded" />
                    <div className="h-3 w-44 bg-slate-100 rounded" />
                </div>
                <div className="h-4 w-20 bg-slate-100 rounded" />
            </div>
        ))}
    </div>
);

const EmptyState = ({ onNew, filtered }) => (
    <div className="flex flex-col items-center justify-center py-20 gap-4">
        <p className="text-sm text-slate-400">
            {filtered ? "No products match your search." : "No products found."}
        </p>
        {!filtered && (
            <button
                onClick={onNew}
                className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-5 py-2.5 rounded-lg transition-colors"
            >
                Add your first product
            </button>
        )}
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

// ── Add / Edit modal ─────────────────────────────────────────
const ProductFormModal = ({ initial, onClose, onSaved }) => {
    const dispatch = useDispatch();
    const isEdit = Boolean(initial?.id);
    const [form, setForm] = useState(initial ? { ...EMPTY_FORM, ...initial } : EMPTY_FORM);
    const [saving, setSaving] = useState(false);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
    };

    // Required per ProductCreate schema: name, unit_price
    const canSave = form.productName.trim() && String(form.basePrice).trim() !== "" && !saving;

    const handleSave = () => {
        if (!canSave) return;
        setSaving(true);

        const action = isEdit ? updateProduct : addProduct;
        const param = isEdit ? { productId: initial.id, ...form } : form;

        dispatch(
            action({
                param,
                [`on${isEdit ? "UpdateProduct" : "AddProduct"}Success`]: () => {
                    setSaving(false);
                    toast.success(isEdit ? "Product updated successfully." : "Product added successfully.");
                    onSaved();
                },
                [`on${isEdit ? "UpdateProduct" : "AddProduct"}Failure`]: (data) => {
                    setSaving(false);
                    // Surface the backend's validation detail (e.g. an invalid
                    // GST slab or price) instead of a generic message.
                    toast.error(data?.detail || (isEdit ? "Failed to update product." : "Failed to add product."));
                },
                [`on${isEdit ? "UpdateProduct" : "AddProduct"}Error`]: () => {
                    setSaving(false);
                    toast.error("Something went wrong. Please try again.");
                },
            })
        );
    };

    return (
        <div
            className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-6"
            onClick={(e) => e.target === e.currentTarget && onClose()}
        >
            <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl p-6">
                <div className="flex items-center justify-between mb-5">
                    <h2 className="text-lg font-bold text-slate-800">{isEdit ? "Edit Product" : "Add Product"}</h2>
                    <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400">
                        <X size={18} />
                    </button>
                </div>

                <div className="space-y-4">
                    <div>
                        <label className="block text-xs text-slate-500 mb-1.5">Product Name *</label>
                        <input name="productName" value={form.productName} onChange={handleChange} className={inputCls} />
                    </div>
                    <div>
                        <label className="block text-xs text-slate-500 mb-1.5">Description</label>
                        <input name="description" value={form.description || ""} onChange={handleChange} className={inputCls} />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs text-slate-500 mb-1.5">Category</label>
                            <input name="category" value={form.category || ""} onChange={handleChange} className={inputCls} />
                        </div>
                        <div>
                            <label className="block text-xs text-slate-500 mb-1.5">Unit</label>
                            <input name="unit" placeholder="pcs, box, kg..." value={form.unit || ""} onChange={handleChange} className={inputCls} />
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs text-slate-500 mb-1.5">Unit Price (₹) *</label>
                            <input
                                type="number"
                                min="0"
                                name="basePrice"
                                value={form.basePrice}
                                onChange={handleChange}
                                className={inputCls}
                            />
                        </div>
                        <div>
                            <label className="block text-xs text-slate-500 mb-1.5">GST Rate (%)</label>
                            {/* FIX (L-8): this was a free-text input, so a user
                                could type "abc" or "17.5" and send a value the
                                backend now rejects (it validates against the
                                statutory GST slabs). A <select> constrains the
                                choice to the valid slabs {0,5,12,18,28} up front,
                                so the field can't produce an invalid value. */}
                            <select name="gstRate" value={form.gstRate || "18%"} onChange={handleChange} className={inputCls}>
                                {["0%", "5%", "12%", "18%", "28%"].map((slab) => (
                                    <option key={slab} value={slab}>{slab}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs text-slate-500 mb-1.5">HSN Code</label>
                        <input name="hsnCode" value={form.hsnCode || ""} onChange={handleChange} className={inputCls} />
                    </div>
                </div>

                <div className="flex items-center gap-3 mt-6">
                    <button
                        onClick={handleSave}
                        disabled={!canSave}
                        className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium px-5 py-2.5 rounded-lg transition-colors"
                    >
                        {saving ? "Saving..." : isEdit ? "Save Changes" : "Add Product"}
                    </button>
                    <button
                        onClick={onClose}
                        disabled={saving}
                        className="text-sm font-medium px-5 py-2.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
                    >
                        Cancel
                    </button>
                </div>
                {!canSave && !saving && (
                    <p className="text-xs text-slate-400 mt-2">Product name and unit price are required.</p>
                )}
            </div>
        </div>
    );
};

// ── Main screen ───────────────────────────────────────────────
const Product = () => {
    const dispatch = useDispatch();
    const products = useSelector((state) => state.product?.list ?? []);

    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [deletingId, setDeletingId] = useState(null);
    const [formState, setFormState] = useState(null);

    useEffect(() => {
        const handle = setTimeout(() => {
            setSearch(searchInput.trim());
            setPage(1);
        }, 400);
        return () => clearTimeout(handle);
    }, [searchInput]);

    const loadProducts = () => {
        setLoading(true);
        dispatch(
            fetchProducts({
                param: { page, limit: PAGE_LIMIT + 1, search: search || undefined },
                onFetchProductsSuccess: () => setLoading(false),
                onFetchProductsFailure: () => setLoading(false),
                onFetchProductsError: () => setLoading(false),
            })
        );
    };

    useEffect(() => {
        loadProducts();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dispatch, page, search]);

    const hasNext = products.length > PAGE_LIMIT;
    const visible = products.slice(0, PAGE_LIMIT);

    const handleDelete = (product) => {
        if (!window.confirm(`Delete product "${product.productName}"? This cannot be undone.`)) return;

        setDeletingId(product.id);
        dispatch(
            deleteProduct({
                param: { productId: product.id },
                onDeleteProductSuccess: () => {
                    setDeletingId(null);
                    toast.success("Product deleted successfully.");
                    if (visible.length === 1 && page > 1) setPage((p) => p - 1);
                    else loadProducts();
                },
                onDeleteProductFailure: (data) => {
                    setDeletingId(null);
                    // H-7: the backend now explains WHY (e.g. "appears in N
                    // quotation line item(s)"); show that verbatim.
                    toast.error(data?.detail || "Failed to delete product.");
                },
                onDeleteProductError: () => {
                    setDeletingId(null);
                    toast.error("Something went wrong. Please try again.");
                },
            })
        );
    };

    return (
        <>
            <div className="flex-1 p-4 sm:p-6 lg:p-8 bg-[#F0EFEB] min-h-screen">
                <div className="flex items-center justify-between mb-6">
                    <h1 className="text-2xl font-bold text-slate-800">Products</h1>
                    <button
                        onClick={() => setFormState({})}
                        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2.5 rounded-lg transition-colors"
                    >
                        <Plus size={15} /> Add Product
                    </button>
                </div>

                <div className="relative w-72 mb-5">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search by name, category..."
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        className="w-full pl-9 pr-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-white placeholder:text-slate-300 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition"
                    />
                </div>

                <div className="bg-white rounded-xl border border-slate-100 overflow-hidden">
                    {loading ? (
                        <ListSkeleton />
                    ) : visible.length === 0 ? (
                        <EmptyState onNew={() => setFormState({})} filtered={Boolean(search)} />
                    ) : (
                        <>
                            {visible.map((p) => (
                                <div
                                    key={p.id}
                                    className="flex items-center justify-between px-6 py-4 border-b border-slate-100 last:border-none hover:bg-slate-50 transition group"
                                >
                                    <div>
                                        <p className="text-sm font-semibold text-slate-800">{p.productName}</p>
                                        <p className="text-xs text-slate-400">
                                            {p.category || "Uncategorized"} {p.unit ? `· ${p.unit}` : ""}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-6">
                                        <span className="text-sm font-medium text-slate-700">{formatINR(p.basePrice)}</span>
                                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button
                                                onClick={() => setFormState(p)}
                                                title="Edit product"
                                                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                                            >
                                                <Pencil size={14} />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(p)}
                                                disabled={deletingId === p.id}
                                                title="Delete product"
                                                className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-50 transition-colors"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    </div>
                                </div>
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

            {formState !== null && (
                <ProductFormModal
                    initial={formState.id ? formState : null}
                    onClose={() => setFormState(null)}
                    onSaved={() => {
                        setFormState(null);
                        loadProducts();
                    }}
                />
            )}
        </>
    );
};

export default Product;