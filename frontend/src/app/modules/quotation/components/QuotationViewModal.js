"use client";

// ============================================================
// QuotationViewModal.js
// "Case-1" from the requirements: after a quotation is created (e.g. from
// the AI Generator flow on the New Quotation page), this popup shows the
// full detail view immediately — same UI as the /quotations/{id} page,
// just rendered in an overlay instead of navigating away.
//
// Usage (from the New Quotation / create flow):
//
//   const [viewingId, setViewingId] = useState(null);
//   ...
//   onCreateQuotationSuccess: (quotation) => setViewingId(quotation.id)
//   ...
//   {viewingId && (
//       <QuotationViewModal
//           quotationId={viewingId}
//           onClose={() => setViewingId(null)}
//       />
//   )}
// ============================================================

import { useEffect } from "react";
import QuotationDetailView from "./QuotationDetailView";

const QuotationViewModal = ({ quotationId, onClose }) => {
    // Lock background scroll while the modal is open
    useEffect(() => {
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = "";
        };
    }, []);

    if (!quotationId) return null;

    return (
        <div
            className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-6"
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose?.();
            }}
        >
            <div className="bg-[#F0EFEB] rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl">
                <QuotationDetailView quotationId={quotationId} variant="modal" onClose={onClose} />
            </div>
        </div>
    );
};

export default QuotationViewModal;