import NewQuotation from "@/app/modules/quotation/components/Quotation";

// ============================================================
// app/(protected)/new-quotation/create/page.js
// Route unchanged. Previously a static placeholder ("Create Quotation"
// heading with no logic) — now renders the same NewQuotation component as
// /new-quotation/page.js so both routes work identically.
// ============================================================
export default function CreateQuotationPage() {
    return <NewQuotation />;
}