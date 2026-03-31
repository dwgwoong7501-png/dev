"use client";

import { useMemo } from "react";
import type { ParsedCSV } from "@/lib/csv-parser";
import {
  parseRows,
  analyzeSpending,
  detectAnomalies,
  classifyAccounts,
  analyzeBudget,
  matchRefunds,
  analyzeCards,
} from "@/lib/analysis";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  TrendingDown,
  AlertTriangle,
  Tag,
  PiggyBank,
  RotateCcw,
  CreditCard,
  ArrowUpRight,
  ArrowDownRight,
  CircleAlert,
  CheckCircle2,
  HelpCircle,
  Clock,
  Zap,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
  Treemap,
} from "recharts";

const COLORS = [
  "#3b82f6", "#ef4444", "#22c55e", "#f59e0b", "#8b5cf6",
  "#ec4899", "#06b6d4", "#f97316", "#14b8a6", "#6366f1",
  "#84cc16", "#e11d48",
];

const fmt = (n: number) => n.toLocaleString();
const fmtWon = (n: number) => `${n.toLocaleString()}원`;

interface Props {
  data: ParsedCSV;
}

export default function AnalysisPanel({ data }: Props) {
  const rows = useMemo(() => parseRows(data.headers, data.rows), [data]);
  const spending = useMemo(() => analyzeSpending(rows), [rows]);
  const anomalies = useMemo(() => detectAnomalies(rows), [rows]);
  const classification = useMemo(() => classifyAccounts(rows), [rows]);
  const budget = useMemo(() => analyzeBudget(rows), [rows]);
  const refunds = useMemo(() => matchRefunds(rows), [rows]);
  const cards = useMemo(() => analyzeCards(rows), [rows]);

  const anomalyCount =
    anomalies.duplicates.length +
    anomalies.splitPayments.length +
    anomalies.offHours.length +
    anomalies.highAmount.length;

  return (
    <div className="p-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 mb-6">
        <SummaryCard
          title="총 지출"
          value={fmtWon(spending.totalExpense)}
          icon={<ArrowDownRight className="w-4 h-4 text-red-500" />}
          sub={`${rows.filter((r) => r.expense > 0).length}건`}
        />
        <SummaryCard
          title="총 입금"
          value={fmtWon(spending.totalIncome)}
          icon={<ArrowUpRight className="w-4 h-4 text-blue-500" />}
          sub={`${rows.filter((r) => r.income > 0).length}건`}
        />
        <SummaryCard
          title="이상 거래"
          value={`${anomalyCount}건`}
          icon={<AlertTriangle className="w-4 h-4 text-amber-500" />}
          sub="확인 필요"
          alert={anomalyCount > 0}
        />
        <SummaryCard
          title="미분류"
          value={`${classification.unclassified.length}건`}
          icon={<Tag className="w-4 h-4 text-purple-500" />}
          sub={fmtWon(classification.unclassified.reduce((a, c) => a + c.row.expense, 0))}
        />
        <SummaryCard
          title="환불 매칭"
          value={`${refunds.filter((r) => r.matchType === "exact" || r.matchType === "auth").length}/${refunds.length}건`}
          icon={<RotateCcw className="w-4 h-4 text-green-500" />}
          sub="자동 매칭"
        />
        <SummaryCard
          title="법인카드"
          value={`${cards.length}장`}
          icon={<CreditCard className="w-4 h-4 text-cyan-500" />}
          sub={fmtWon(cards.reduce((a, c) => a + c.total, 0))}
        />
      </div>

      {/* Tabs */}
      <Tabs defaultValue="spending">
        <TabsList variant="line" className="mb-4 flex-wrap">
          <TabsTrigger value="spending" className="gap-1.5">
            <TrendingDown className="w-3.5 h-3.5" />
            지출 패턴
          </TabsTrigger>
          <TabsTrigger value="anomaly" className="gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            이상 거래
            {anomalyCount > 0 && (
              <Badge variant="destructive" className="ml-1 px-1.5 text-[10px] h-4">
                {anomalyCount}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="classify" className="gap-1.5">
            <Tag className="w-3.5 h-3.5" />
            자동 분류
          </TabsTrigger>
          <TabsTrigger value="budget" className="gap-1.5">
            <PiggyBank className="w-3.5 h-3.5" />
            예산 실적
          </TabsTrigger>
          <TabsTrigger value="refund" className="gap-1.5">
            <RotateCcw className="w-3.5 h-3.5" />
            환불 매칭
          </TabsTrigger>
          <TabsTrigger value="cards" className="gap-1.5">
            <CreditCard className="w-3.5 h-3.5" />
            카드 분석
          </TabsTrigger>
        </TabsList>

        {/* 1. 지출 패턴 */}
        <TabsContent value="spending">
          <SpendingTab spending={spending} />
        </TabsContent>

        {/* 2. 이상 거래 */}
        <TabsContent value="anomaly">
          <AnomalyTab anomalies={anomalies} />
        </TabsContent>

        {/* 3. 자동 분류 */}
        <TabsContent value="classify">
          <ClassifyTab classification={classification} />
        </TabsContent>

        {/* 4. 예산 실적 */}
        <TabsContent value="budget">
          <BudgetTab budget={budget} />
        </TabsContent>

        {/* 5. 환불 매칭 */}
        <TabsContent value="refund">
          <RefundTab refunds={refunds} />
        </TabsContent>

        {/* 6. 카드 분석 */}
        <TabsContent value="cards">
          <CardsTab cards={cards} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ─── Summary Card ───

function SummaryCard({
  title,
  value,
  icon,
  sub,
  alert,
}: {
  title: string;
  value: string;
  icon: React.ReactNode;
  sub: string;
  alert?: boolean;
}) {
  return (
    <Card size="sm" className={alert ? "ring-amber-300 dark:ring-amber-700" : ""}>
      <CardContent className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">{title}</span>
          {icon}
        </div>
        <span className="text-lg font-bold tracking-tight">{value}</span>
        <span className="text-xs text-muted-foreground">{sub}</span>
      </CardContent>
    </Card>
  );
}

// ─── 1. Spending Tab ───

function SpendingTab({
  spending,
}: {
  spending: ReturnType<typeof analyzeSpending>;
}) {
  const dayData = spending.byDayOfWeek.map((d) => ({
    ...d,
    avg: d.count > 0 ? Math.round(d.total / d.count) : 0,
  }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* 계정과목별 지출 */}
      <Card>
        <CardHeader>
          <CardTitle>계정과목별 지출 TOP 10</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart
              data={spending.byCategoryRank.slice(0, 10)}
              layout="vertical"
              margin={{ left: 100 }}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis
                type="number"
                fontSize={11}
                tickFormatter={(v) =>
                  v >= 1_000_000 ? `${(v / 1_000_000).toFixed(0)}M` : v >= 1_000 ? `${(v / 1_000).toFixed(0)}K` : v
                }
              />
              <YAxis type="category" dataKey="category" fontSize={11} width={95} />
              <Tooltip formatter={(v) => fmtWon(Number(v))} />
              <Bar dataKey="total" name="지출" fill="#ef4444" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* 사용처 TOP */}
      <Card>
        <CardHeader>
          <CardTitle>자주 쓰는 사용처 TOP 10</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {spending.byUsageRank.slice(0, 10).map((u, i) => (
              <div key={i} className="flex items-center gap-3">
                <span className="w-5 text-xs text-muted-foreground text-right">{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between text-sm">
                    <span className="truncate font-medium">{u.usage}</span>
                    <span className="ml-2 whitespace-nowrap">{fmtWon(u.total)}</span>
                  </div>
                  <div className="mt-1 h-1.5 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-500 rounded-full"
                      style={{
                        width: `${(u.total / spending.byUsageRank[0].total) * 100}%`,
                      }}
                    />
                  </div>
                </div>
                <Badge variant="secondary" className="text-[10px]">{u.count}건</Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 요일별 */}
      <Card>
        <CardHeader>
          <CardTitle>요일별 지출 패턴</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={dayData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="day" fontSize={12} />
              <YAxis
                fontSize={11}
                tickFormatter={(v) => (v >= 1_000_000 ? `${(v / 1_000_000).toFixed(0)}M` : `${(v / 1_000).toFixed(0)}K`)}
              />
              <Tooltip formatter={(v) => fmtWon(Number(v))} />
              <Bar dataKey="total" name="총 지출" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* 시간대별 */}
      <Card>
        <CardHeader>
          <CardTitle>시간대별 거래 빈도</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={spending.byHour}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="hour" fontSize={11} tickFormatter={(h) => `${h}시`} />
              <YAxis fontSize={11} />
              <Tooltip
                labelFormatter={(h) => `${h}시`}
                formatter={(v, name) =>
                  name === "count" ? `${v}건` : fmtWon(Number(v))
                }
              />
              <Bar dataKey="count" name="건수" fill="#06b6d4" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── 2. Anomaly Tab ───

function AnomalyTab({
  anomalies,
}: {
  anomalies: ReturnType<typeof detectAnomalies>;
}) {
  return (
    <div className="space-y-4">
      {/* 중복 결제 */}
      <Card className={anomalies.duplicates.length > 0 ? "ring-red-200 dark:ring-red-900" : ""}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CircleAlert className="w-4 h-4 text-red-500" />
            중복 결제 의심
            <Badge variant="destructive">{anomalies.duplicates.length}건</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {anomalies.duplicates.length === 0 ? (
            <p className="text-muted-foreground text-sm">탐지된 중복 결제가 없습니다.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>일자</TableHead>
                  <TableHead>사용처</TableHead>
                  <TableHead className="text-right">금액</TableHead>
                  <TableHead className="text-right">건수</TableHead>
                  <TableHead className="text-right">합계</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {anomalies.duplicates.map((d, i) => (
                  <TableRow key={i}>
                    <TableCell>{d.date}</TableCell>
                    <TableCell className="font-medium">{d.usage}</TableCell>
                    <TableCell className="text-right">{fmtWon(d.amount)}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant="destructive">{d.count}건</Badge>
                    </TableCell>
                    <TableCell className="text-right font-bold">
                      {fmtWon(d.amount * d.count)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* 분할 결제 */}
      <Card className={anomalies.splitPayments.length > 0 ? "ring-amber-200 dark:ring-amber-900" : ""}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-500" />
            분할 결제 의심
            <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200">
              {anomalies.splitPayments.length}건
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {anomalies.splitPayments.length === 0 ? (
            <p className="text-muted-foreground text-sm">탐지된 분할 결제가 없습니다.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>일자</TableHead>
                  <TableHead>사용처</TableHead>
                  <TableHead className="text-right">건수</TableHead>
                  <TableHead>결제 금액들</TableHead>
                  <TableHead className="text-right">합계</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {anomalies.splitPayments.map((s, i) => (
                  <TableRow key={i}>
                    <TableCell>{s.date}</TableCell>
                    <TableCell className="font-medium">{s.usage}</TableCell>
                    <TableCell className="text-right">{s.count}건</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {s.amounts.map((a, j) => (
                          <Badge key={j} variant="secondary" className="text-[10px]">
                            {fmtWon(a)}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-bold">{fmtWon(s.total)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* 비정상 시간대 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-orange-500" />
            비정상 시간대 거래 (00~06시)
            <Badge variant="secondary">{anomalies.offHours.length}건</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {anomalies.offHours.length === 0 ? (
            <p className="text-muted-foreground text-sm">비정상 시간대 거래가 없습니다.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>일시</TableHead>
                  <TableHead>사용처</TableHead>
                  <TableHead className="text-right">금액</TableHead>
                  <TableHead>계정과목</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {anomalies.offHours.map((r, i) => (
                  <TableRow key={i}>
                    <TableCell className="whitespace-nowrap">
                      {r.date} {r.time}
                    </TableCell>
                    <TableCell>{extractBase(r.usage)}</TableCell>
                    <TableCell className="text-right">{fmtWon(r.expense)}</TableCell>
                    <TableCell>
                      {r.category || <span className="text-muted-foreground">미분류</span>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* 고액 이상치 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-500" />
            고액 이상치 (평균+2&sigma; 초과)
            <Badge variant="secondary">{anomalies.highAmount.length}건</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {anomalies.highAmount.length === 0 ? (
            <p className="text-muted-foreground text-sm">고액 이상치가 없습니다.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>일자</TableHead>
                  <TableHead>사용처</TableHead>
                  <TableHead className="text-right">금액</TableHead>
                  <TableHead>계정과목</TableHead>
                  <TableHead>거래구분</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {anomalies.highAmount.map((r, i) => (
                  <TableRow key={i}>
                    <TableCell>{r.date}</TableCell>
                    <TableCell className="max-w-[200px] truncate">{extractBase(r.usage)}</TableCell>
                    <TableCell className="text-right font-bold text-red-600">
                      {fmtWon(r.expense)}
                    </TableCell>
                    <TableCell>{r.category || "미분류"}</TableCell>
                    <TableCell>{r.txnType}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function extractBase(usage: string) {
  return usage.split("→")[0].split("←")[0].trim();
}

// ─── 3. Classification Tab ───

function ClassifyTab({
  classification,
}: {
  classification: ReturnType<typeof classifyAccounts>;
}) {
  return (
    <div className="space-y-4">
      {/* 미분류 자동 분류 제안 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Tag className="w-4 h-4 text-purple-500" />
            미분류 거래 자동 분류 제안
            <Badge variant="secondary">{classification.unclassified.length}건</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {classification.unclassified.length === 0 ? (
            <p className="text-muted-foreground text-sm">모든 거래가 분류되어 있습니다.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>일자</TableHead>
                  <TableHead>사용처</TableHead>
                  <TableHead className="text-right">금액</TableHead>
                  <TableHead>추천 계정과목</TableHead>
                  <TableHead>신뢰도</TableHead>
                  <TableHead>근거</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {classification.unclassified.map((c, i) => (
                  <TableRow key={i}>
                    <TableCell>{c.row.date}</TableCell>
                    <TableCell className="max-w-[180px] truncate">
                      {extractBase(c.row.usage)}
                    </TableCell>
                    <TableCell className="text-right">{fmtWon(c.row.expense)}</TableCell>
                    <TableCell>
                      {c.suggestedCategory ? (
                        <Badge className="bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200">
                          {c.suggestedCategory}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <ConfidenceBadge level={c.confidence} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">
                      {c.reason}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* 오분류 경고 */}
      <Card className={classification.misclassified.length > 0 ? "ring-amber-200 dark:ring-amber-900" : ""}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CircleAlert className="w-4 h-4 text-amber-500" />
            오분류 의심
            <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200">
              {classification.misclassified.length}건
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {classification.misclassified.length === 0 ? (
            <p className="text-muted-foreground text-sm">오분류 의심 건이 없습니다.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>일자</TableHead>
                  <TableHead>사용처</TableHead>
                  <TableHead className="text-right">금액</TableHead>
                  <TableHead>현재 분류</TableHead>
                  <TableHead>추천 분류</TableHead>
                  <TableHead>사유</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {classification.misclassified.map((m, i) => (
                  <TableRow key={i}>
                    <TableCell>{m.row.date}</TableCell>
                    <TableCell>{extractBase(m.row.usage)}</TableCell>
                    <TableCell className="text-right">{fmtWon(m.row.expense)}</TableCell>
                    <TableCell>
                      <Badge variant="destructive">{m.currentCategory}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                        {m.suggestedCategory}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-[200px]">
                      {m.reason}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* 분류 규칙 */}
      <Card>
        <CardHeader>
          <CardTitle>자동 분류 규칙</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>키워드 패턴</TableHead>
                <TableHead>계정과목</TableHead>
                <TableHead className="text-right">매칭 건수</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {classification.rules.map((r, i) => (
                <TableRow key={i}>
                  <TableCell className="text-xs font-mono max-w-[300px] truncate">
                    {r.keyword}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">{r.category}</Badge>
                  </TableCell>
                  <TableCell className="text-right">{r.matchCount}건</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function ConfidenceBadge({ level }: { level: "high" | "medium" | "low" }) {
  if (level === "high")
    return (
      <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 gap-1">
        <CheckCircle2 className="w-3 h-3" />
        높음
      </Badge>
    );
  if (level === "medium")
    return (
      <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200 gap-1">
        <HelpCircle className="w-3 h-3" />
        중간
      </Badge>
    );
  return (
    <Badge variant="secondary" className="gap-1">
      <CircleAlert className="w-3 h-3" />
      낮음
    </Badge>
  );
}

// ─── 4. Budget Tab ───

function BudgetTab({ budget }: { budget: ReturnType<typeof analyzeBudget> }) {
  const fixedItems = budget.items.filter((i) => i.type === "fixed");
  const variableItems = budget.items.filter((i) => i.type === "variable");

  const pieData = [
    { name: "고정비", value: budget.fixedTotal },
    { name: "변동비", value: budget.variableTotal },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 고정/변동 비율 */}
        <Card>
          <CardHeader>
            <CardTitle>고정비 vs 변동비</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  dataKey="value"
                  label={({ name, percent }) =>
                    `${name} ${((percent ?? 0) * 100).toFixed(0)}%`
                  }
                  labelLine={false}
                  fontSize={12}
                >
                  <Cell fill="#6366f1" />
                  <Cell fill="#f59e0b" />
                </Pie>
                <Tooltip formatter={(v) => fmtWon(Number(v))} />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex justify-center gap-6 mt-2 text-sm">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-[#6366f1]" />
                고정비 {fmtWon(budget.fixedTotal)}
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-[#f59e0b]" />
                변동비 {fmtWon(budget.variableTotal)}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 고정비 상세 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              고정비 항목
              <Badge variant="secondary">{fmtWon(budget.fixedTotal)}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {fixedItems.map((item, i) => (
                <div key={i}>
                  <div className="flex justify-between text-sm mb-1">
                    <span>{item.category}</span>
                    <span className="font-medium">{fmtWon(item.actual)}</span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-500 rounded-full"
                      style={{ width: `${(item.actual / budget.fixedTotal) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* 변동비 상세 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              변동비 항목
              <Badge variant="secondary">{fmtWon(budget.variableTotal)}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {variableItems.slice(0, 8).map((item, i) => (
                <div key={i}>
                  <div className="flex justify-between text-sm mb-1">
                    <span>{item.category}</span>
                    <span className="font-medium">{fmtWon(item.actual)}</span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-500 rounded-full"
                      style={{
                        width: `${(item.actual / (variableItems[0]?.actual || 1)) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Full table */}
      <Card>
        <CardHeader>
          <CardTitle>전체 계정과목별 실적</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>계정과목</TableHead>
                <TableHead>유형</TableHead>
                <TableHead className="text-right">금액</TableHead>
                <TableHead className="text-right">건수</TableHead>
                <TableHead className="text-right">비중</TableHead>
                <TableHead className="w-[200px]">비중 바</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {budget.items.map((item, i) => (
                <TableRow key={i}>
                  <TableCell className="font-medium">{item.category}</TableCell>
                  <TableCell>
                    <Badge
                      variant="secondary"
                      className={
                        item.type === "fixed"
                          ? "bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200"
                          : "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200"
                      }
                    >
                      {item.type === "fixed" ? "고정" : "변동"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono">{fmtWon(item.actual)}</TableCell>
                  <TableCell className="text-right">{item.count}건</TableCell>
                  <TableCell className="text-right">{item.ratio.toFixed(1)}%</TableCell>
                  <TableCell>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${item.type === "fixed" ? "bg-indigo-500" : "bg-amber-500"}`}
                        style={{ width: `${Math.min(item.ratio * 2, 100)}%` }}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── 5. Refund Tab ───

function RefundTab({ refunds }: { refunds: ReturnType<typeof matchRefunds> }) {
  const grouped = {
    exact: refunds.filter((r) => r.matchType === "exact"),
    auth: refunds.filter((r) => r.matchType === "auth"),
    partial: refunds.filter((r) => r.matchType === "partial"),
    unmatched: refunds.filter((r) => r.matchType === "unmatched"),
  };

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-4 gap-3">
        <Card size="sm">
          <CardContent>
            <div className="text-xs text-muted-foreground mb-1">정확 매칭</div>
            <div className="text-xl font-bold text-green-600">{grouped.exact.length}건</div>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent>
            <div className="text-xs text-muted-foreground mb-1">인증거래</div>
            <div className="text-xl font-bold text-blue-600">{grouped.auth.length}건</div>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent>
            <div className="text-xs text-muted-foreground mb-1">매출/수익</div>
            <div className="text-xl font-bold text-purple-600">{grouped.partial.length}건</div>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent>
            <div className="text-xs text-muted-foreground mb-1">미매칭</div>
            <div className="text-xl font-bold text-red-600">{grouped.unmatched.length}건</div>
          </CardContent>
        </Card>
      </div>

      {/* Refund matches table */}
      <Card>
        <CardHeader>
          <CardTitle>입금 거래 매칭 결과</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>매칭</TableHead>
                <TableHead>입금일</TableHead>
                <TableHead>사용처</TableHead>
                <TableHead className="text-right">입금액</TableHead>
                <TableHead>출금일</TableHead>
                <TableHead>설명</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {refunds.map((r, i) => (
                <TableRow key={i}>
                  <TableCell>
                    <MatchBadge type={r.matchType} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {r.incomeRow.date} {r.incomeRow.time}
                  </TableCell>
                  <TableCell className="max-w-[150px] truncate">
                    {extractBase(r.incomeRow.usage)}
                  </TableCell>
                  <TableCell className="text-right font-medium text-blue-600">
                    +{fmtWon(r.incomeRow.income)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {r.expenseRow ? `${r.expenseRow.date} ${r.expenseRow.time}` : "-"}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground max-w-[250px] truncate">
                    {r.description}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function MatchBadge({ type }: { type: string }) {
  switch (type) {
    case "exact":
      return (
        <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 gap-1">
          <CheckCircle2 className="w-3 h-3" />
          매칭
        </Badge>
      );
    case "auth":
      return (
        <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 gap-1">
          <Zap className="w-3 h-3" />
          인증
        </Badge>
      );
    case "partial":
      return (
        <Badge className="bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200 gap-1">
          <ArrowUpRight className="w-3 h-3" />
          수익
        </Badge>
      );
    default:
      return (
        <Badge variant="destructive" className="gap-1">
          <HelpCircle className="w-3 h-3" />
          미매칭
        </Badge>
      );
  }
}

// ─── 6. Cards Tab ───

function CardsTab({ cards }: { cards: ReturnType<typeof analyzeCards> }) {
  const totalAll = cards.reduce((a, c) => a + c.total, 0);

  return (
    <div className="space-y-4">
      {/* Card overview chart */}
      <Card>
        <CardHeader>
          <CardTitle>카드별 사용 금액</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={cards} layout="vertical" margin={{ left: 110 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis
                type="number"
                fontSize={11}
                tickFormatter={(v) =>
                  v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}M` : `${(v / 1_000).toFixed(0)}K`
                }
              />
              <YAxis type="category" dataKey="cardId" fontSize={11} width={105} />
              <Tooltip formatter={(v) => fmtWon(Number(v))} />
              <Bar dataKey="total" name="총 지출" fill="#06b6d4" radius={[0, 4, 4, 0]}>
                {cards.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Card details */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {cards.map((card, i) => (
          <Card key={i}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <CreditCard className="w-4 h-4" style={{ color: COLORS[i % COLORS.length] }} />
                {card.cardId}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div>
                    <div className="text-lg font-bold">{card.count}</div>
                    <div className="text-[10px] text-muted-foreground">건수</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold">{(card.total / 10000).toFixed(1)}</div>
                    <div className="text-[10px] text-muted-foreground">만원</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold">{(card.avg / 10000).toFixed(1)}</div>
                    <div className="text-[10px] text-muted-foreground">건당(만)</div>
                  </div>
                </div>

                <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${(card.total / (totalAll || 1)) * 100}%`,
                      backgroundColor: COLORS[i % COLORS.length],
                    }}
                  />
                </div>

                <div>
                  <div className="text-[10px] text-muted-foreground mb-1.5 font-medium">
                    주요 계정과목
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {card.categories.slice(0, 3).map((c, j) => (
                      <Badge key={j} variant="secondary" className="text-[10px]">
                        {c.category} ({c.count})
                      </Badge>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] text-muted-foreground mb-1.5 font-medium">
                    자주 쓰는 곳
                  </div>
                  <div className="space-y-1">
                    {card.topUsages.slice(0, 3).map((u, j) => (
                      <div key={j} className="flex justify-between text-xs">
                        <span className="truncate">{u.usage}</span>
                        <span className="text-muted-foreground ml-1">{u.count}건</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
