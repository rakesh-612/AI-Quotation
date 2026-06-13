"use client";

import { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import { fetchSettings, saveSettings } from "@/app/slices/DashboardSlice/DashboardSlice";
import AppShell from "../../sidebar/components/Sidebar";

const inputCls =
    "w-full text-sm px-4 py-3 rounded-lg border border-slate-200 bg-white placeholder:text-slate-300 text-slate-700 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition";

const Field = ({ label, children }) => (
    <div>
        <label className="block text-sm text-slate-700 mb-1.5">{label}</label>
        {children}
    </div>
);

const SettingsContent = () => {
    const dispatch = useDispatch();
    const router   = useRouter();

    const userEmail    = useSelector((state) => state.auth?.user?.email ?? "");
    const savedProfile = useSelector((state) => state.settings?.profile ?? null);

    const [form, setForm] = useState({ companyName: "", gstin: "", address: "", logoUrl: "" });
    const [saving,  setSaving]  = useState(false);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        // setLoading(true);
        dispatch(fetchSettings({
            onFetchSettingsSuccess: (response) => {
                setLoading(false);
                if (response?.profile) {
                    setForm({
                        companyName: response.profile.companyName ?? "",
                        gstin:       response.profile.gstin       ?? "",
                        address:     response.profile.address     ?? "",
                        logoUrl:     response.profile.logoUrl     ?? "",
                    });
                }
            },
            onFetchSettingsFailure: () => setLoading(false),
            onFetchSettingsError:   () => setLoading(false),
        }));
    }, [dispatch]);

    useEffect(() => {
        if (savedProfile) {
            setForm({
                companyName: savedProfile.companyName ?? "",
                gstin:       savedProfile.gstin       ?? "",
                address:     savedProfile.address     ?? "",
                logoUrl:     savedProfile.logoUrl     ?? "",
            });
        }
    }, [savedProfile]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
    };

    const handleSave = () => {
        setSaving(true);
        dispatch(saveSettings({
            param: { ...form },
            onSaveSettingsSuccess: (response) => {
                setSaving(false);
                toast.success(response?.message || "Settings saved successfully.");
            },
            onSaveSettingsFailure: () => { setSaving(false); toast.error("Failed to save settings. Please try again."); },
            onSaveSettingsError:   () => { setSaving(false); toast.error("Something went wrong. Please try again."); },
        }));
    };

    const handleLogout = () => {
        localStorage.removeItem("authToken");
        localStorage.removeItem("userEmail");
        localStorage.removeItem("userEmail");
        router.push("/");
    };

    const displayEmail =
        userEmail ||
        (typeof window !== "undefined" ? localStorage.getItem("userEmail") || "-" : "-");

    return (
        <div className="flex-1 p-8">
            <h1 className="text-2xl font-bold text-slate-800 mb-6">Settings</h1>

            <div className="space-y-5 max-w-2xl">
                {/* Company Profile */}
                <div className="bg-white rounded-xl border border-slate-100 p-7">
                    <h2 className="text-base font-semibold text-slate-800 mb-6">Company Profile</h2>

                    {loading ? (
                        <div className="flex items-center justify-center py-10 text-sm text-slate-400">Loading...</div>
                    ) : (
                        <div className="space-y-5">
                            <Field label="Company Name">
                                <input type="text" name="companyName" placeholder="Acme Manufacturing Pvt. Ltd."
                                    value={form.companyName} onChange={handleChange} className={inputCls} />
                            </Field>
                            <Field label="GSTIN">
                                <input type="text" name="gstin" placeholder="33AABCU9603R1ZX"
                                    value={form.gstin} onChange={handleChange} className={`${inputCls} uppercase`} />
                            </Field>
                            <Field label="Address">
                                <input type="text" name="address" placeholder="123, Industrial Area, Chennai - 600001"
                                    value={form.address} onChange={handleChange} className={inputCls} />
                            </Field>
                            <Field label="Logo URL">
                                <input type="url" name="logoUrl" placeholder="https://example.com/logo.png"
                                    value={form.logoUrl} onChange={handleChange} className={inputCls} />
                            </Field>

                            {form.logoUrl && (
                                <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100">
                                    <img src={form.logoUrl} alt="Logo preview"
                                        className="h-10 w-auto object-contain rounded"
                                        onError={(e) => { e.currentTarget.style.display = "none"; }} />
                                    <span className="text-xs text-slate-400">Logo preview</span>
                                </div>
                            )}

                            <button onClick={handleSave} disabled={saving}
                                className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium px-6 py-2.5 rounded-lg transition-colors">
                                {saving ? "Saving..." : "Save Changes"}
                            </button>
                        </div>
                    )}
                </div>

                {/* Account */}
                {/* <div className="bg-white rounded-xl border border-slate-100 p-7">
                    <h2 className="text-base font-semibold text-slate-800 mb-5">Account</h2>
                    <p className="text-sm text-slate-500 mb-5">
                        Signed in as <span className="font-semibold text-slate-700">{displayEmail}</span>
                    </p>
                    <button onClick={handleLogout}
                        className="bg-red-700 hover:bg-red-800 text-white text-sm font-medium px-5 py-2.5 rounded-lg transition-colors">
                        Logout
                    </button>
                </div> */}
            </div>
        </div>
    );
};

const Settings = () => (
    <AppShell>
        <SettingsContent />
    </AppShell>
);

export default Settings;
