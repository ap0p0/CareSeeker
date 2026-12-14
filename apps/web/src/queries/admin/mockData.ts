/**
 * Sample payments and reports (placeholders — these pages are not reworked
 * yet). Jobs, clients (seekers) and providers live in `mock/` and are
 * served by `adminDataService.ts`; the dashboard derives everything from
 * them.
 */
import type { AdminPaymentRow, AdminReportRow } from "./types";

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function fetchMockPayments(): Promise<AdminPaymentRow[]> {
  await delay(180);
  return [
    {
      id: "pay-9001",
      paidAt: "2026-03-29T09:40:00Z",
      amountCents: 12500,
      currency: "USD",
      payer: "Jordan Lee",
      payee: "Alex Johnson",
      status: "completed",
    },
    {
      id: "pay-9002",
      paidAt: "2026-03-28T14:10:00Z",
      amountCents: 8800,
      currency: "USD",
      payer: "Taylor Kim",
      payee: "Drew Martinez",
      status: "completed",
    },
    {
      id: "pay-9003",
      paidAt: "2026-03-28T11:00:00Z",
      amountCents: 15000,
      currency: "USD",
      payer: "Morgan Patel",
      payee: "Platform fee",
      status: "pending",
    },
    {
      id: "pay-9004",
      paidAt: "2026-03-27T08:55:00Z",
      amountCents: 4200,
      currency: "USD",
      payer: "Riley Chen",
      payee: "Casey Brown",
      status: "failed",
    },
  ];
}

export async function fetchMockReports(): Promise<AdminReportRow[]> {
  await delay(180);
  return [
    {
      id: "rep-01",
      name: "Monthly revenue summary",
      category: "Finance",
      generatedAt: "2026-03-01T07:00:00Z",
      status: "ready",
    },
    {
      id: "rep-02",
      name: "Provider verification backlog",
      category: "Compliance",
      generatedAt: "2026-03-28T16:30:00Z",
      status: "ready",
    },
    {
      id: "rep-03",
      name: "Job fill rate — Q1",
      category: "Operations",
      generatedAt: "2026-03-29T00:00:00Z",
      status: "scheduled",
    },
    {
      id: "rep-04",
      name: "Churn risk — subscriptions",
      category: "Growth",
      generatedAt: "2026-03-15T12:00:00Z",
      status: "failed",
    },
  ];
}
