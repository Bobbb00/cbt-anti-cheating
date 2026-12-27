import { useCallback, useEffect, useRef, useState } from "react";
import type { ViolationType } from "@cbt/shared";

interface UseAntiCheatOptions {
    enabled: boolean;
    onViolation: (type: ViolationType, description: string) => void;
}

export function useAntiCheat({ enabled, onViolation }: UseAntiCheatOptions) {
    const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
        Boolean(document.fullscreenElement)
    );
    const lastVisibilityViolationRef = useRef<number>(0);
    const blurTimerRef = useRef<number | null>(null);
    const onViolationRef = useRef(onViolation);
    onViolationRef.current = onViolation;

    const enterFullscreen = useCallback(async () => {
        try {
            if (!document.fullscreenElement) {
                await document.documentElement.requestFullscreen();
            }
            setIsFullscreen(true);
        } catch {
            setIsFullscreen(Boolean(document.fullscreenElement));
        }
    }, []);

    useEffect(() => {
        if (!enabled) return;

        const handleFullscreenChange = () => {
            const active = Boolean(document.fullscreenElement);
            setIsFullscreen(active);
            if (!active) {
                onViolationRef.current(
                    "EXIT_FULLSCREEN",
                    "Siswa keluar dari mode layar penuh (Fullscreen)"
                );
            }
        };

        const handleVisibilityChange = () => {
            if (document.hidden) {
                lastVisibilityViolationRef.current = Date.now();
                onViolationRef.current(
                    "TAB_SWITCH",
                    "Siswa berpindah tab atau meminimalkan browser"
                );
            }
        };

        const handleWindowBlur = () => {
            if (blurTimerRef.current !== null) {
                window.clearTimeout(blurTimerRef.current);
            }
            blurTimerRef.current = window.setTimeout(() => {
                const elapsed = Date.now() - lastVisibilityViolationRef.current;
                if (elapsed > 500 && !document.hidden) {
                    onViolationRef.current(
                        "WINDOW_BLUR",
                        "Jendela ujian kehilangan fokus (klik di luar area ujian)"
                    );
                }
            }, 500);
        };

        const blockClipboard = (e: Event) => {
            e.preventDefault();
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            const key = e.key.toUpperCase();
            const isDevTools =
                key === "F12" ||
                (e.ctrlKey && e.shiftKey && (key === "I" || key === "J" || key === "C")) ||
                (e.ctrlKey && key === "U");

            if (isDevTools) {
                e.preventDefault();
                onViolationRef.current(
                    "DEVTOOLS_ATTEMPT",
                    `Mencoba membuka Developer Tools (${e.key})`
                );
                return;
            }

            if (e.altKey && key === "TAB") {
                e.preventDefault();
                onViolationRef.current(
                    "RESTRICTED_KEY",
                    "Mencoba menekan kombinasi tombol terlarang (Alt+Tab)"
                );
            }
        };

        document.addEventListener("fullscreenchange", handleFullscreenChange);
        document.addEventListener("visibilitychange", handleVisibilityChange);
        window.addEventListener("blur", handleWindowBlur);
        document.addEventListener("contextmenu", blockClipboard);
        document.addEventListener("copy", blockClipboard);
        document.addEventListener("cut", blockClipboard);
        document.addEventListener("paste", blockClipboard);
        document.addEventListener("keydown", handleKeyDown);

        return () => {
            if (blurTimerRef.current !== null) {
                window.clearTimeout(blurTimerRef.current);
            }
            document.removeEventListener("fullscreenchange", handleFullscreenChange);
            document.removeEventListener("visibilitychange", handleVisibilityChange);
            window.removeEventListener("blur", handleWindowBlur);
            document.removeEventListener("contextmenu", blockClipboard);
            document.removeEventListener("copy", blockClipboard);
            document.removeEventListener("cut", blockClipboard);
            document.removeEventListener("paste", blockClipboard);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [enabled]);

    return { isFullscreen, enterFullscreen };
}
