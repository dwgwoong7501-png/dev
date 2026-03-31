/**
 * Custom CSV parser that handles:
 * - BOM removal (UTF-8 BOM: \uFEFF)
 * - Quoted fields with commas inside
 * - Escaped quotes ("" inside quoted fields)
 * - Empty fields
 */

export interface ParsedCSV {
  headers: string[];
  rows: string[][];
}

export function parseCSV(raw: string): ParsedCSV {
  // Remove BOM if present
  const text = raw.replace(/^\uFEFF/, "");

  const lines = parseCSVLines(text);
  if (lines.length === 0) return { headers: [], rows: [] };

  // Clean header names (remove wrapping quotes, BOM artifacts)
  const headers = lines[0].map((h) =>
    h.replace(/^\uFEFF/, "").replace(/^"+|"+$/g, "").trim()
  );
  const rows = lines.slice(1).filter((row) => row.some((cell) => cell.trim() !== ""));

  return { headers, rows };
}

function parseCSVLines(text: string): string[][] {
  const results: string[][] = [];
  let i = 0;
  const len = text.length;

  while (i < len) {
    const { row, nextIndex } = parseRow(text, i);
    results.push(row);
    i = nextIndex;
  }

  return results;
}

function parseRow(
  text: string,
  start: number
): { row: string[]; nextIndex: number } {
  const fields: string[] = [];
  let i = start;
  const len = text.length;

  while (i < len) {
    // Skip \r
    if (text[i] === "\r") {
      i++;
      continue;
    }

    // End of row
    if (text[i] === "\n") {
      i++;
      break;
    }

    if (text[i] === '"') {
      // Quoted field
      const { value, nextIndex } = parseQuotedField(text, i);
      fields.push(value);
      i = nextIndex;
    } else {
      // Unquoted field
      let end = i;
      while (end < len && text[end] !== "," && text[end] !== "\n" && text[end] !== "\r") {
        end++;
      }
      fields.push(text.slice(i, end));
      i = end;
    }

    // Skip comma delimiter
    if (i < len && text[i] === ",") {
      i++;
      // If comma is at end of line or end of text, add empty field
      if (i >= len || text[i] === "\n" || text[i] === "\r") {
        fields.push("");
      }
    }
  }

  return { row: fields, nextIndex: i };
}

function parseQuotedField(
  text: string,
  start: number
): { value: string; nextIndex: number } {
  let i = start + 1; // skip opening quote
  let value = "";
  const len = text.length;

  while (i < len) {
    if (text[i] === '"') {
      if (i + 1 < len && text[i + 1] === '"') {
        // Escaped quote
        value += '"';
        i += 2;
      } else {
        // End of quoted field
        i++; // skip closing quote
        break;
      }
    } else {
      value += text[i];
      i++;
    }
  }

  return { value, nextIndex: i };
}
