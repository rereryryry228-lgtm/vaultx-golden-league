import type { ReactNode } from "react";

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-background/70 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}
        className="anim-rise max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-border bg-popover p-5 sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-gold">{title}</h3>
          <button onClick={onClose} aria-label="Закрыть" className="rounded-full px-3 py-1 text-muted-foreground hover:bg-secondary">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const goldBtn = "rounded-xl bg-gold px-4 py-2 text-sm font-bold text-primary-foreground transition active:scale-95 disabled:opacity-40";

