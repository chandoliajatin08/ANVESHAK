import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { X, Activity } from 'lucide-react';
import { NAV_ITEMS } from './navConfig';
import { useTelemetry } from '../../context/TelemetryContext';

export const MobileNav = ({ isOpen, onClose, activePage, onSelectPage }) => {
  const { alerts } = useTelemetry();
  const unacknowledgedCount = alerts.filter((a) => !a.acknowledged).length;

  const dialogRef = useRef(null);
  const closeRef = useRef(null);

  useLayoutEffect(() => {
    if (!isOpen) return;
    const dialog = dialogRef.current;
    const opener = document.activeElement;
    dialog.showModal();
    closeRef.current.focus();
    return () => {
      dialog.close();
      opener?.focus();
    };
  }, [isOpen]);

  // A hidden modal would leave the desktop dashboard inert after resizing.
  useEffect(() => {
    if (!isOpen) return;
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = () => {
      if (desktop.matches) onClose();
    };
    closeOnDesktop();
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-label="Mobile navigation drawer"
      className="fixed inset-0 m-0 h-dvh w-full max-h-none max-w-none bg-transparent p-0 backdrop:bg-slate-900/40 backdrop:backdrop-blur-sm"
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside className="h-full w-72 max-w-full overflow-y-auto overscroll-contain bg-white border-r border-slate-200 p-5 flex flex-col justify-between shadow-2xl">
        <div>
          {/* Drawer Header */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-cyan-600 flex items-center justify-center text-white shadow-sm">
                <Activity className="w-5 h-5" />
              </div>
              <span className="font-bold text-lg text-slate-900">ANVESHAK</span>
            </div>
            <button
              ref={closeRef}
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              aria-label="Close navigation menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;

              return (
                <button
                  key={item.id}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => {
                    onSelectPage(item.id);
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl font-medium text-sm transition-colors ${
                    isActive
                      ? 'bg-cyan-50 text-cyan-700 border border-cyan-200 font-semibold shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className={`w-5 h-5 ${isActive ? 'text-cyan-600' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </div>

                  {item.hasBadge && unacknowledgedCount > 0 && (
                    <span className="px-2 py-0.5 text-xs font-mono font-bold rounded-full bg-red-600 text-white shadow-sm">
                      {unacknowledgedCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="text-center font-mono text-xs text-slate-400 pt-4 border-t border-slate-200">
          ANVESHAK Safety Monitoring System
        </div>
      </aside>
    </dialog>
  );
};
