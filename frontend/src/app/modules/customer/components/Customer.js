"use client";

// ============================================================
// Customer.js
// Full Customers screen: search, pagination, add/edit modal, delete.
//
// Backend contract (customer_schema.py):
//   CustomerCreate requires: company_name, contact_person
//   Everything else (email, phone, gstin, state, address) is optional.
// The Save button is disabled until both required fields are filled —
// per Point 4.
// ============================================================

import { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-hot-toast";
import { Plus, Search, Pencil, Trash2, ChevronLeft, ChevronRight, X } from "lucide-react";
import {
    fetchCustomers,
    addCustomer,
    updateCustomer,
    deleteCustomer,
} from "@/app/slices/CustomerSlice/CustomerSlice";

const PAGE_LIMIT = 10;

const inputCls =
    "w-full text-sm px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white placeholder:text-slate-300 text-slate-700 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition";

const EMPTY_FORM = {
    companyName: "",
    contactName: "",
    email: "",
    phone: "",
    gstin: "",
    state: "",
    address: "",
};

// ── Loading skeleton ─────────────────────────────────────────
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
            {filtered ? "No customers match your search." : "No customers found."}
        </p>
        {!filtered && (
            <button
                onClick={onNew}
                className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-5 py-2.5 rounded-lg transition-colors"
            >
                Add your first customer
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
const CustomerFormModal = ({ initial, onClose, onSaved }) => {
    const dispatch = useDispatch();
    const isEdit = Boolean(initial?.id);
    const [form, setForm] = useState(initial ? { ...EMPTY_FORM, ...initial } : EMPTY_FORM);
    const [saving, setSaving] = useState(false);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
    };

    // Required per CustomerCreate schema: company_name, contact_person
    const canSave = form.companyName.trim() && form.contactName.trim() && !saving;

    const handleSave = () => {
        if (!canSave) return;
        setSaving(true);

        const action = isEdit ? updateCustomer : addCustomer;
        const param = isEdit ? { customerId: initial.id, ...form } : form;

        dispatch(
            action({
                param,
                [`on${isEdit ? "UpdateCustomer" : "AddCustomer"}Success`]: () => {
                    setSaving(false);
                    toast.success(isEdit ? "Customer updated successfully." : "Customer added successfully.");
                    onSaved();
                },
                [`on${isEdit ? "UpdateCustomer" : "AddCustomer"}Failure`]: (data) => {
                    setSaving(false);
                    toast.error(data?.detail || (isEdit ? "Failed to update customer." : "Failed to add customer."));
                },
                [`on${isEdit ? "UpdateCustomer" : "AddCustomer"}Error`]: () => {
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
                    <h2 className="text-lg font-bold text-slate-800">
                        {isEdit ? "Edit Customer" : "Add Customer"}
                    </h2>
                    <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400">
                        <X size={18} />
                    </button>
                </div>

                <div className="space-y-4">
                    <div>
                        <label className="block text-xs text-slate-500 mb-1.5">Company Name *</label>
                        <input name="companyName" value={form.companyName} onChange={handleChange} className={inputCls} />
                    </div>
                    <div>
                        <label className="block text-xs text-slate-500 mb-1.5">Contact Person *</label>
                        <input name="contactName" value={form.contactName} onChange={handleChange} className={inputCls} />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs text-slate-500 mb-1.5">Email</label>
                            <input type="email" name="email" value={form.email || ""} onChange={handleChange} className={inputCls} />
                        </div>
                        <div>
                            <label className="block text-xs text-slate-500 mb-1.5">Phone</label>
                            <input name="phone" value={form.phone || ""} onChange={handleChange} className={inputCls} />
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs text-slate-500 mb-1.5">GSTIN</label>
                            <input name="gstin" value={form.gstin || ""} onChange={handleChange} className={`${inputCls} uppercase`} />
                        </div>
                        <div>
                            <label className="block text-xs text-slate-500 mb-1.5">State</label>
                            <input name="state" value={form.state || ""} onChange={handleChange} className={inputCls} />
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs text-slate-500 mb-1.5">Address</label>
                        <input name="address" value={form.address || ""} onChange={handleChange} className={inputCls} />
                    </div>
                </div>

                <div className="flex items-center gap-3 mt-6">
                    <button
                        onClick={handleSave}
                        disabled={!canSave}
                        className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium px-5 py-2.5 rounded-lg transition-colors"
                    >
                        {saving ? "Saving..." : isEdit ? "Save Changes" : "Add Customer"}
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
                    <p className="text-xs text-slate-400 mt-2">Company name and contact person are required.</p>
                )}
            </div>
        </div>
    );
};

// ── Main screen ───────────────────────────────────────────────
const Customer = () => {
    const dispatch = useDispatch();
    const customers = useSelector((state) => state.customer?.list ?? []);

    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [deletingId, setDeletingId] = useState(null);
    const [formState, setFormState] = useState(null); // null | {} (add) | customer (edit)

    useEffect(() => {
        const handle = setTimeout(() => {
            setSearch(searchInput.trim());
            setPage(1);
        }, 400);
        return () => clearTimeout(handle);
    }, [searchInput]);

    const loadCustomers = () => {
        setLoading(true);
        dispatch(
            fetchCustomers({
                param: { page, limit: PAGE_LIMIT + 1, search: search || undefined },
                onFetchCustomersSuccess: () => setLoading(false),
                onFetchCustomersFailure: () => setLoading(false),
                onFetchCustomersError: () => setLoading(false),
            })
        );
    };

    useEffect(() => {
        loadCustomers();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dispatch, page, search]);

    const hasNext = customers.length > PAGE_LIMIT;
    const visible = customers.slice(0, PAGE_LIMIT);

    const handleDelete = (customer) => {
        if (!window.confirm(`Delete customer "${customer.companyName}"? This cannot be undone.`)) return;

        setDeletingId(customer.id);
        dispatch(
            deleteCustomer({
                param: { customerId: customer.id },
                onDeleteCustomerSuccess: () => {
                    setDeletingId(null);
                    toast.success("Customer deleted successfully.");
                    if (visible.length === 1 && page > 1) setPage((p) => p - 1);
                    else loadCustomers();
                },
                onDeleteCustomerFailure: (data) => {
                    setDeletingId(null);
                    // H-7: shows e.g. "This customer has N quotation(s)..."
                    toast.error(data?.detail || "Failed to delete customer.");
                },
                onDeleteCustomerError: () => {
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
                    <h1 className="text-2xl font-bold text-slate-800">Customers</h1>
                    <button
                        onClick={() => setFormState({})}
                        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2.5 rounded-lg transition-colors"
                    >
                        <Plus size={15} /> Add Customer
                    </button>
                </div>

                <div className="relative w-72 mb-5">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search by company, contact, or email..."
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
                            {visible.map((c) => (
                                <div
                                    key={c.id}
                                    className="flex items-center justify-between px-6 py-4 border-b border-slate-100 last:border-none hover:bg-slate-50 transition group"
                                >
                                    <div>
                                        <p className="text-sm font-semibold text-slate-800">{c.companyName}</p>
                                        <p className="text-xs text-slate-400">
                                            {c.contactName} {c.email ? `· ${c.email}` : ""}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button
                                            onClick={() => setFormState(c)}
                                            title="Edit customer"
                                            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                                        >
                                            <Pencil size={14} />
                                        </button>
                                        <button
                                            onClick={() => handleDelete(c)}
                                            disabled={deletingId === c.id}
                                            title="Delete customer"
                                            className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-50 transition-colors"
                                        >
                                            <Trash2 size={14} />
                                        </button>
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
                <CustomerFormModal
                    initial={formState.id ? formState : null}
                    onClose={() => setFormState(null)}
                    onSaved={() => {
                        setFormState(null);
                        loadCustomers();
                    }}
                />
            )}
        </>
    );
};

export default Customer;