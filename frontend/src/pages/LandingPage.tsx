import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Bot,
  CheckCircle2,
  FileBarChart2,
  Menu,
  MessageSquare,
  Package,
  ShieldAlert,
  ShoppingCart,
  Sparkles,
  Store,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { HeroDashboardPreview } from "@/components/landing/HeroDashboardPreview";

const FEATURES = [
  {
    title: "AI Order Assistant",
    description: "Process customer orders through text, voice and images.",
    icon: Bot,
  },
  {
    title: "Smart Inventory",
    description: "Monitor products, prices and stock levels.",
    icon: Package,
  },
  {
    title: "Order Management",
    description: "Create, manage and track customer orders.",
    icon: ShoppingCart,
  },
  {
    title: "Customer Management",
    description: "Manage customer profiles, order history and credit.",
    icon: Users,
  },
  {
    title: "Approval Center",
    description: "Review flagged orders before confirmation.",
    icon: ShieldAlert,
  },
  {
    title: "Reports & Invoices",
    description: "View business analytics and generate invoices.",
    icon: FileBarChart2,
  },
  {
    title: "AI Trace Logs",
    description: "View AI processing history and validation results.",
    icon: Activity,
  },
];

const WORKFLOW_STEPS = [
  { label: "Customer Message", sub: "Text, Voice or Parchi", icon: MessageSquare },
  { label: "Gemini & Whisper", sub: "Urdu / Roman Urdu AI", icon: Sparkles },
  { label: "History Match", sub: "Fuzzy + Semantic Rank", icon: Package },
  { label: "Risk & Stock Check", sub: "Credit & Alternatives", icon: ShieldAlert },
  { label: "Order & Invoice", sub: "EN / اردو + WhatsApp", icon: CheckCircle2 },
];

const ABOUT_POINTS = [
  "Centralized Kiryana & wholesale inventory, pricing, and Khaata credit ledgers",
  "Deterministic validation before any flagged or over-limit order is confirmed",
  "AI-assisted order extraction from English, Urdu, Roman Urdu, voice, and lists",
];

export function LandingPage() {
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [activeWorkflowIdx, setActiveWorkflowIdx] = React.useState(0);

  React.useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveWorkflowIdx((prev) => (prev + 1) % WORKFLOW_STEPS.length);
    }, 1800);
    return () => window.clearInterval(timer);
  }, []);

  const scrollToSection = (sectionId: string) => {
    setMobileMenuOpen(false);
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleGetStarted = () => {
    setMobileMenuOpen(false);
    navigate("/dashboard");
  };

  return (
    <div className="min-h-screen bg-white text-[#111827]">
      {/* Sticky Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("home");
            }}
            className="flex items-center gap-2.5"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#4D7C0F] text-white shadow-sm">
              <Store className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <span className="block text-base font-bold tracking-tight text-[#111827]">
                SmartKhataAI
              </span>
              <span className="hidden text-[11px] font-medium text-[#6B7280] sm:block">
                Smart Business. Smarter Management.
              </span>
            </div>
          </a>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-8 md:flex">
            <button
              type="button"
              onClick={() => scrollToSection("home")}
              className="text-sm font-medium text-[#6B7280] transition-colors hover:text-[#111827]"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("features")}
              className="text-sm font-medium text-[#6B7280] transition-colors hover:text-[#111827]"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("about")}
              className="text-sm font-medium text-[#6B7280] transition-colors hover:text-[#111827]"
            >
              About
            </button>
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            <Button variant="outline" onClick={() => navigate("/customer-order")}>
              Customer Order
            </Button>
            <Button onClick={handleGetStarted}>
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="rounded-lg p-2 text-[#6B7280] hover:bg-slate-100 hover:text-[#111827] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-100 bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col space-y-2">
              <button
                type="button"
                onClick={() => scrollToSection("home")}
                className="rounded-lg px-3 py-2 text-left text-sm font-medium text-[#111827] hover:bg-slate-50"
              >
                Home
              </button>
              <button
                type="button"
                onClick={() => scrollToSection("features")}
                className="rounded-lg px-3 py-2 text-left text-sm font-medium text-[#111827] hover:bg-slate-50"
              >
                Features
              </button>
              <button
                type="button"
                onClick={() => scrollToSection("about")}
                className="rounded-lg px-3 py-2 text-left text-sm font-medium text-[#111827] hover:bg-slate-50"
              >
                About
              </button>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate("/customer-order");
                }}
              >
                Customer Ordering Portal
              </Button>
              <Button className="w-full" onClick={handleGetStarted}>
                Get Started (Owner Dashboard)
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section
        id="home"
        className="border-b border-slate-100 bg-[#F8FAF7] py-16 sm:py-20 lg:py-24"
      >
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-6 lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-lime-200 bg-lime-50 px-3.5 py-1 text-xs font-semibold text-[#3F6212]">
              Smart Business. Smarter Management.
            </span>

            <h1 className="text-4xl font-bold tracking-tight text-[#111827] sm:text-5xl lg:leading-[1.12]">
              Manage Your Shop. The Smarter Way.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[#6B7280] sm:text-lg">
              An intelligent business management platform designed to simplify orders,
              inventory, customer relationships and daily shop operations.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button size="lg" onClick={handleGetStarted}>
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                onClick={() => scrollToSection("features")}
              >
                Explore Features
              </Button>
              <Button
                size="lg"
                variant="secondary"
                onClick={() => navigate("/customer-order")}
              >
                Customer Chat Order
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-2 text-xs font-medium text-[#6B7280]">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#4D7C0F]" />
                Kiryana & Wholesale Ready
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#4D7C0F]" />
                Khaata & Credit Tracking
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#4D7C0F]" />
                Urdu / Roman-Urdu AI
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <HeroDashboardPreview />
          </div>
        </div>

        {/* Animated AI Workflow Strip */}
        <div className="mx-auto mt-14 max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#4D7C0F]">
                Live Agentic AI Workflow
              </span>
              <span className="text-xs text-[#6B7280]">
                AI understands • Backend controls stock, pricing & credit
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {WORKFLOW_STEPS.map((step, idx) => {
                const Icon = step.icon;
                const active = idx === activeWorkflowIdx;
                return (
                  <div
                    key={step.label}
                    className={`flex items-center gap-3 rounded-xl border p-3 transition-all duration-300 ${
                      active
                        ? "scale-[1.02] border-[#4D7C0F] bg-lime-50/70 shadow-sm"
                        : "border-slate-100 bg-[#F8FAF7]"
                    }`}
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
                        active ? "bg-[#4D7C0F] text-white" : "bg-white text-[#6B7280]"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#111827]">
                        {step.label}
                      </p>
                      <p className="truncate text-[11px] text-[#6B7280]">{step.sub}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#4D7C0F]">
              Platform Capabilities
            </span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#111827] sm:text-4xl">
              Everything You Need to Run Your Shop
            </h2>
            <p className="mt-3 text-base text-[#6B7280]">
              Manage orders, inventory, customers and shop operations with the power of AI.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="group rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_2px_10px_rgba(15,23,42,0.03)] transition-all duration-200 hover:-translate-y-1 hover:border-lime-300 hover:shadow-[0_12px_28px_rgba(77,124,15,0.08)]"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-lime-50 text-[#4D7C0F] transition-colors group-hover:bg-[#4D7C0F] group-hover:text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-[#111827]">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#6B7280]">
                    {feature.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="border-y border-slate-100 bg-[#F8FAF7] py-16 sm:py-20">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-4 lg:col-span-7">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#4D7C0F]">
              About SmartKhataAI
            </span>
            <h2 className="text-3xl font-bold tracking-tight text-[#111827] sm:text-4xl">
              Built to Make Shop Management Easier
            </h2>
            <p className="max-w-2xl text-base leading-relaxed text-[#6B7280]">
              SmartKhataAI brings essential shop management operations into one centralized
              platform, combining business management tools with AI-assisted order processing.
            </p>
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm lg:col-span-5">
            {ABOUT_POINTS.map((point) => (
              <div key={point} className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#4D7C0F]" />
                <p className="text-sm leading-relaxed text-[#111827]">{point}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Call to Action Section */}
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-lime-200 bg-lime-50/70 px-6 py-12 text-center shadow-sm sm:px-12">
            <h2 className="text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
              Ready to Manage Your Business Smarter?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-base text-[#6B7280]">
              Explore a smarter way to manage your daily shop operations.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Button size="lg" onClick={handleGetStarted}>
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button size="lg" variant="outline" onClick={() => navigate("/customer-order")}>
                Try Customer Ordering
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-[#F8FAF7] py-10">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 px-4 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div className="max-w-sm space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4D7C0F] text-white">
                <Store className="h-4 w-4" />
              </div>
              <span className="text-base font-bold text-[#111827]">SmartKhataAI</span>
            </div>
            <p className="text-xs leading-relaxed text-[#6B7280]">
              Manage orders, inventory, customers and shop operations with the power of AI.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-sm text-[#6B7280]">
            <button
              type="button"
              onClick={() => scrollToSection("home")}
              className="hover:text-[#111827]"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("features")}
              className="hover:text-[#111827]"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("about")}
              className="hover:text-[#111827]"
            >
              About
            </button>
            <Link to="/customer-order" className="hover:text-[#111827]">
              Customer Portal
            </Link>
            <Link to="/dashboard" className="font-medium text-[#4D7C0F] hover:underline">
              Dashboard
            </Link>
          </div>
        </div>

        <div className="mx-auto mt-8 max-w-7xl border-t border-slate-200 px-4 pt-6 text-center text-xs text-[#6B7280] sm:px-6 lg:px-8">
          © 2026 Team Eureka — SmartKhataAI. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
