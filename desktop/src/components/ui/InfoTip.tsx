import { Info } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface InfoTipProps {
  label: string;
  what: string;
  when: string;
  align?: "left" | "right";
}

interface TipCoords {
  left: number;
  top?: number;
  bottom?: number;
}

const TOOLTIP_WIDTH = 256;

export function InfoTip({ label, what, when, align = "right" }: InfoTipProps) {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [coords, setCoords] = useState<TipCoords>({ left: 8, top: 8 });
  const rootRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const tipId = useId();

  const updatePosition = useCallback(() => {
    const btn = buttonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const rawLeft = align === "right" ? rect.right - TOOLTIP_WIDTH : rect.left;
    const left = Math.max(8, Math.min(window.innerWidth - TOOLTIP_WIDTH - 8, rawLeft));
    const placeAbove = rect.bottom + 148 > window.innerHeight && rect.top > 148;
    if (placeAbove) {
      setCoords({ left, bottom: window.innerHeight - rect.top + 6 });
    } else {
      setCoords({ left, top: rect.bottom + 6 });
    }
  }, [align]);

  useLayoutEffect(() => {
    if (open) updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (ev: MouseEvent) => {
      const target = ev.target as Node;
      if (
        rootRef.current &&
        !rootRef.current.contains(target) &&
        (!popoverRef.current || !popoverRef.current.contains(target))
      ) {
        setOpen(false);
        setPinned(false);
      }
    };
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        setOpen(false);
        setPinned(false);
      }
    };
    const handleReposition = () => updatePosition();

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [open, updatePosition]);

  return (
    <span
      ref={rootRef}
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => {
        if (!pinned) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-label={`Información sobre ${label}`}
        aria-expanded={open}
        aria-describedby={open ? tipId : undefined}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setPinned((prev) => {
            const next = !prev;
            setOpen(next);
            return next;
          });
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          if (!pinned) setOpen(false);
        }}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-primary/10 hover:text-primary dark:text-ink-muted-dark dark:hover:bg-primary-dark/15 dark:hover:text-primary-dark"
      >
        <Info className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={popoverRef}
              id={tipId}
              role="tooltip"
              style={{
                position: "fixed",
                left: coords.left,
                top: coords.top,
                bottom: coords.bottom,
                width: TOOLTIP_WIDTH,
                zIndex: 9999,
              }}
              onMouseEnter={() => setOpen(true)}
              onMouseLeave={() => {
                if (!pinned) setOpen(false);
              }}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              className="rounded-md border border-border bg-surface-elevated p-2.5 text-left text-xs leading-relaxed text-ink shadow-lg dark:border-border-dark dark:bg-surface-elevated-dark dark:text-ink-dark"
            >
              <p>{what}</p>
              <p className="mt-1.5 border-t border-border pt-1.5 text-ink-muted dark:border-border-dark dark:text-ink-muted-dark">
                <span className="font-semibold text-ink dark:text-ink-dark">Cuándo usarlo: </span>
                {when}
              </p>
            </div>,
            document.body,
          )
        : null}
    </span>
  );
}
