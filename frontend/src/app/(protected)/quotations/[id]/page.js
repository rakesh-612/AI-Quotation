"use client";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import AppShell from "../../../../modules/sidebar/components/Sidebar";
import QuotationDetailView from "../../../../modules/quotation/components/QuotationDetailView";

// ============================================================
// app/(protected)/quotations/[id]/page.js
//
// This is the single shared "read" page for a quotation. It is reached:
//   1. From QuotationsList.js — clicking a row, or the "eye" icon
//   2. From Dashboard.js — clicking a row under "Recent Quotations"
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