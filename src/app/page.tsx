"use client";

import { useState, useCallback, useRef, useMemo } from "react";
import { parseCSV, type ParsedCSV } from "@/lib/csv-parser";
import {
  Upload,
  Search,
  X,
  Columns3,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  BarChart3,
  Check,
  LayoutDashboard,
  TableIcon,
} from "lucide-react";
import AnalysisPanel from "@/components/analysis-panel";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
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
} from "recharts";
import { format, parse } from "date-fns";
import { ko } from "date-fns/locale";

const PAGE_SIZE = 30;
const COLORS = [
  "#3b82f6",
  "#ef4444",
  "#22c55e",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
  "#f97316",
  "#14b8a6",
  "#6366f1",
];

export default function Home() {
  const [data, setData] = useState<ParsedCSV | null>(null);
  const [editedRows, setEditedRows] = useState<Map<string, string>>(new Map());
  const [searchTerm, setSearchTerm] = useState("");
  const [hiddenColumns, setHiddenColumns] = useState<Set<number>>(new Set());
  const [page, setPage] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [fileName, setFileName] = useState("");
  const [showChart, setShowChart] = useState(false);
  const [viewMode, setViewMode] = useState<"table" | "analysis">("table");
  const [editingCell, setEditingCell] = useState<{
    row: number;
    col: number;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback((file: File) => {
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const parsed = parseCSV(text);
      setData(parsed);
      setEditedRows(new Map());
      setPage(0);
      setSearchTerm("");
      setHiddenColumns(new Set());
      setEditingCell(null);
    };
    reader.readAsText(file, "utf-8");
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0];
      if (file && file.name.endsWith(".csv")) handleFile(file);
    },
    [handleFile]
  );

  const onFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  // Get cell value (edited or original)
  const getCellValue = useCallback(
    (rowIdx: number, colIdx: number): string => {
      const key = `${rowIdx}-${colIdx}`;
      if (editedRows.has(key)) return editedRows.get(key)!;
      return data?.rows[rowIdx]?.[colIdx] ?? "";
    },
    [editedRows, data]
  );

  // Filtered rows
  const filteredIndices = useMemo(() => {
    if (!data) return [];
    const term = searchTerm.toLowerCase();
    const indices: number[] = [];
    for (let i = 0; i < data.rows.length; i++) {
      if (!term) {
        indices.push(i);
        continue;
      }
      const match = data.headers.some((_, colIdx) => {
        if (hiddenColumns.has(colIdx)) return false;
        return getCellValue(i, colIdx).toLowerCase().includes(term);
      });
      if (match) indices.push(i);
    }
    return indices;
  }, [data, searchTerm, hiddenColumns, getCellValue]);

  const totalPages = Math.max(1, Math.ceil(filteredIndices.length / PAGE_SIZE));
  const pageIndices = filteredIndices.slice(
    page * PAGE_SIZE,
    (page + 1) * PAGE_SIZE
  );

  const visibleHeaders = useMemo(() => {
    if (!data) return [];
    return data.headers
      .map((h, i) => ({ header: h, index: i }))
      .filter(({ index }) => !hiddenColumns.has(index));
  }, [data, hiddenColumns]);

  // Chart data: daily totals for 지출 and 입금
  const chartData = useMemo(() => {
    if (!data) return { daily: [], categoryPie: [] };

    const dateIdx = data.headers.findIndex(
      (h) => h === "일자" || h.includes("일자")
    );
    const expenseIdx = data.headers.findIndex(
      (h) => h.includes("지출") || h.includes("출금")
    );
    const incomeIdx = data.headers.findIndex((h) => h.includes("입금"));

    if (dateIdx === -1) return { daily: [], categoryPie: [] };

    const dailyMap = new Map<string, { expense: number; income: number }>();
    const categoryMap = new Map<string, number>();

    const categoryIdx = data.headers.findIndex(
      (h) => h === "계정과목" || h.includes("계정")
    );

    for (let i = 0; i < data.rows.length; i++) {
      const dateStr = getCellValue(i, dateIdx);
      const expense =
        expenseIdx >= 0
          ? parseInt(getCellValue(i, expenseIdx).replace(/,/g, "")) || 0
          : 0;
      const income =
        incomeIdx >= 0
          ? parseInt(getCellValue(i, incomeIdx).replace(/,/g, "")) || 0
          : 0;

      // Daily aggregation
      let displayDate = dateStr;
      try {
        const parsed = parse(dateStr, "yyyy.MM.dd", new Date());
        displayDate = format(parsed, "MM/dd", { locale: ko });
      } catch {
        // keep original
      }

      const existing = dailyMap.get(displayDate) || {
        expense: 0,
        income: 0,
      };
      dailyMap.set(displayDate, {
        expense: existing.expense + expense,
        income: existing.income + income,
      });

      // Category aggregation
      if (categoryIdx >= 0) {
        const cat = getCellValue(i, categoryIdx).trim();
        if (cat) {
          categoryMap.set(cat, (categoryMap.get(cat) || 0) + expense);
        }
      }
    }

    const daily = Array.from(dailyMap.entries())
      .map(([date, vals]) => ({ date, ...vals }))
      .reverse();

    const categoryPie = Array.from(categoryMap.entries())
      .map(([name, value]) => ({ name, value }))
      .filter((d) => d.value > 0)
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);

    return { daily, categoryPie };
  }, [data, getCellValue]);

  const handleCellEdit = (rowIdx: number, colIdx: number, value: string) => {
    setEditedRows((prev) => {
      const next = new Map(prev);
      next.set(`${rowIdx}-${colIdx}`, value);
      return next;
    });
  };

  const toggleColumn = (colIdx: number) => {
    setHiddenColumns((prev) => {
      const next = new Set(prev);
      if (next.has(colIdx)) next.delete(colIdx);
      else next.add(colIdx);
      return next;
    });
  };

  // Upload screen
  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-background p-8">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={onDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`flex flex-col items-center justify-center w-full max-w-lg h-72 border-2 border-dashed rounded-xl cursor-pointer transition-all ${
            isDragging
              ? "border-primary bg-primary/5 scale-[1.02]"
              : "border-muted-foreground/30 hover:border-primary/50 hover:bg-muted/50"
          }`}
        >
          <Upload
            className={`w-12 h-12 mb-4 transition-colors ${isDragging ? "text-primary" : "text-muted-foreground"}`}
          />
          <p className="text-lg font-medium text-foreground">
            CSV 파일을 드래그하거나 클릭하여 업로드
          </p>
          <p className="text-sm text-muted-foreground mt-2">
            .csv 파일만 지원됩니다
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            onChange={onFileSelect}
            className="hidden"
          />
        </div>
      </div>
    );
  }

  // Dashboard
  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-background/95 backdrop-blur border-b px-6 py-3">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <FileSpreadsheet className="w-5 h-5 text-primary" />
            <h1 className="text-lg font-semibold truncate">{fileName}</h1>
            <Badge variant="secondary">
              {filteredIndices.length.toLocaleString()}건
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="검색..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(0);
                }}
                className="pl-9 w-64"
              />
              {searchTerm && (
                <button
                  onClick={() => {
                    setSearchTerm("");
                    setPage(0);
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Column Toggle */}
            <Popover>
              <PopoverTrigger
                className="inline-flex shrink-0 items-center justify-center rounded-lg border border-border bg-background px-2.5 h-7 gap-1 text-[0.8rem] font-medium whitespace-nowrap transition-all hover:bg-muted hover:text-foreground"
              >
                <Columns3 className="w-4 h-4" />
                컬럼
                {hiddenColumns.size > 0 && (
                  <Badge variant="secondary" className="ml-1 px-1.5 text-xs">
                    {data.headers.length - hiddenColumns.size}/
                    {data.headers.length}
                  </Badge>
                )}
              </PopoverTrigger>
              <PopoverContent
                className="w-72 max-h-80 overflow-y-auto p-2"
                align="end"
              >
                <div className="flex items-center justify-between mb-2 px-2">
                  <span className="text-sm font-medium">컬럼 표시/숨기기</span>
                  <button
                    onClick={() => setHiddenColumns(new Set())}
                    className="text-xs text-primary hover:underline"
                  >
                    전체 선택
                  </button>
                </div>
                {data.headers.map((header, idx) => (
                  <label
                    key={idx}
                    className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-muted cursor-pointer"
                  >
                    <Checkbox
                      checked={!hiddenColumns.has(idx)}
                      onCheckedChange={() => toggleColumn(idx)}
                    />
                    <span className="text-sm truncate">{header}</span>
                  </label>
                ))}
              </PopoverContent>
            </Popover>

            {/* View Mode Toggle */}
            <div className="flex items-center rounded-lg border border-border overflow-hidden">
              <button
                onClick={() => setViewMode("table")}
                className={`flex items-center gap-1 px-2.5 h-7 text-[0.8rem] font-medium transition-colors ${viewMode === "table" ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
              >
                <TableIcon className="w-3.5 h-3.5" />
                테이블
              </button>
              <button
                onClick={() => setViewMode("analysis")}
                className={`flex items-center gap-1 px-2.5 h-7 text-[0.8rem] font-medium transition-colors ${viewMode === "analysis" ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                분석
              </button>
            </div>

            {/* Chart Toggle (table mode only) */}
            {viewMode === "table" && (
              <Button
                variant={showChart ? "default" : "outline"}
                size="sm"
                className="gap-1.5"
                onClick={() => setShowChart(!showChart)}
              >
                <BarChart3 className="w-4 h-4" />
                차트
              </Button>
            )}

            {/* New File */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setData(null);
                setFileName("");
              }}
            >
              새 파일
            </Button>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-hidden flex flex-col">
        {viewMode === "analysis" ? (
          <div className="flex-1 overflow-auto">
            <AnalysisPanel data={data} />
          </div>
        ) : (
        <>
        {/* Charts */}
        {showChart && chartData.daily.length > 0 && (
          <div className="border-b bg-card p-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Daily Bar Chart */}
              <div className="lg:col-span-2">
                <h3 className="text-sm font-medium mb-3 text-muted-foreground">
                  일별 지출/입금
                </h3>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={chartData.daily}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis
                      dataKey="date"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) =>
                        v >= 1_000_000
                          ? `${(v / 1_000_000).toFixed(0)}M`
                          : v >= 1_000
                            ? `${(v / 1_000).toFixed(0)}K`
                            : v
                      }
                    />
                    <Tooltip
                      formatter={(value) =>
                        Number(value).toLocaleString() + "원"
                      }
                      labelStyle={{ fontWeight: 600 }}
                    />
                    <Bar
                      dataKey="expense"
                      name="지출"
                      fill="#ef4444"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="income"
                      name="입금"
                      fill="#3b82f6"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Category Pie Chart */}
              {chartData.categoryPie.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium mb-3 text-muted-foreground">
                    계정과목별 지출 (Top 10)
                  </h3>
                  <ResponsiveContainer width="100%" height={250}>
                    <PieChart>
                      <Pie
                        data={chartData.categoryPie}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={90}
                        dataKey="value"
                        nameKey="name"
                        label={({ name, percent }) =>
                          `${name} ${((percent ?? 0) * 100).toFixed(0)}%`
                        }
                        labelLine={false}
                        fontSize={10}
                      >
                        {chartData.categoryPie.map((_, i) => (
                          <Cell
                            key={i}
                            fill={COLORS[i % COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value) =>
                          Number(value).toLocaleString() + "원"
                        }
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Table */}
        <div className="flex-1 overflow-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="w-12 text-center sticky left-0 bg-muted/50 z-[5]">
                  #
                </TableHead>
                {visibleHeaders.map(({ header, index }) => (
                  <TableHead
                    key={index}
                    className="whitespace-nowrap text-xs font-semibold min-w-[100px]"
                  >
                    {header}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageIndices.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={visibleHeaders.length + 1}
                    className="text-center py-12 text-muted-foreground"
                  >
                    {searchTerm
                      ? "검색 결과가 없습니다"
                      : "데이터가 없습니다"}
                  </TableCell>
                </TableRow>
              ) : (
                pageIndices.map((rowIdx) => (
                  <TableRow key={rowIdx} className="hover:bg-muted/30">
                    <TableCell className="text-center text-xs text-muted-foreground sticky left-0 bg-background z-[5]">
                      {rowIdx + 1}
                    </TableCell>
                    {visibleHeaders.map(({ index: colIdx }) => {
                      const isEditing =
                        editingCell?.row === rowIdx &&
                        editingCell?.col === colIdx;
                      const value = getCellValue(rowIdx, colIdx);
                      const isEdited = editedRows.has(
                        `${rowIdx}-${colIdx}`
                      );

                      return (
                        <TableCell
                          key={colIdx}
                          className={`text-sm cursor-pointer relative group ${isEdited ? "bg-yellow-50 dark:bg-yellow-900/20" : ""}`}
                          onDoubleClick={() =>
                            setEditingCell({ row: rowIdx, col: colIdx })
                          }
                        >
                          {isEditing ? (
                            <input
                              autoFocus
                              defaultValue={value}
                              className="w-full bg-transparent border-b-2 border-primary outline-none text-sm py-0.5"
                              onBlur={(e) => {
                                handleCellEdit(
                                  rowIdx,
                                  colIdx,
                                  e.target.value
                                );
                                setEditingCell(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  handleCellEdit(
                                    rowIdx,
                                    colIdx,
                                    e.currentTarget.value
                                  );
                                  setEditingCell(null);
                                }
                                if (e.key === "Escape") {
                                  setEditingCell(null);
                                }
                              }}
                            />
                          ) : (
                            <span className="block truncate max-w-[250px]">
                              {value || (
                                <span className="text-muted-foreground/40">
                                  -
                                </span>
                              )}
                            </span>
                          )}
                          {isEdited && !isEditing && (
                            <Check className="absolute top-1 right-1 w-3 h-3 text-yellow-600 opacity-0 group-hover:opacity-100" />
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        <div className="sticky bottom-0 bg-background border-t px-6 py-3 flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            {filteredIndices.length > 0
              ? `${page * PAGE_SIZE + 1}-${Math.min((page + 1) * PAGE_SIZE, filteredIndices.length)} / ${filteredIndices.length.toLocaleString()}건`
              : "0건"}
          </span>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              disabled={page === 0}
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="text-sm px-3 tabular-nums">
              {page + 1} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              disabled={page >= totalPages - 1}
              onClick={() => setPage((p) => p + 1)}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
        </>
        )}
      </div>
    </div>
  );
}
