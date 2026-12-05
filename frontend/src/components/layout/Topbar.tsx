import * as React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Bell, CheckCheck, ChevronRight, Menu, Search, UserCircle2, X } from "lucide-react";
import { useSmartKhataStore } from "@/hooks/useSmartKhataStore";
import { cn } from "@/lib/utils";

interface TopbarProps {
  onOpenMobileMenu: () => void;
}

const ROUTE_LABELS: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/orders": "Orders Management",
  "/inventory": "Inventory Management",
  "/ai-assistant": "AI Order Assistant",
  "/whatsapp-simulator": "WhatsApp Simulator",
  "/customers": "Customer Management",
  "/approvals": "Approval Center",
  "/reports": "Reports & Invoices",
  "/trace-logs": "AI Trace Logs",
};

export function Topbar({ onOpenMobileMenu }: TopbarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    globalSearch,
    setGlobalSearch,
  } = useSmartKhataStore();

  const [notifOpen, setNotifOpen] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const pageTitle = ROUTE_LABELS[location.pathname] ?? "Overview";

  React.useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  return (
    <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open menu"
          className="rounded-lg p-2 text-[#6B7280] hover:bg-slate-100 hover:text-[#111827] lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-sm sm:flex">
          <Link to="/" className="font-medium text-[#6B7280] hover:text-[#111827]">
            SmartKhataAI
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
          <span className="font-semibold text-[#111827]">{pageTitle}</span>
        </nav>
      </div>

      {/* Global Search + Notifications + User Profile */}
      <div className="flex flex-1 items-center justify-end gap-3">
        <div className="relative w-full max-w-xs sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            placeholder="Search orders, products, customers..."
            className="h-9 w-full rounded-lg border border-slate-200 bg-[#F8FAFC] pl-9 pr-8 text-sm text-[#111827] placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
          {globalSearch && (
            <button
              type="button"
              onClick={() => setGlobalSearch("")}
              aria-label="Clear global search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Notifications Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Toggle notifications"
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#6B7280] transition-colors hover:bg-slate-50 hover:text-[#111827]"
          >
            <Bell className="h-4.5 w-4.5" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl sm:w-96">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <span className="text-sm font-semibold text-[#111827]">Notifications</span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                {notifications.map((notif) => (
                  <button
                    key={notif.id}
                    type="button"
                    onClick={() => {
                      markNotificationRead(notif.id);
                      setNotifOpen(false);
                      navigate(notif.link);
                    }}
                    className={cn(
                      "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50",
                      !notif.read && "bg-blue-50/40"
                    )}
                  >
                    <span
                      className={cn(
                        "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                        notif.type === "danger"
                          ? "bg-[#DC2626]"
                          : notif.type === "warning"
                            ? "bg-[#F59E0B]"
                            : notif.type === "success"
                              ? "bg-[#16A34A]"
                              : "bg-[#2563EB]"
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-semibold text-[#111827]">{notif.title}</p>
                        <span className="shrink-0 text-[11px] text-[#6B7280]">{notif.time}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#6B7280]">{notif.description}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Customer Role Switcher */}
        <Link
          to="/customer-order"
          className="hidden rounded-lg border border-lime-200 bg-lime-50 px-3 py-1.5 text-xs font-semibold text-[#3F6212] transition-colors hover:bg-lime-100 sm:inline-flex"
        >
          Customer Portal
        </Link>

        {/* User Profile */}
        <div className="hidden items-center gap-2.5 border-l border-slate-200 pl-3 md:flex">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-lime-50 text-[#4D7C0F]">
            <UserCircle2 className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <p className="text-xs font-semibold text-[#111827]">Usman Traders</p>
            <p className="text-[11px] text-[#6B7280]">Shop Owner</p>
          </div>
        </div>
      </div>
    </header>
  );
}
