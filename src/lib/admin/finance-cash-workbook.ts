import type { Cell, SheetData } from "write-excel-file/browser";
import { cashCents, type CashFinanceExport } from "./finance-cash";

const text = (value: string | null) => value !== null && /^[=+\-@]/.test(value) ? `'${value}` : value;
const heading = (value: string): Cell => ({ value: text(value)!, fontWeight: "bold" });
const pesos = (amount: string | null): Cell => {
  if (amount === null) return null;
  const cents = cashCents(amount);
  // Excel preserves at most 15 significant digits. Don't silently round away cents.
  if (String(cents).replace("-", "").length > 15) return { value: amount, type: String };
  return { value: Number(cents) / 100, format: "#,##0.00" };
};

export function buildCashWorkbook({ from, to, generated, totals, entries, paymentMethods, expenseCategories, bookings }: CashFinanceExport) {
  const summary: SheetData = [
    [heading("Finance overview"), heading("Amount (PHP)")],
    ["Reporting period", `${from} to ${to}`],
    ["Generated date", generated],
    [],
    ["Booking and extension receipts", pesos(totals.bookingPayments)],
    ["Other sales after corrections", pesos(totals.otherSales)],
    ["Expenses", pesos(totals.expenses)],
    ["Recorded refunds", pesos(totals.refunds)],
    [heading("Net recorded cash"), pesos(totals.net)],
    [],
    ["Net = receipts + other sales − expenses − refunds."],
    ["Receipts use recorded receipt date, or verification date if unavailable."],
    ["Expenses use paid date; corrections and refunds use their ledger date."],
    ["Expense and refund amounts are outflows. Correction amounts are signed deltas."],
    ["Cash and GCash deltas explain sale corrections; do not add them to Amount."],
  ];
  summary.push([], [heading("Expense category"), heading("Amount (PHP)")], ...expenseCategories.map(row => [text(row.category), pesos(row.amount)]));
  const days = new Map<string, Record<"booking" | "sales" | "expenses" | "refunds", bigint>>();
  for (let date = from; date <= to;) {
    days.set(date, { booking: BigInt(0), sales: BigInt(0), expenses: BigInt(0), refunds: BigInt(0) });
    const next = new Date(`${date}T00:00:00Z`); next.setUTCDate(next.getUTCDate() + 1); date = next.toISOString().slice(0, 10);
  }
  for (const entry of entries) {
    const day = days.get(entry.date);
    if (!day) throw new Error("Ledger entry outside reporting period");
    const key = entry.kind === "Booking receipt" || entry.kind === "Extension receipt" ? "booking"
      : entry.kind === "Other sale" || entry.kind === "Sale correction" ? "sales"
      : entry.kind === "Recorded refund" ? "refunds" : "expenses";
    day[key] += cashCents(entry.amount);
  }
  const amount = (cents: bigint) => {
    const magnitude = cents < BigInt(0) ? -cents : cents;
    return pesos(`${cents < BigInt(0) ? "-" : ""}${magnitude / BigInt(100)}.${String(magnitude % BigInt(100)).padStart(2, "0")}`);
  };
  const daily: SheetData = [
    ["Date (Manila)", "Booking receipts", "Other sales", "Expenses", "Recorded refunds", "Receipts", "Outflows", "Net recorded cash"].map(heading),
    ...[...days].map(([date, day]) => [date, amount(day.booking), amount(day.sales), amount(day.expenses), amount(day.refunds), amount(day.booking + day.sales), amount(day.expenses + day.refunds), amount(day.booking + day.sales - day.expenses - day.refunds)]),
  ];
  const methodTotal = paymentMethods.reduce((sum, row) => sum + cashCents(row.amount), BigInt(0));
  const methods: SheetData = [
    ["Payment method", "Verified booking receipts (PHP)", "Share of booking receipts"].map(heading),
    ...paymentMethods.map(row => [text(row.name), pesos(row.amount), methodTotal > BigInt(0) ? { value: Number(cashCents(row.amount)) / Number(methodTotal), format: "0.0%" } : null]),
  ];
  const bookingRows: SheetData = [
    ["Booking code", "Customer name", "Current status", "Court schedule (Manila)", "Full booking total (not period receipts)", "Receipts in period (PHP)", "Refunds in period (PHP)", "Receipt payment methods", "Receipt dates (Manila; approval fallback)", "Approval dates (Manila)", "Booking ID"].map(heading),
    ...bookings.map(row => [text(row.code), text(row.customerName), text(row.status), text(row.schedule), pesos(row.total), pesos(row.receipts), pesos(row.refunds), text(row.paymentMethods), text(row.receiptDates), text(row.approvalDates), text(row.id)]),
  ];
  const ledger: SheetData = [
    ["Date", "Entry type", "Reference", "Entry ID", "Payment method ID", "Expense category", "Amount (PHP)", "Cash delta (PHP)", "GCash delta (PHP)"].map(heading),
    ...entries.map(entry => [text(entry.date), text(entry.kind), text(entry.reference), text(entry.id), text(entry.method), text(entry.category), pesos(entry.amount), pesos(entry.cashDelta), pesos(entry.gcashDelta)]),
  ];
  return [
    { sheet: "Summary", data: summary, columns: [{ width: 40 }, { width: 30 }] },
    { sheet: "Daily activity", data: daily, columns: [16, 24, 24, 24, 24, 24, 24, 24].map(width => ({ width })), stickyRowsCount: 1 },
    { sheet: "Payment methods", data: methods, columns: [25, 35, 30].map(width => ({ width })), stickyRowsCount: 1 },
    { sheet: "Bookings", data: bookingRows, columns: [24, 30, 18, 65, 40, 26, 26, 30, 40, 30, 39].map(width => ({ width })), stickyRowsCount: 1 },
    { sheet: "Ledger", data: ledger, columns: [15, 23, 39, 39, 24, 23, 22, 22, 22].map(width => ({ width })), stickyRowsCount: 1 },
  ];
}
