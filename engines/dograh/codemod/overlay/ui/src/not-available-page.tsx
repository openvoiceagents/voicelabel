import { notFound } from "next/navigation";

// Replaces pages that only work with the upstream vendor's hosted services
// (account connect, service keys, credits, invoices).
export default function NotAvailablePage() {
  notFound();
}
