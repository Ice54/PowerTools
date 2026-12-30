import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';

// ---------------------------------------------------------------------------
// Persistent Desktop Menu Bar (macOS / Qt / Fluent 2)
// ---------------------------------------------------------------------------

export interface MenuEntry {
  id: string;
  label: string;
  shortcut?: string;
  disabled?: boolean;
  danger?: boolean;
  separator?: boolean;
  onSelect?: () => void;
}

export interface MenuGroup {
  id: string;
  label: string;
  items: MenuEntry[];
}

export const DesktopMenuBar: React.FC<{
  menus: MenuGroup[];
  rightContent?: React.ReactNode;
}> = ({ menus, rightContent }) => {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenuId) return;
    const onDown = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenuId(null);
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const idx = menus.findIndex((m) => m.id === openMenuId);
        if (idx !== -1) {
          const nextIdx =
            e.key === 'ArrowRight'
              ? (idx + 1) % menus.length
              : (idx - 1 + menus.length) % menus.length;
          setOpenMenuId(menus[nextIdx].id);
        }
      }
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [openMenuId, menus]);

  return (
    <div
      ref={barRef}
      role="menubar"
      aria-label="Application menu bar"
      className="flex h-8 shrink-0 items-center justify-between border-b border-line bg-chrome px-2 text-xs select-none"
    >
      <div className="flex items-center gap-0.5">
        {menus.map((menu) => {
          const open = openMenuId === menu.id;
          return (
            <div key={menu.id} className="relative">
              <button
                type="button"
                role="menuitem"
                aria-haspopup="menu"
                aria-expanded={open}
                onClick={() => setOpenMenuId(open ? null : menu.id)}
                onMouseEnter={() => {
                  if (openMenuId && openMenuId !== menu.id) setOpenMenuId(menu.id);
                }}
                className={`flex h-6 min-w-6 items-center whitespace-nowrap rounded px-2.5 text-xs font-medium transition-colors ${
                  open
                    ? 'bg-accent text-on-accent'
                    : 'text-ink-secondary hover:bg-hover hover:text-ink'
                }`}
              >
                {menu.label}
              </button>

              {open && (
                <div
                  role="menu"
                  className="fixed z-50 mt-0.5 min-w-56 rounded-lg border border-line-control bg-elevated py-1 shadow-xl"
                >
                  {menu.items.map((item) =>
                    item.separator ? (
                      <div key={item.id} role="separator" className="my-1 border-t border-line" />
                    ) : (
                      <button
                        key={item.id}
                        type="button"
                        role="menuitem"
                        disabled={item.disabled}
                        onClick={() => {
                          setOpenMenuId(null);
                          item.onSelect?.();
                        }}
                        className={`flex h-8 w-full items-center justify-between gap-6 px-3 text-left text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                          item.danger
                            ? 'text-danger-ink hover:bg-danger-soft'
                            : 'text-ink hover:bg-accent hover:text-on-accent'
                        }`}
                      >
                        <span className="whitespace-nowrap">{item.label}</span>
                        {item.shortcut && (
                          <span className="font-mono text-[10px] opacity-70">{item.shortcut}</span>
                        )}
                      </button>
                    )
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {rightContent && <div className="flex items-center gap-2 pr-1">{rightContent}</div>}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Cursor-positioned Right-Click Context Menu
// ---------------------------------------------------------------------------

export interface ContextMenuAction {
  id: string;
  label: string;
  shortcut?: string;
  icon?: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
  separator?: boolean;
  onSelect?: () => void;
}

export const ContextMenu: React.FC<{
  x: number;
  y: number;
  actions: ContextMenuAction[];
  onClose: () => void;
}> = ({ x, y, actions, onClose }) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState({ left: x, top: y });

  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const maxLeft = window.innerWidth - rect.width - 8;
    const maxTop = window.innerHeight - rect.height - 8;
    setCoords({
      left: Math.max(8, Math.min(x, maxLeft)),
      top: Math.max(8, Math.min(y, maxTop)),
    });
  }, [x, y]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onClose);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onClose);
    };
  }, [onClose]);

  return (
    <div
      ref={menuRef}
      role="menu"
      style={{ left: coords.left, top: coords.top }}
      className="fixed z-50 min-w-56 rounded-lg border border-line-control bg-elevated py-1 shadow-2xl"
    >
      {actions.map((action) =>
        action.separator ? (
          <div key={action.id} role="separator" className="my-1 border-t border-line" />
        ) : (
          <button
            key={action.id}
            type="button"
            role="menuitem"
            disabled={action.disabled}
            onClick={() => {
              onClose();
              action.onSelect?.();
            }}
            className={`flex h-8 w-full items-center justify-between gap-5 px-3 text-left text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
              action.danger
                ? 'text-danger-ink hover:bg-danger-soft'
                : 'text-ink hover:bg-hover'
            }`}
          >
            <span className="flex items-center gap-2 whitespace-nowrap">
              {action.icon && <span className="opacity-80">{action.icon}</span>}
              {action.label}
            </span>
            {action.shortcut && (
              <span className="font-mono text-[10px] text-ink-muted">{action.shortcut}</span>
            )}
          </button>
        )
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Accessible Confirmation Dialog (Nielsen Heuristic #5 + Qt button order)
// ---------------------------------------------------------------------------

export interface ConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  danger = true,
  onConfirm,
  onCancel,
}) => {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={onCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="cs-confirm-title"
        aria-describedby="cs-confirm-desc"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-line-control bg-elevated shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 px-5 pt-5">
          <div className="flex items-start gap-3">
            {danger && (
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-danger-soft text-danger-ink">
                <AlertTriangle className="h-4 w-4" />
              </div>
            )}
            <div>
              <h2 id="cs-confirm-title" className="text-sm font-semibold text-ink">
                {title}
              </h2>
              <p
                id="cs-confirm-desc"
                className="mt-1.5 text-xs leading-relaxed text-ink-secondary"
              >
                {description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ink-muted hover:bg-hover hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2 border-t border-line bg-chrome px-5 py-3">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="h-8 rounded-lg border border-line-control bg-panel px-4 text-xs font-medium text-ink transition-colors hover:bg-hover"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`h-8 rounded-lg px-4 text-xs font-semibold transition-colors ${
              danger
                ? 'bg-danger text-on-danger hover:bg-danger-hover'
                : 'bg-accent text-on-accent hover:bg-accent-hover'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
