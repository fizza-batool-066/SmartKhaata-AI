# SmartKhata-AI (SmartKhataAI)

**Smart Business. Smarter Management.**  
An AI-powered Kiryana and wholesale shop management platform built by **Team Eureka** for HackShpere Round 2.

SmartKhata-AI separates **AI understanding** (language parsing, voice transcription, handwritten list OCR, fuzzy/semantic matching, and risk detection) from **deterministic backend business logic** (live stock, bulk pricing, Khaata credit limits, order versioning, approvals, and invoices).

---

## Architecture Overview

```text
SmartKhaata-AI/
├── backend/                  # FastAPI + Pydantic + JSON file persistence
│   ├── main.py               # FastAPI app & CORS setup
│   ├── api/                  # REST routers: products, customers, orders, dashboard, ai
│   ├── services/             # Deterministic inventory, pricing, credit, order, invoice logic
│   ├── ai/                   # Gemini & Whisper extraction, OCR, matching, risk & trace logs
│   ├── models/               # Pydantic schemas
│   ├── data/                 # JSON storage (products, inventory, customers, orders, traces)
│   └── utils/                # Thread-safe JSON store & .env loader
└── frontend/                 # React + Vite + TypeScript + Tailwind CSS
    └── src/
        ├── pages/            # LandingPage, CustomerPortal, Dashboard, Orders, Inventory,
        │                     # AIAssistant, WhatsAppSimulator, Customers, ApprovalCenter,
        │                     # Reports, AITraceLogs
        ├── components/       # Modular UI primitives, layout, charts, drawers, WhatsApp panes
        ├── hooks/            # Shared React store synced with FastAPI
        ├── services/         # Typed REST + AI API client
        ├── data/             # Mock conversations & fallback demo records
        └── utils/            # Formatters & phone number format/verification helpers
```

---

## Core Features

### Customer Experience
- **Landing Page (`/`)**: SaaS hero with live dashboard preview, animated AI workflow strip, feature overview, and entry points to Customer Ordering and Owner Dashboard.
- **Customer Ordering Portal (`/customer-order`)**: ChatGPT-style ordering supporting English, Urdu, and Roman Urdu text, voice notes, and handwritten list images (`parchi`).
- **Local Unit Handling**: Automatically converts `dedh` (`1.5`), `paao` (`250 grams` / `0.25 kg`), and `darjan` (`dozen`).
- **Customer Memory & History Ranking**: Resolves `"same as last time"`, `"wahi doodh"`, and generic terms like `"chawal"` from customer order history, asking clarification only when price-affecting ambiguity exists.

### Shop Owner Experience
- **Business Dashboard (`/dashboard`)**: KPIs, Weekly/Monthly sales line chart, order status distribution, top-selling products, low-stock alerts, and quick actions.
- **WhatsApp Customer Simulator (`/whatsapp-simulator`)**: Frontend-only WhatsApp Web simulation with 3 panes, quick replies, simulated voice/image attachments, AI order extraction, and **Sender Phone Number Verification** (`Registered Customer`, `Unknown Customer`, `Invalid Number`, `Blocked Customer`) with simulated auto-reply and local registration.
- **Orders & Versioning (`/orders`)**: Full CRUD, search/filter/sort, before-packing natural-language & manual edits creating **Invoice v2+** with revision highlights, and post-packing owner approval protection.
- **Inventory & Bulk Pricing (`/inventory`)**: Live stock tracking, low-stock/out-of-stock alerts, bulk discount rules (e.g., Rice `320/kg` normal -> `300/kg` at `>= 10 kg`), and exact price-difference alternative suggestions (e.g., `Olpers Milk` unavailable -> `Tarang Milk Rs20 cheaper`).
- **Customers & Khaata Credit (`/customers`)**: Credit limit monitoring, payment recording, payment history, and order history.
- **Approval Center (`/approvals`)**: Decision queue for flagged orders (credit limit exceeded, unrealistic quantities like `500 kg sugar`, 2-minute duplicate orders, unit conflicts, and customer complaints) with Approve, Reject, Request Changes, and Owner Product Correction (which trains future matching).
- **Reports & Bilingual Invoices (`/reports`)**: Recharts analytics, CSV ledger exports (`Sales`, `Credit Ledger`, `Stock`), WhatsApp order confirmation formatter, and **English / Urdu (`اردو`)** print-ready invoices.
- **AI Trace Logs (`/trace-logs`)**: Full traceability of inputs, extracted JSON, confidence scores, risk flags, models used, and token usage.

---

## Setup & Run Instructions

### 1. Backend (FastAPI + AI Engine)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Configure `backend/.env` (see `backend/.env.example`):

```env
OPENAI_API_KEY=your-openai-api-key
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-3.5-flash-lite
WHISPER_MODE=api
```

Start the FastAPI server:

```powershell
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Swagger API documentation is available at: `http://127.0.0.1:8000/docs`

### 2. Frontend (React + Vite + TypeScript)

```powershell
cd frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```

Open the application in your browser at: `http://127.0.0.1:5173/`

---

## Production Build Check

```powershell
cd frontend
npm run build
```

---

## Key Limitations & Notes

- **JSON File Storage**: Uses local JSON files under `backend/data/` for hackathon simplicity; not intended for concurrent multi-worker production databases.
- **WhatsApp Simulator**: Frontend-only simulation using local state and mock conversations. No real WhatsApp Business API or external messaging service is connected.
- **Phone Number Verification**: Validates country-code / E.164 syntax (`+92 3XX XXXXXXX`) and checks local customer/blocked lists. Format validation does **not** verify actual SIM/OTP phone ownership.
- **Voice Transcription Fallback**: Uses OpenAI Whisper API (`whisper-1`) when funded, with automatic fallback to Gemini multimodal audio transcription if OpenAI returns a quota/billing error (`429`).
