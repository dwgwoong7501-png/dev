# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `npm run dev` — Start dev server (Turbopack) at localhost:3000
- `npm run build` — Production build (also runs TypeScript type checking)
- `npm run lint` — ESLint
- `npx shadcn@latest add <component>` — Add shadcn/ui components

## Architecture

CSV Dashboard — a client-side Next.js 16 app for uploading CSV bank transaction files, displaying them in an editable table, and running financial analysis.

### Key layers

- **`src/app/page.tsx`** — Single-page app entry. Two view modes toggled in header:
  - **Table view**: file upload (drag-and-drop), editable data table with search, column toggle, pagination, optional bar/pie charts
  - **Analysis view**: renders `<AnalysisPanel>` with 6 tabbed analysis sections
- **`src/lib/csv-parser.ts`** — Custom CSV parser handling UTF-8 BOM, quoted fields with escaped quotes, empty trailing fields
- **`src/lib/analysis.ts`** — Pure analysis functions (no UI). Parses raw CSV rows into typed `RowData[]`, then exposes:
  - `analyzeSpending()` — category/usage/day/hour breakdowns, fixed vs variable cost split
  - `detectAnomalies()` — duplicate payments, split payments, off-hours transactions, high-amount outliers (mean + 2σ)
  - `classifyAccounts()` — auto-suggest categories for unclassified rows using learned patterns + keyword rules; detect misclassifications
  - `analyzeBudget()` — fixed/variable cost breakdown with ratios
  - `matchRefunds()` — match income rows to expense rows (exact, auth, revenue, unmatched)
  - `analyzeCards()` — per-card usage stats extracted from `connectionInfo` field
- **`src/components/analysis-panel.tsx`** — Renders all 6 analysis tabs using data from `analysis.ts`

### UI stack

- **shadcn/ui v4** (Base UI, NOT Radix) — components in `src/components/ui/`. Note: no `asChild` prop; `PopoverTrigger` renders its own button element.
- **Tailwind CSS v4** with CSS variables for theming
- **recharts** for charts, **lucide-react** for icons, **date-fns** for date parsing

### CSV format

Designed for Korean bank transaction exports (신한은행). 24 columns including: 일자, 시간, 사용처, 지출(출금), 입금, 계정과목, 과목코드, 거래구분, 연결정보, etc. Sample data in `docs/`.

## Windows/Turbopack note

On Windows, Turbopack can hit file lock errors (OS error 1224). Fix: kill all node processes, delete `.next/`, restart dev server.

## Git workflow

파일을 수정할 때마다 깃에 버전을 저장하고 깃허브에 업로드해주세요.
