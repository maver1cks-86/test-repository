import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

interface DetailPanelProps {
  open: boolean;
  onClose: () => void;
  /** Main heading shown in the sticky header */
  title: string;
  /** Optional small subtitle above the title */
  subtitle?: string;
  /** Content rendered in the scrollable body */
  children: ReactNode;
  /** Content rendered in the sticky footer (actions row) */
  footer?: ReactNode;
  /** Tailwind max-width class — defaults to "max-w-[480px]" */
  maxWidth?: string;
}

/**
 * Shared right-side detail panel (drawer) used across Awards, IPR,
 * Consultancy, Research, and Publications pages.
 *
 * - Slides in from the right on open, slides out on close.
 * - Closes on Escape key or backdrop click.
 * - Sticky header + footer with scrollable body.
 */
export function DetailPanel({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth = "max-w-[480px]",
}: DetailPanelProps) {
  // Close on Escape key
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (open) window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 bg-black/30 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Panel */}
          <motion.div
            key="panel"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            className={`relative w-full ${maxWidth} bg-white h-full overflow-y-auto shadow-2xl flex flex-col`}
          >
            {/* Sticky header */}
            <div className="flex items-center justify-between px-5 py-4 border-b sticky top-0 bg-white z-10">
              <div>
                {subtitle && (
                  <p className="text-xs text-gray-400 font-mono">{subtitle}</p>
                )}
                <h2 className="font-bold text-gray-900 mt-0.5">{title}</h2>
              </div>
              <button
                onClick={onClose}
                aria-label="Close panel"
                className="p-1.5 rounded-lg hover:bg-gray-100 transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable body */}
            <div className="p-5 space-y-5 flex-1">{children}</div>

            {/* Sticky footer */}
            {footer && (
              <div className="sticky bottom-0 bg-white border-t px-5 py-4 flex gap-2 justify-end">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/** Reusable labelled info row for panel body sections */
export function InfoRow({
  label,
  value,
}: {
  label: string;
  value?: string | number | null;
}) {
  if (value == null || value === "") return null;
  return (
    <div>
      <p className="text-xs text-gray-400 uppercase tracking-wide">{label}</p>
      <p className="text-sm text-gray-800 mt-0.5">{value}</p>
    </div>
  );
}

/** Section header used inside panels */
export function PanelSection({
  icon: Icon,
  title,
  children,
}: {
  icon?: React.ElementType;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
        {Icon && <Icon className="h-3.5 w-3.5" />}
        {title}
      </h3>
      {children}
    </section>
  );
}
