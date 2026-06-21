"use client";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import AppShell from "@/app/modules/sidebar/components/Sidebar";
import QuotationDetailView from "@/app/modules/quotation/components/QuotationDetailView";

// ============================================================
// app/(protected)/quotations/[id]/page.js
// Route: /quotations/[id] — unchanged, per file-skeleton requirement.
//
// This is the single shared "read" page for a quotation. It is reached:
//   1. From QuotationsList.js — clicking a row, the "eye" icon, or the
//      "pencil" icon (which appends ?edit=1 to open straight into edit mode)
//   2. From Dashboard.js — clicking a row under "Recent Quotations"
//
// FIX: previously imported AppShell/QuotationDetailView via relative paths
// (e.g. "../../../../modules/..."), which were miscounted by one level and
// would have resolved outside of src/app entirely, breaking this route at
// runtime. Switched to the "@/app/..." alias used consistently everywhere
// else in this codebase (NetworkManager, all sagas, all other page
// components) so there's no path-depth counting to get wrong.
//
// All the actual rendering/logic lives in QuotationDetailView so that the
// post-create popup (QuotationViewModal.js) can reuse the exact same UI
// without duplicating it.
// ============================================================
const QuotationDetailPage = () => {
    const params = useParams();
    const router = useRouter();
    const searchParams = useSearchParams();
    const quotationId = params?.id;
    const initialEdit = searchParams.get("edit") === "1";

    return (
        <AppShell>
            <div className="flex-1 flex flex-col">
                <div className="px-8 pt-6">
                    <button
                        onClick={() => router.push("/quotations")}
                        className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700 transition-colors"
                    >
                        <ChevronLeft size={14} /> Back to Quotations
                    </button>
                </div>
                <QuotationDetailView
                    quotationId={quotationId}
                    variant="page"
                    initialEdit={initialEdit}
                />
            </div>
        </AppShell>
    );
};

export default QuotationDetailPage;