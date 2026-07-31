"use client";

import { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-hot-toast";
import { fetchSettings, updateSettings } from "@/app/slices/SettingsSlice/SettingsSlice";

// ============================================================
// Settings.js
// NEW (Point 10, enhancement 2/4) — previously persisted to localStorage
// only (see SETTINGS_KEY / loadProfile / saveProfile in the old version),
// meaning the company profile never synced across devices/browsers and
// was lost on any cache clear. Now backed by a real per-user database row
// via GET/PUT /settings (settings_router.py), same pattern as every other
// screen in this app.
// ============================================================

const inputCls =
    "w-full text-sm px-4 py-3 rounded-lg border border-slate-200 bg-white placeholder:text-slate-300 text-slate-700 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition";

const Field = ({ label, children }) => (
    <div>
        <label className="block text-sm text-slate-700 mb-1.5">{label}</label>
        {children}
    </div>
);

const FormSkeleton = () => (
    <div className="space-y-5 animate-pulse">
        {[...Array(4)].map((_, i) => (
            <div key={i} className="space-y-1.5">
                <div className="h-3 w-24 bg-slate-100 rounded" />
                <div className="h-11 bg-slate-100 rounded-lg" />
            </div>
        ))}
    </div>
);

const SettingsContent = () => {
    const dispatch = useDispatch();
    const profile = useSelector((state) => state.settings?.profile);

    const [form, setForm] = useState({ companyName: "", gstin: "", address: "", logoUrl: "", aiGroundingEnabled: true });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [dirty, setDirty] = useState(false);

    useEffect(() => {
        dispatch(
            fetchSettings({
                onFetchSettingsSuccess: (settings) => {
                    setForm(settings);
                    setLoading(false);
                },
                onFetchSettingsFailure: () => {
                    setLoading(false);
                    toast.error("Failed to load settings.");
                },
                onFetchSettingsError: () => {
                    setLoading(false);
                    toast.error("Something went wrong loading settings.");
                },
            })
        );
    }, [dispatch]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
        setDirty(true);
    };

    // M-13: boolean toggle for the AI-grounding opt-out.
    const handleToggle = (name) => {
        setForm((prev) => ({ ...prev, [name]: !prev[name] }));
        setDirty(true);
    };

    // Disabled until something has actually changed since the last load/save —
    // per Point 4's "disable buttons when nothing to do" pattern.
    const canSave = dirty && !saving;

    const handleSave = () => {
        if (!canSave) return;
        setSaving(true);
        dispatch(
            updateSettings({
                param: form,
                onUpdateSettingsSuccess: (settings) => {
                    setSaving(false);
                    setForm(settings);
                    setDirty(false);
                    toast.success("Settings saved successfully.");
                },
                onUpdateSettingsFailure: () => {
                    setSaving(false);
                    toast.error("Failed to save settings. Please try again.");
                },
                onUpdateSettingsError: () => {
                    setSaving(false);
                    toast.error("Something went wrong. Please try again.");
                },
            })
        );
    };

    return (
        <div className="flex-1 p-4 sm:p-6 lg:p-8">
            <h1 className="text-2xl font-bold text-slate-800 mb-6">Settings</h1>

            <div className="space-y-5 max-w-2xl">
                <div className="bg-white rounded-xl border border-slate-100 p-7">
                    <h2 className="text-base font-semibold text-slate-800 mb-6">Company Profile</h2>

                    {loading ? (
                        <FormSkeleton />
                    ) : (
                        <div className="space-y-5">
                            <Field label="Company Name">
                                <input
                                    type="text"
                                    name="companyName"
                                    placeholder="Acme Manufacturing Pvt. Ltd."
                                    value={form.companyName}
                                    onChange={handleChange}
                                    className={inputCls}
                                />
                            </Field>
                            <Field label="GSTIN">
                                <input
                                    type="text"
                                    name="gstin"
                                    placeholder="33AABCU9603R1ZX"
                                    value={form.gstin}
                                    onChange={handleChange}
                                    className={`${inputCls} uppercase`}
                                />
                            </Field>
                            <Field label="Address">
                                <input
                                    type="text"
                                    name="address"
                                    placeholder="123, Industrial Area, Chennai - 600001"
                                    value={form.address}
                                    onChange={handleChange}
                                    className={inputCls}
                                />
                            </Field>
                            <Field label="Logo URL">
                                <input
                                    type="url"
                                    name="logoUrl"
                                    placeholder="https://example.com/logo.png"
                                    value={form.logoUrl}
                                    onChange={handleChange}
                                    className={inputCls}
                                />
                            </Field>

                            {form.logoUrl && (
                                <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100">
                                    <img
                                        src={form.logoUrl}
                                        alt="Logo preview"
                                        className="h-10 w-auto object-contain rounded"
                                        onError={(e) => { e.currentTarget.style.display = "none"; }}
                                    />
                                    <span className="text-xs text-slate-400">Logo preview</span>
                                </div>
                            )}

                            {/* M-13: privacy control for AI grounding. When off,
                                the AI chat is NOT given the user's real customer
                                names, quotation figures, or revenue - the backend
                                skips building the business-data snapshot entirely. */}
                            <div className="flex items-start justify-between gap-4 p-4 rounded-lg bg-slate-50 border border-slate-100">
                                <div>
                                    <p className="text-sm font-medium text-slate-800">Use my business data in AI chat</p>
                                    <p className="text-xs text-slate-400 mt-1 max-w-md">
                                        When on, the AI assistant can reference your customers, quotations and
                                        revenue to answer questions. Turn off to keep that data out of AI requests;
                                        the assistant will still help with general tasks.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={form.aiGroundingEnabled}
                                    onClick={() => handleToggle("aiGroundingEnabled")}
                                    className={`relative shrink-0 inline-flex h-6 w-11 items-center rounded-full transition-colors ${form.aiGroundingEnabled ? "bg-blue-600" : "bg-slate-300"}`}
                                >
                                    <span
                                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${form.aiGroundingEnabled ? "translate-x-6" : "translate-x-1"}`}
                                    />
                                </button>
                            </div>

                            <button
                                onClick={handleSave}
                                disabled={!canSave}
                                className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-medium px-6 py-2.5 rounded-lg transition-colors"
                            >
                                {saving ? "Saving..." : "Save Changes"}
                            </button>
                            {!dirty && (
                                <p className="text-xs text-slate-400">No changes to save yet.</p>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

const Settings = () => (
    <>
        <SettingsContent />
    </>
);

export default Settings;