import { Link, NavLink } from "react-router-dom";
import {
  Activity,
  Bot,
  ChevronLeft,
  ChevronRight,
  FileBarChart2,
  LayoutDashboard,
  MessageCircle,
  Package,
  ShieldAlert,
  ShoppingCart,
  Store,
  Users,
  X,
} from "lucide-react";
import { useSmartKhataStore } from "@/hooks/useSmartKhataStore";
import { cn } from "@/lib/utils";

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/orders", label: "Orders", icon: ShoppingCart },
  { to: "/inventory", label: "Inventory", icon: Package },
  { to: "/ai-assistant", label: "AI Order Assistant", icon: Bot },
  { to: "/whatsapp-simulator", label: "WhatsApp Simulator", icon: MessageCircle },
  { to: "/customers", label: "Customers", icon: Users },
  { to: "/approvals", label: "Approval Center", icon: ShieldAlert, hasBadge: true },
  { to: "/reports", label: "Reports & Invoices", icon: FileBarChart2 },
  { to: "/trace-logs", label: "AI Trace Logs", icon: Activity },
];

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { approvals, backendConnected } = useSmartKhataStore();
  const pendingApprovalCount = approvals.filter((a) => a.status === "Pending").length;

  const renderLinks = (isMobile: boolean) => (
    <nav className="flex-1 space-y-1 px-3 py-4">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => {
              if (isMobile) onCloseMobile();
            }}
            className={({ isActive }) =>
              cn(
                "group flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-all",
                isActive
                  ? "bg-lime-50 text-[#3F6212]"
                  : "text-[#6B7280] hover:bg-slate-100 hover:text-[#111827]"
              )
            }
          >
            {({ isActive }) => (
              <>
                <div className="flex items-center gap-3 overflow-hidden">
                  <Icon
                    className={cn(
                      "h-4.5 w-4.5 shrink-0 transition-colors",
                      isActive ? "text-[#4D7C0F]" : "text-slate-400 group-hover:text-[#111827]"
                    )}
                  />
                  {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                </div>
                {item.hasBadge && pendingApprovalCount > 0 && (!collapsed || isMobile) && (
                  <span className="ml-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-100 px-1.5 text-xs font-semibold text-amber-800">
                    {pendingApprovalCount}
                  </span>
                )}
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "no-print hidden h-screen shrink-0 flex-col border-r border-slate-200 bg-white transition-all duration-200 lg:flex sticky top-0",
          collapsed ? "w-[74px]" : "w-64"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-4">
          <Link to="/" className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#4D7C0F] text-white shadow-sm">
              <Store className="h-5 w-5" />
            </div>
            {!collapsed && (
              <div className="leading-tight">
                <span className="block text-sm font-bold tracking-tight text-[#111827]">
                  SmartKhataAI
                </span>
                <span className="block text-[11px] font-medium text-[#6B7280]">
                  Wholesale & Kiryana
                </span>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#111827]"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        {renderLinks(false)}

        {!collapsed && (
          <div className="m-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
            <div className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${
                  backendConnected ? "bg-[#16A34A]" : "bg-[#F59E0B]"
                }`}
              />
              <p className="text-xs font-semibold text-[#111827]">
                {backendConnected ? "Live Backend Connected" : "Offline Demo Mode"}
              </p>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#6B7280]">
              {backendConnected
                ? "FastAPI + Gemini AI synced."
                : "Start FastAPI on port 8000 for live sync."}
            </p>
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div className="fixed inset-0 bg-slate-900/45" onClick={onCloseMobile} />
          <aside className="relative z-10 flex h-full w-64 flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-100 px-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#2563EB] text-white">
                  <Store className="h-5 w-5" />
                </div>
                <span className="text-sm font-bold text-[#111827]">SmartKhataAI</span>
              </div>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#111827]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderLinks(true)}
          </aside>
        </div>
      )}
    </>
  );
}
