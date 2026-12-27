interface ViolationModalProps {
    isOpen: boolean;
    reason: string;
    violationCount: number;
    maxViolations: number;
}

export function ViolationModal({
    isOpen,
    reason,
    violationCount,
    maxViolations,
}: ViolationModalProps) {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 bg-slate-950/95 flex items-center justify-center p-6">
            <div className="bg-white border-4 border-red-600 rounded-2xl max-w-lg w-full p-8 text-center shadow-2xl">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-100 text-red-700 flex items-center justify-center text-3xl font-extrabold">
                    !
                </div>
                <h2 className="text-2xl font-extrabold text-red-700 mb-3">
                    SESI UJIAN DIKUNCI
                </h2>
                <p className="text-base text-slate-800 mb-4 leading-relaxed">
                    {reason}
                </p>
                <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-5 text-red-900 font-semibold">
                    Total Pelanggaran: {violationCount} / {maxViolations}
                </div>
                <p className="text-base font-bold text-slate-900 bg-amber-100 border border-amber-300 rounded-lg p-4">
                    Silakan angkat tangan dan lapor ke Pengawas Lab untuk membuka
                    kunci ujian Anda. Layar akan terbuka otomatis setelah dibuka
                    oleh Pengawas.
                </p>
            </div>
        </div>
    );
}
