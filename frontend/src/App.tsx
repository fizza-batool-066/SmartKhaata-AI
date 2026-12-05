import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { SmartKhataProvider } from "@/hooks/useSmartKhataStore";
import { AppLayout } from "@/components/layout/AppLayout";
import { LandingPage } from "@/pages/LandingPage";
import { CustomerPortal } from "@/pages/CustomerPortal";
import { Dashboard } from "@/pages/Dashboard";
import { Orders } from "@/pages/Orders";
import { Inventory } from "@/pages/Inventory";
import { AIAssistant } from "@/pages/AIAssistant";
import { WhatsAppSimulator } from "@/pages/WhatsAppSimulator";
import { Customers } from "@/pages/Customers";
import { ApprovalCenter } from "@/pages/ApprovalCenter";
import { Reports } from "@/pages/Reports";
import { AITraceLogs } from "@/pages/AITraceLogs";

function DashboardShell() {
  return (
    <AppLayout>
      <Outlet />
    </AppLayout>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <SmartKhataProvider>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/customer-order" element={<CustomerPortal />} />
          <Route element={<DashboardShell />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/orders" element={<Orders />} />
            <Route path="/inventory" element={<Inventory />} />
            <Route path="/ai-assistant" element={<AIAssistant />} />
            <Route path="/whatsapp-simulator" element={<WhatsAppSimulator />} />
            <Route path="/customers" element={<Customers />} />
            <Route path="/approvals" element={<ApprovalCenter />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/trace-logs" element={<AITraceLogs />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </SmartKhataProvider>
    </BrowserRouter>
  );
}

export default App;
