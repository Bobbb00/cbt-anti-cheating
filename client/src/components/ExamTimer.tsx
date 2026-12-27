import { useEffect, useRef, useState } from "react";

interface ExamTimerProps {
    serverTime: string;
    endTime: string;
    onTimeUp: () => void;
}

function formatRemaining(ms: number): string {
    const totalSeconds = Math.max(0, Math.floor(ms / 1000));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    return [hours, minutes, seconds]
        .map((v) => String(v).padStart(2, "0"))
        .join(":");
}

export function ExamTimer({ serverTime, endTime, onTimeUp }: ExamTimerProps) {
    const offsetRef = useRef<number>(new Date(serverTime).getTime() - Date.now());
    const endMsRef = useRef<number>(new Date(endTime).getTime());
    const firedRef = useRef(false);
    const onTimeUpRef = useRef(onTimeUp);
    onTimeUpRef.current = onTimeUp;

    const [remainingMs, setRemainingMs] = useState<number>(() =>
        Math.max(0, endMsRef.current - (Date.now() + offsetRef.current))
    );

    useEffect(() => {
        offsetRef.current = new Date(serverTime).getTime() - Date.now();
        endMsRef.current = new Date(endTime).getTime();
        firedRef.current = false;

        const tick = () => {
            const serverNow = Date.now() + offsetRef.current;
            const diff = Math.max(0, endMsRef.current - serverNow);
            setRemainingMs(diff);

            if (diff === 0 && !firedRef.current) {
                firedRef.current = true;
                onTimeUpRef.current();
            }
        };

        tick();
        const interval = window.setInterval(tick, 1000);
        return () => window.clearInterval(interval);
    }, [serverTime, endTime]);

    const isCritical = remainingMs <= 60_000;
    const isWarning = remainingMs > 60_000 && remainingMs <= 300_000;

    const badgeClass = isCritical
        ? "bg-red-600 text-white border-red-700 animate-pulse"
        : isWarning
          ? "bg-amber-500 text-slate-950 border-amber-600"
          : "bg-slate-900 text-white border-slate-700";

    return (
        <div
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border-2 font-mono text-lg font-bold ${badgeClass}`}
        >
            <span className="text-sm font-sans font-semibold uppercase tracking-wide">
                Sisa Waktu:
            </span>
            <span>{formatRemaining(remainingMs)}</span>
        </div>
    );
}
