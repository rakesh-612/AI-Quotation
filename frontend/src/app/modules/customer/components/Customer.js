"use client";

import { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-hot-toast";
import { ArrowLeft, Plus, Search, Users } from "lucide-react";
import { fetchCustomers, addCustomer } from "@/app/slices/DashboardSlice/DashboardSlice";
import AppShell from "../../sidebar/components/Sidebar";

// ── Indian states list ───────────────────────────────────────
const INDIAN_STATES = [
    "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
    "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
    "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram",
    "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana",
    "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
    "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu",
    "Delhi", "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry",
];

const inputCls =
    "w-full text-sm px-3 py-2.5 rounded-lg border border-slate-200 bg-white placeholder:text-slate-300 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition";

// ── Field component ──────────────────────────────────────────
const Field = ({ label, required, error, children }) => (
    <div>
        <label className="block text-sm text-slate-600 mb-1.5">
            {label} {required && <span className="text-slate-800">*</span>}
        </label>
        {children}
        {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
);

// ── Add Customer Form ────────────────────────────────────────
const AddCustomerForm = ({ onSuccess, onCancel }) => {
    const dispatch = useDispatch();

    const [form, setForm] = useState({
        companyName: "", contactName: "", email: "",
        phone: "", gstin: "", state: "", address: "",
    });
    const [errors, setErrors] = useState({});
    const [loading, setLoading] = useState(false);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
        if (errors[name]) setErrors((prev) => ({ ...prev, [name]: "" }));
    };

    const validate = () => {
        const errs = {};
        if (!form.companyName.trim()) errs.companyName = "Required";
        if (!form.email.trim()) {
            errs.email = "Required";
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
            errs.email = "Enter a valid email";
        }
        return errs;
    };

    const handleSubmit = () => {
        const errs = validate();
        if (Object.keys(errs).length) { setErrors(errs); return; }
        setLoading(true);
        dispatch(
            addCustomer({
                param: { ...form },
                onAddCustomerSuccess: (response) => {
                    setLoading(false);
                    toast.success(response?.message || "Customer added successfully.");
                    onSuccess();
                },
                onAddCustomerFailure: () => { setLoading(false); toast.error("Failed to add customer. Please try again."); },
                onAddCustomerError:   () => { setLoading(false); toast.error("Something went wrong. Please try again."); },
            })
        );
    };

    return (
        <div className="flex-1 p-8">
            <div className="flex items-center gap-3 mb-8">
                <button onClick={onCancel} className="text-slate-500 hover:text-slate-800 transition">
                    <ArrowLeft size={20} />
                </button>
                <h1 className="text-2xl font-bold text-slate-800">Add Customer</h1>
            </div>

            <div className="bg-white rounded-xl border border-slate-100 p-7 max-w-3xl">
                <h2 className="text-base font-semibold text-slate-800 mb-6">Customer Details</h2>

                <div className="space-y-5">
                    <Field label="Company Name" required error={errors.companyName}>
                        <input type="text" name="companyName" placeholder="Acme Industries Pvt. Ltd."
                            value={form.companyName} onChange={handleChange} className={inputCls} />
                    </Field>

                    <div className="grid grid-cols-2 gap-4">
                        <Field label="Contact Name">
                            <input type="text" name="contactName" placeholder="Rajesh Kumar"
                                value={form.contactName} onChange={handleChange} className={inputCls} />
                        </Field>
                        <Field label="Email" required error={errors.email}>
                            <input type="email" name="email" placeholder="contact@acme.com"
                                value={form.email} onChange={handleChange} className={inputCls} />
                        </Field>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <Field label="Phone">
                            <input type="tel" name="phone" placeholder="+91 98765 43210"
                                value={form.phone} onChange={handleChange} className={inputCls} />
                        </Field>
                        <Field label="GSTIN">
                            <input type="text" name="gstin" placeholder="33AABCU9603R1ZX"
                                value={form.gstin} onChange={handleChange} className={`${inputCls} uppercase`} />
                        </Field>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <Field label="State">
                            <div className="relative">
                                <select name="state" value={form.state} onChange={handleChange}
                                    className={`${inputCls} appearance-none pr-8 ${!form.state ? "text-slate-300" : "text-slate-700"}`}>
                                    <option value="" disabled>Select state</option>
                                    {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                                </select>
                                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">▾</span>
                            </div>
                        </Field>
                    </div>

                    <Field label="Address">
                        <input type="text" name="address" placeholder="123, Industrial Area, Chennai - 600001"
                            value={form.address} onChange={handleChange} className={inputCls} />
                    </Field>
                </div>

                <div className="flex items-center gap-3 mt-8">
                    <button onClick={handleSubmit} disabled={loading}
                        className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium px-6 py-2.5 rounded-lg transition-colors">
                        {loading ? "Adding..." : "Add Customer"}
                    </button>
                    <button onClick={onCancel}
                        className="text-sm font-medium text-slate-600 border border-slate-200 px-6 py-2.5 rounded-lg hover:bg-slate-50 transition-colors">
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    );
};

// ── Customer list item ───────────────────────────────────────
const CustomerCard = ({ customer }) => (
    <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 last:border-none hover:bg-slate-50 cursor-pointer transition">
        <div>
            <p className="text-sm font-semibold text-slate-800">{customer.companyName}</p>
            <p className="text-xs text-slate-400 mt-0.5">
                {customer.contactName && `${customer.contactName} · `}{customer.email}
            </p>
        </div>
        <div className="text-right">
            {customer.phone && <p className="text-xs text-slate-500">{customer.phone}</p>}
            {customer.state && <p className="text-xs text-slate-400 mt-0.5">{customer.state}</p>}
        </div>
    </div>
);

// ── Customers List Page ──────────────────────────────────────
const CustomersListPage = ({ onAddCustomer }) => {
    const dispatch = useDispatch();
    const customers = useSelector((state) => state.customer?.list ?? []);
    const [searchQuery, setSearchQuery] = useState("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        // setLoading(true);
        dispatch(fetchCustomers({
            onFetchCustomersSuccess: () => setLoading(false),
            onFetchCustomersFailure: () => setLoading(false),
            onFetchCustomersError:   () => setLoading(false),
        }));
    }, [dispatch]);

    const filtered = customers.filter((c) => {
        const q = searchQuery.toLowerCase();
        return c.companyName?.toLowerCase().includes(q) ||
               c.contactName?.toLowerCase().includes(q) ||
               c.email?.toLowerCase().includes(q);
    });

    return (
        <div className="flex-1 p-8">
            <div className="flex items-center justify-between mb-6">
                <h1 className="text-2xl font-bold text-slate-800">Customers</h1>
                <button onClick={onAddCustomer}
                    className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2.5 rounded-lg transition-colors">
                    <Plus size={15} /> Add Customer
                </button>
            </div>

            <div className="relative w-72 mb-5">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type="text" placeholder="Search customers..." value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-white placeholder:text-slate-300 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition" />
            </div>

            <div className="bg-white rounded-xl border border-slate-100 overflow-hidden">
                {loading ? (
                    <div className="flex items-center justify-center py-20 text-sm text-slate-400">Loading...</div>
                ) : filtered.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 gap-4">
                        <Users size={36} className="text-slate-200" />
                        <p className="text-sm text-slate-400">
                            {searchQuery ? "No customers match your search." : "No customers yet."}
                        </p>
                        {!searchQuery && (
                            <button onClick={onAddCustomer}
                                className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-5 py-2.5 rounded-lg transition-colors">
                                Add your first customer
                            </button>
                        )}
                    </div>
                ) : (
                    filtered.map((customer) => (
                        <CustomerCard key={customer._id || customer.id} customer={customer} />
                    ))
                )}
            </div>
        </div>
    );
};

// ── Root ─────────────────────────────────────────────────────
const Customers = () => {
    const [view, setView] = useState("list"); // "list" | "add"

    return (
        <AppShell>
            {view === "add" ? (
                <AddCustomerForm onSuccess={() => setView("list")} onCancel={() => setView("list")} />
            ) : (
                <CustomersListPage onAddCustomer={() => setView("add")} />
            )}
        </AppShell>
    );
};

export default Customers;
