export interface User {
  username: string
  displayName: string
  department: string
  role: 'user' | 'admin'
}

export interface CodeName {
  code: string
  name: string
}

export interface FilterMeta {
  dataRange: { min: string; max: string }
  defaultRange: { from: string; to: string }
  divisions: CodeName[]
  branches: (CodeName & { region: string })[]
  productGroups: (CodeName & { divisionCode: string })[]
  statuses: CodeName[]
  pageSizes: number[]
}

export type SalesStatus = 'NORMAL' | 'CANCELLED' | 'RETURNED'

export interface SalesRow {
  txId: string
  txDate: string
  divisionCode: string
  division: string
  branchCode: string
  branch: string
  productCode: string
  model: string
  productGroupCode: string
  productGroup: string
  qty: number
  unitPrice: number
  discount: number
  netAmount: number
  status: SalesStatus
  statusName: string
  origTxId: string | null
}

export interface SalesSummary {
  count: number
  qty: number
  grossAmount: number
  discountAmount: number
  returnAmount: number
  netAmount: number
}

export interface SalesResponse {
  filters: { from: string; to: string; division: string | null; branch: string | null;
    productGroup: string | null; status: string | null; sort: string }
  queryId: string
  page: number
  pageSize: number
  pageCount: number
  summary: SalesSummary
  rows: SalesRow[]
  executedAt: string
}

export interface ExportRecord {
  id: number
  createdAt: string
  username: string
  filename: string
  filters: Record<string, string | null>
  filterLabel: string
  rowCount: number
  totalNet: number
  queryId: string
  sizeBytes: number
  available: boolean
}

export interface ActivityRecord {
  id: number
  ts: string
  username: string | null
  action: string
  detail: Record<string, unknown>
}
