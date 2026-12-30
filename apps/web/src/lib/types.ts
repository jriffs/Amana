import type { Component } from 'svelte';

/** Exact status names from the contract and design. Never rename or lowercase in UI. */
export type InvoiceStatus = 'Created' | 'Funded' | 'Released' | 'Cancelled';
export const INVOICE_STATUSES: readonly InvoiceStatus[] = ['Created', 'Funded', 'Released', 'Cancelled'];

export type NetworkId = 'base' | 'arbitrum' | 'ethereum';

/** Any Lucide icon component, e.g. `import Plus from '@lucide/svelte/icons/plus'`. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type IconComponent = Component<any>;

export type IllustrationName =
  | 'empty-dashboard' | 'empty-invoices' | 'empty-savings' | 'payment-success'
  | 'already-paid' | 'error' | 'onboarding-hero' | 'landing-globe' | 'landing-hero';

export type MilestoneStatus =
  | 'pending'
  | 'submitted'
  | 'accepted'
  | 'rejected'
  | 'auto_released';

export interface Milestone {
  id: string;
  invoiceId: string;
  title: string;
  description?: string;
  deliverableUrls: string[];
  status: MilestoneStatus;
  amount?: number;
  sortOrder: number;
  submittedAt?: string;
  reviewedAt?: string;
  reviewNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Invoice {
  id: string;               // e.g. "INV-1042"
  amount: number;           // USDC
  saveRatio: number;        // 0–100
  status: InvoiceStatus;
  description?: string;
  client?: string;
  createdAt: string;        // ISO
  fundedAt?: string;
  releasedAt?: string;
  cancelledAt?: string;
  accruedYield?: number;    // USDC, 4dp, only while Funded
  autoReleaseEnabled?: boolean;
  autoReleaseMaxUsd?: number;
  autoReleaseConfidenceMin?: number;
  reviewWindowHours?: number;
  /** Milestones and auto-release policy are final. */
  termsLocked?: boolean;
  milestones?: Milestone[]; // optional embed on detail
}
