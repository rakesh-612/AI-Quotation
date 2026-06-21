"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import AppShell from "../../sidebar/components/Sidebar";

// Settings are persisted to localStorage since there is no backend
// /settings endpoint. If a backend profile API is added in future,
// replace the load/save helpers below with Redux dispatch calls.
const SETTINGS_KEY = "companyProfile";

const loadProfile = () => {
    try {
        const raw = localStorage.getItem(SETTINGS_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
};

const saveProfile = (profile) => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(profile));
};

const inputCls =
    "w-full text-sm px-4 py-3 rounded-lg border border-slate-200 bg-white placeholder:text-slate-300 text-slate-700 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition";

const Field = ({ label, children }) => (
    <div>
        <label className="block text-sm text-slate-700 mb-1.5">{label}</label>
        {children}
    </div>
);

const SettingsContent = () => {
    const router = useRouter();

    const [form, setForm] = useState({ companyName: "", gstin: "", address: "", logoUrl: "" });
    const [saving, setSaving] = useState(false);

    // Load saved profile from localStorage on mount
    useEffect(() => {
        const profile = loadProfile();
        if (profile) {
            setForm({
                companyName: profile.companyName ?? "",
                gstin: profile.gstin ?? "",
                address: profile.address ?? "",
                logoUrl: profile.logoUrl ?? "",
            });
        }
    }, []);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
    };

    const handleSave = () => {
        setSaving(true);
        try {
            saveProfile(form);
            toast.success("Settings saved successfully.");
        } catch {
            toast.error("Failed to save settings. Please try again.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="flex-1 p-8">
            <h1 className="text-2xl font-bold text-slate-800 mb-6">Settings</h1>

            <div className="space-y-5 max-w-2xl">
                {/* Company Profile */}
                <div className="bg-white rounded-xl border border-slate-100 p-7">
                    <h2 className="text-base font-semibold text-slate-800 mb-6">Company Profile</h2>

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
                </div>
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