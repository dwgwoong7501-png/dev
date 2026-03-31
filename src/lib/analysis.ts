import { parse, format } from "date-fns";
import { ko } from "date-fns/locale";

export interface RowData {
  date: string;
  time: string;
  method: string;
  assetName: string;
  usage: string;
  expense: number;
  income: number;
  status: string;
  category: string;
  categoryCode: string;
  reason: string;
  tag: string;
  includeAmount: string;
  assetNumber: string;
  assetAlias: string;
  institution: string;
  company: string;
  connectionInfo: string;
  balanceAfter: number;
  senderReceiver: string;
  txnType: string;
  summary: string;
  branch: string;
  originalCurrency: string;
  rawRow: string[];
  rowIndex: number;
}

export function parseRows(
  headers: string[],
  rows: string[][]
): RowData[] {
  const idx = (name: string) =>
    headers.findIndex(
      (h) => h === name || h.includes(name)
    );

  const iDate = idx("일자");
  const iTime = idx("시간");
  const iMethod = idx("방법");
  const iAsset = idx("자산명");
  const iUsage = idx("사용처");
  const iExpense = headers.findIndex((h) => h.includes("지출") || h.includes("출금"));
  const iIncome = idx("입금");
  const iStatus = idx("상태");
  const iCategory = idx("계정과목");
  const iCatCode = idx("과목코드");
  const iReason = idx("사유");
  const iTag = idx("태그");
  const iInclude = idx("금액포함");
  const iAssetNo = idx("자산번호");
  const iAssetAlias = idx("자산별명");
  const iInst = idx("기관");
  const iCompany = idx("회사");
  const iConn = idx("연결정보");
  const iBalance = idx("거래후 잔액");
  const iSender = idx("보낸분");
  const iTxn = idx("거래구분");
  const iSummary = idx("적요");
  const iBranch = idx("거래점");
  const iOriginal = idx("원통화");

  return rows.map((r, i) => ({
    date: r[iDate] ?? "",
    time: r[iTime] ?? "",
    method: r[iMethod] ?? "",
    assetName: r[iAsset] ?? "",
    usage: r[iUsage] ?? "",
    expense: parseInt((r[iExpense] ?? "0").replace(/,/g, "")) || 0,
    income: parseInt((r[iIncome] ?? "0").replace(/,/g, "")) || 0,
    status: r[iStatus] ?? "",
    category: r[iCategory] ?? "",
    categoryCode: r[iCatCode] ?? "",
    reason: r[iReason] ?? "",
    tag: r[iTag] ?? "",
    includeAmount: r[iInclude] ?? "",
    assetNumber: r[iAssetNo] ?? "",
    assetAlias: r[iAssetAlias] ?? "",
    institution: r[iInst] ?? "",
    company: r[iCompany] ?? "",
    connectionInfo: r[iConn] ?? "",
    balanceAfter: parseInt((r[iBalance] ?? "0").replace(/,/g, "")) || 0,
    senderReceiver: r[iSender] ?? "",
    txnType: r[iTxn] ?? "",
    summary: r[iSummary] ?? "",
    branch: r[iBranch] ?? "",
    originalCurrency: r[iOriginal] ?? "",
    rawRow: r,
    rowIndex: i,
  }));
}

function extractUsageBase(usage: string): string {
  return usage.split("→")[0].split("←")[0].trim();
}

function getHour(time: string): number {
  if (!time.includes(":")) return -1;
  return parseInt(time.split(":")[0]);
}

// ─── 1. 지출 패턴 분석 ───

export interface SpendingPattern {
  byCategoryRank: { category: string; total: number; count: number; avg: number }[];
  byUsageRank: { usage: string; total: number; count: number }[];
  byDayOfWeek: { day: string; total: number; count: number }[];
  byHour: { hour: number; total: number; count: number }[];
  fixedCosts: { category: string; total: number }[];
  variableCosts: { category: string; total: number }[];
  totalExpense: number;
  totalIncome: number;
}

const FIXED_CATEGORIES = new Set([
  "직원급여", "이자비용", "사대보험료(4대보험)", "사무실 및 공장 임대료",
  "통신비", "전력비", "신용카드대금",
]);

const DAY_NAMES = ["일", "월", "화", "수", "목", "금", "토"];

export function analyzeSpending(data: RowData[]): SpendingPattern {
  const catMap = new Map<string, { total: number; count: number }>();
  const usageMap = new Map<string, { total: number; count: number }>();
  const dayMap = new Map<string, { total: number; count: number }>();
  const hourMap = new Map<number, { total: number; count: number }>();

  let totalExpense = 0;
  let totalIncome = 0;

  for (const row of data) {
    totalExpense += row.expense;
    totalIncome += row.income;

    if (row.expense > 0) {
      const cat = row.category || "(미분류)";
      const prev = catMap.get(cat) || { total: 0, count: 0 };
      catMap.set(cat, { total: prev.total + row.expense, count: prev.count + 1 });

      const base = extractUsageBase(row.usage);
      if (base) {
        const uPrev = usageMap.get(base) || { total: 0, count: 0 };
        usageMap.set(base, { total: uPrev.total + row.expense, count: uPrev.count + 1 });
      }

      try {
        const d = parse(row.date, "yyyy.MM.dd", new Date());
        const dayName = DAY_NAMES[d.getDay()];
        const dPrev = dayMap.get(dayName) || { total: 0, count: 0 };
        dayMap.set(dayName, { total: dPrev.total + row.expense, count: dPrev.count + 1 });
      } catch {}

      const h = getHour(row.time);
      if (h >= 0) {
        const hPrev = hourMap.get(h) || { total: 0, count: 0 };
        hourMap.set(h, { total: hPrev.total + row.expense, count: hPrev.count + 1 });
      }
    }
  }

  const byCategoryRank = Array.from(catMap.entries())
    .map(([category, v]) => ({ category, ...v, avg: Math.round(v.total / v.count) }))
    .sort((a, b) => b.total - a.total);

  const byUsageRank = Array.from(usageMap.entries())
    .map(([usage, v]) => ({ usage, ...v }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 15);

  const byDayOfWeek = DAY_NAMES.map((day) => ({
    day,
    total: dayMap.get(day)?.total ?? 0,
    count: dayMap.get(day)?.count ?? 0,
  }));

  const byHour = Array.from(hourMap.entries())
    .map(([hour, v]) => ({ hour, ...v }))
    .sort((a, b) => a.hour - b.hour);

  const fixedCosts = byCategoryRank.filter((c) => FIXED_CATEGORIES.has(c.category));
  const variableCosts = byCategoryRank.filter((c) => !FIXED_CATEGORIES.has(c.category));

  return {
    byCategoryRank,
    byUsageRank,
    byDayOfWeek,
    byHour,
    fixedCosts,
    variableCosts,
    totalExpense,
    totalIncome,
  };
}

// ─── 2. 이상 거래 탐지 ───

export interface AnomalyResult {
  duplicates: { date: string; usage: string; amount: number; count: number; rows: RowData[] }[];
  splitPayments: { date: string; usage: string; count: number; total: number; amounts: number[]; rows: RowData[] }[];
  offHours: RowData[];
  highAmount: RowData[];
}

export function detectAnomalies(data: RowData[]): AnomalyResult {
  // Duplicate detection: same date + amount + usage base
  const dupMap = new Map<string, RowData[]>();
  for (const row of data) {
    if (row.expense > 0) {
      const key = `${row.date}|${row.expense}|${extractUsageBase(row.usage)}`;
      const arr = dupMap.get(key) || [];
      arr.push(row);
      dupMap.set(key, arr);
    }
  }
  const duplicates = Array.from(dupMap.entries())
    .filter(([, rows]) => rows.length > 1)
    .map(([key, rows]) => {
      const [date, amtStr, usage] = key.split("|");
      return { date, usage, amount: parseInt(amtStr), count: rows.length, rows };
    })
    .sort((a, b) => b.amount * b.count - a.amount * a.count);

  // Split payment: same date + same usage, 3+ transactions
  const splitMap = new Map<string, RowData[]>();
  for (const row of data) {
    if (row.expense > 0) {
      const key = `${row.date}|${extractUsageBase(row.usage)}`;
      const arr = splitMap.get(key) || [];
      arr.push(row);
      splitMap.set(key, arr);
    }
  }
  const splitPayments = Array.from(splitMap.entries())
    .filter(([, rows]) => rows.length >= 3)
    .map(([key, rows]) => {
      const [date, usage] = key.split("|");
      const amounts = rows.map((r) => r.expense);
      return { date, usage, count: rows.length, total: amounts.reduce((a, b) => a + b, 0), amounts, rows };
    })
    .sort((a, b) => b.total - a.total);

  // Off-hours: 00~06
  const offHours = data.filter((r) => {
    const h = getHour(r.time);
    return h >= 0 && h < 7 && r.expense > 0;
  });

  // High amount outliers (above mean + 2*stddev for expenses)
  const expenses = data.filter((r) => r.expense > 0).map((r) => r.expense);
  const mean = expenses.reduce((a, b) => a + b, 0) / expenses.length;
  const stddev = Math.sqrt(expenses.reduce((a, b) => a + (b - mean) ** 2, 0) / expenses.length);
  const threshold = mean + 2 * stddev;
  const highAmount = data
    .filter((r) => r.expense > threshold)
    .sort((a, b) => b.expense - a.expense);

  return { duplicates, splitPayments, offHours, highAmount };
}

// ─── 3. 계정과목 자동 분류 ───

export interface ClassificationSuggestion {
  row: RowData;
  suggestedCategory: string;
  confidence: "high" | "medium" | "low";
  reason: string;
}

export interface MisclassificationWarning {
  row: RowData;
  currentCategory: string;
  suggestedCategory: string;
  reason: string;
}

export interface ClassificationResult {
  unclassified: ClassificationSuggestion[];
  misclassified: MisclassificationWarning[];
  rules: { keyword: string; category: string; matchCount: number }[];
}

const KEYWORD_RULES: [RegExp, string][] = [
  [/맥도날드|김밥|한솥|버거킹|스타벅스|GS25|편의점|피자|치킨|통닭|도시락|보쌈|국밥|반점|요커|빽보이|바나프레소|이디야|할머니|고등어|홍콩반점|홍호아|카페|커피|더바/i, "식대"],
  [/티머니|카카오T|택시|대리/i, "교통비"],
  [/AWS|구글클라우드|다날|페이플|웰컴페이먼츠|Notion|Slack|피그마|GitHub|azure/i, "소프트웨어구독료"],
  [/이니시스|tosspay|KG이니|나이스페이/i, "기타지급수수료"],
  [/약사회|등기|법원/i, "법인등기"],
  [/사무|책장|문구|복사/i, "비품"],
  [/이스타항공|대한항공|아시아나|항공/i, "여비교통비"],
  [/임대|월세|관리비/i, "사무실 및 공장 임대료"],
  [/보험|연금/i, "사대보험료(4대보험)"],
  [/전기|한전|전력/i, "전력비"],
  [/KT|SKT|LG유플|통신/i, "통신비"],
  [/도서|알라딘|교보|yes24/i, "도서인쇄비"],
];

export function classifyAccounts(data: RowData[]): ClassificationResult {
  // Learn from existing classifications
  const learnedMap = new Map<string, Map<string, number>>();
  for (const row of data) {
    if (row.category && row.expense > 0) {
      const base = extractUsageBase(row.usage);
      if (!learnedMap.has(base)) learnedMap.set(base, new Map());
      const catMap = learnedMap.get(base)!;
      catMap.set(row.category, (catMap.get(row.category) || 0) + 1);
    }
  }

  // Build rules stats
  const ruleStats = KEYWORD_RULES.map(([regex, cat]) => {
    const count = data.filter((r) => regex.test(extractUsageBase(r.usage))).length;
    return { keyword: regex.source.replace(/\\/g, "").replace(/\|/g, ", ").replace(/\/i/, ""), category: cat, matchCount: count };
  }).filter((r) => r.matchCount > 0);

  // Suggestions for unclassified
  const unclassified: ClassificationSuggestion[] = [];
  for (const row of data) {
    if (!row.category && row.expense > 0) {
      const base = extractUsageBase(row.usage);

      // Check learned patterns
      if (learnedMap.has(base)) {
        const catMap = learnedMap.get(base)!;
        const best = Array.from(catMap.entries()).sort((a, b) => b[1] - a[1])[0];
        unclassified.push({
          row,
          suggestedCategory: best[0],
          confidence: best[1] >= 3 ? "high" : "medium",
          reason: `같은 사용처 "${base}" 기존 ${best[1]}건이 "${best[0]}"로 분류됨`,
        });
        continue;
      }

      // Check keyword rules
      let matched = false;
      for (const [regex, cat] of KEYWORD_RULES) {
        if (regex.test(base)) {
          unclassified.push({
            row,
            suggestedCategory: cat,
            confidence: "medium",
            reason: `키워드 매칭: "${base}" → ${cat}`,
          });
          matched = true;
          break;
        }
      }

      if (!matched) {
        unclassified.push({
          row,
          suggestedCategory: "",
          confidence: "low",
          reason: "자동 분류 불가 - 수동 확인 필요",
        });
      }
    }
  }

  // Misclassification detection
  const misclassified: MisclassificationWarning[] = [];
  for (const row of data) {
    if (row.category && row.expense > 0) {
      const base = extractUsageBase(row.usage);
      for (const [regex, cat] of KEYWORD_RULES) {
        if (regex.test(base) && row.category !== cat) {
          // Check if the keyword strongly suggests a different category
          if (
            (regex.test("티머니") || regex.test("카카오T택시")) &&
            row.category === "해외접대비"
          ) {
            misclassified.push({
              row,
              currentCategory: row.category,
              suggestedCategory: cat,
              reason: `"${base}"은(는) "${cat}"이 적합 (현재: ${row.category})`,
            });
          }
          break;
        }
      }
    }
  }

  // Also specifically check for known misclassifications
  for (const row of data) {
    if (row.expense > 0 && row.category) {
      const base = extractUsageBase(row.usage);
      if (/티머니|택시|카카오T대리/.test(base) && row.category !== "교통비") {
        if (!misclassified.find((m) => m.row.rowIndex === row.rowIndex)) {
          misclassified.push({
            row,
            currentCategory: row.category,
            suggestedCategory: "교통비",
            reason: `"${base}"은(는) 교통비가 적합 (현재: ${row.category})`,
          });
        }
      }
    }
  }

  return { unclassified, misclassified, rules: ruleStats };
}

// ─── 4. 예산 대비 실적 ───

export interface BudgetItem {
  category: string;
  actual: number;
  count: number;
  type: "fixed" | "variable";
  ratio: number; // percentage of total
}

export interface BudgetResult {
  items: BudgetItem[];
  fixedTotal: number;
  variableTotal: number;
  totalExpense: number;
}

export function analyzeBudget(data: RowData[]): BudgetResult {
  const catMap = new Map<string, { total: number; count: number }>();
  let totalExpense = 0;

  for (const row of data) {
    if (row.expense > 0) {
      totalExpense += row.expense;
      const cat = row.category || "(미분류)";
      const prev = catMap.get(cat) || { total: 0, count: 0 };
      catMap.set(cat, { total: prev.total + row.expense, count: prev.count + 1 });
    }
  }

  const items: BudgetItem[] = Array.from(catMap.entries())
    .map(([category, v]) => ({
      category,
      actual: v.total,
      count: v.count,
      type: FIXED_CATEGORIES.has(category) ? "fixed" as const : "variable" as const,
      ratio: totalExpense > 0 ? (v.total / totalExpense) * 100 : 0,
    }))
    .sort((a, b) => b.actual - a.actual);

  const fixedTotal = items
    .filter((i) => i.type === "fixed")
    .reduce((a, b) => a + b.actual, 0);
  const variableTotal = items
    .filter((i) => i.type === "variable")
    .reduce((a, b) => a + b.actual, 0);

  return { items, fixedTotal, variableTotal, totalExpense };
}

// ─── 5. 환불 매칭 ───

export interface RefundMatch {
  expenseRow: RowData | null;
  incomeRow: RowData;
  matchType: "exact" | "auth" | "partial" | "unmatched";
  description: string;
}

export function matchRefunds(data: RowData[]): RefundMatch[] {
  const incomeRows = data.filter((r) => r.income > 0);
  const expenseRows = data.filter((r) => r.expense > 0);
  const matches: RefundMatch[] = [];
  const usedExpenses = new Set<number>();

  for (const inc of incomeRows) {
    const incBase = extractUsageBase(inc.usage);

    // Auth transaction (100원 이하)
    if (inc.income <= 100) {
      const matchExp = expenseRows.find(
        (e) =>
          !usedExpenses.has(e.rowIndex) &&
          e.expense === inc.income &&
          e.date === inc.date &&
          extractUsageBase(e.usage) === incBase
      );
      matches.push({
        expenseRow: matchExp || null,
        incomeRow: inc,
        matchType: "auth",
        description: `인증거래 환불 (${incBase}, ${inc.income}원)`,
      });
      if (matchExp) usedExpenses.add(matchExp.rowIndex);
      continue;
    }

    // Exact match: same usage base + same amount within 14 days
    const exactMatch = expenseRows.find((e) => {
      if (usedExpenses.has(e.rowIndex)) return false;
      if (e.expense !== inc.income) return false;
      if (extractUsageBase(e.usage) !== incBase) return false;
      try {
        const dInc = parse(inc.date, "yyyy.MM.dd", new Date());
        const dExp = parse(e.date, "yyyy.MM.dd", new Date());
        const diff = Math.abs(dInc.getTime() - dExp.getTime()) / (1000 * 60 * 60 * 24);
        return diff <= 14;
      } catch {
        return false;
      }
    });

    if (exactMatch) {
      usedExpenses.add(exactMatch.rowIndex);
      matches.push({
        expenseRow: exactMatch,
        incomeRow: inc,
        matchType: "exact",
        description: `정확 매칭: ${incBase} ${inc.income.toLocaleString()}원`,
      });
      continue;
    }

    // Revenue entries (매출, 보조금, etc.)
    const revenueCats = ["제품매출", "상품매출", "서비스매출", "이자수익", "국고보조금"];
    if (revenueCats.includes(inc.category)) {
      matches.push({
        expenseRow: null,
        incomeRow: inc,
        matchType: "partial",
        description: `매출/수익: ${inc.category} (${incBase})`,
      });
      continue;
    }

    matches.push({
      expenseRow: null,
      incomeRow: inc,
      matchType: "unmatched",
      description: `매칭 실패 - 수동 확인 필요 (${incBase}, ${inc.income.toLocaleString()}원)`,
    });
  }

  return matches;
}

// ─── 6. 카드별 분석 ───

export interface CardUsage {
  cardId: string;
  count: number;
  total: number;
  avg: number;
  categories: { category: string; total: number; count: number }[];
  topUsages: { usage: string; count: number; total: number }[];
}

export function analyzeCards(data: RowData[]): CardUsage[] {
  const cardMap = new Map<
    string,
    {
      count: number;
      total: number;
      cats: Map<string, { total: number; count: number }>;
      usages: Map<string, { total: number; count: number }>;
    }
  >();

  for (const row of data) {
    if (row.expense > 0 && row.connectionInfo) {
      const match = row.connectionInfo.match(/신한카드\s*(\d{4})/);
      if (match) {
        const cardId = `신한카드 ${match[1]}`;
        if (!cardMap.has(cardId)) {
          cardMap.set(cardId, { count: 0, total: 0, cats: new Map(), usages: new Map() });
        }
        const card = cardMap.get(cardId)!;
        card.count++;
        card.total += row.expense;

        const cat = row.category || "(미분류)";
        const cPrev = card.cats.get(cat) || { total: 0, count: 0 };
        card.cats.set(cat, { total: cPrev.total + row.expense, count: cPrev.count + 1 });

        const base = extractUsageBase(row.usage);
        const uPrev = card.usages.get(base) || { total: 0, count: 0 };
        card.usages.set(base, { total: uPrev.total + row.expense, count: uPrev.count + 1 });
      }
    }
  }

  return Array.from(cardMap.entries())
    .map(([cardId, v]) => ({
      cardId,
      count: v.count,
      total: v.total,
      avg: Math.round(v.total / v.count),
      categories: Array.from(v.cats.entries())
        .map(([category, cv]) => ({ category, ...cv }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 5),
      topUsages: Array.from(v.usages.entries())
        .map(([usage, uv]) => ({ usage, ...uv }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5),
    }))
    .sort((a, b) => b.total - a.total);
}
