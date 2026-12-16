
<script setup lang="ts">
import { computed, ref, provide } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { useBankStore } from '@/stores/bank'
import AdminOverviewFeature from '@/views/admin/features/AdminOverviewFeature.vue'
import AdminOrganizationsFeature from '@/views/admin/features/AdminOrganizationsFeature.vue'
import AdminLoansFeature from '@/views/admin/features/AdminLoansFeature.vue'
import AdminQueuesFeature from '@/views/admin/features/AdminQueuesFeature.vue'
import AdminUsersFeature from '@/views/admin/features/AdminUsersFeature.vue'
import AdminReportsFeature from '@/views/admin/features/AdminReportsFeature.vue'
import AdminAnalyticsFeature from '@/views/admin/features/AdminAnalyticsFeature.vue'
import AdminSettingsFeature from '@/views/admin/features/AdminSettingsFeature.vue'
import AdminAuditFeature from '@/views/admin/features/AdminAuditFeature.vue'
import AdminDepositFeature from '@/views/admin/features/AdminDepositFeature.vue'


// ==========================================
// ADMIN STATE
// ==========================================
const route = useRoute()
const bank = useBankStore()

const section = computed(() =>
  String(route.params.section || 'overview'),
)

// ==========================================
// DEMO SETTINGS
// ==========================================
const interestRate = ref(3.5)
const dailyLimit = ref(50000)
const saved = ref(false)

// ==========================================
// REPORT FILTERS
// ==========================================
const transactionSearch = ref('')
const transactionType = ref('all')
const transactionStatus = ref('all')

// ==========================================
// SECTION TITLES
// ==========================================
const sectionTitles: Record<string, string> = {
  overview: 'Overview',
  organizations: 'Organizations & Personal Accounts',
  loans: 'Loan management',
  queues: 'Approval queues',
  deposits: 'Deposit transactions',
  reports: 'Reports and Analytics',
  analytics: 'Analytics - Early Payers',
  users: 'Users & roles',
  settings: 'System settings',
  audit: 'Audit log',
}

const title = computed(
  () => sectionTitles[section.value] || 'Overview',
)

// ==========================================
// LOAN AND REQUEST SUMMARY
// ==========================================
const pendingLoans = computed(() =>
  bank.loans.filter((loan) => loan.status === 'Pending'),
)

const pendingOrgs = computed(() =>
  bank.organizations.filter((org) => org.status === 'Pending'),
)

const pendingRequests = computed(() =>
  bank.requests.filter((request) => request.status === 'Pending'),
)

const approvedLoans = computed(() =>
  bank.loans.filter((loan) => loan.status === 'Approved'),
)

const outstanding = computed(() =>
  bank.loans.reduce(
    (sum, loan) => sum + Math.max(0, loan.principal - loan.paid),
    0,
  ),
)

const totalPaid = computed(() =>
  bank.loans.reduce((sum, loan) => sum + loan.paid, 0),
)

const totalDeposits = computed(() =>
  bank.transactions
    .filter((tx) => tx.type === 'Deposit')
    .reduce((sum, tx) => sum + tx.amount, 0),
)

const totalWithdrawals = computed(() =>
  bank.transactions
    .filter((tx) => tx.type === 'Withdrawal')
    .reduce((sum, tx) => sum + tx.amount, 0),
)

const totalTransfers = computed(() =>
  bank.transactions.filter((tx) =>
    tx.type.toLowerCase().includes('transfer'),
  ).length,
)

const totalVolume = computed(() =>
  bank.transactions.reduce((sum, tx) => sum + tx.amount, 0),
)

const attentionCount = computed(
  () =>
    pendingOrgs.value.length +
    pendingLoans.value.length +
    pendingRequests.value.length,
)

// ==========================================
// TRANSACTION DATA
// ==========================================
const recentTransactions = computed(() =>
  [...bank.transactions]
    .sort(
      (a, b) =>
        new Date(b.date).getTime() - new Date(a.date).getTime(),
    )
    .slice(0, 6),
)

const transactionTypes = computed(() =>
  [...new Set(bank.transactions.map((tx) => tx.type))],
)

const filteredTransactions = computed(() => {
  const query = transactionSearch.value.trim().toLowerCase()

  return [...bank.transactions]
    .filter(
      (tx) =>
        transactionType.value === 'all' ||
        tx.type === transactionType.value,
    )
    .filter(
      (tx) =>
        transactionStatus.value === 'all' ||
        tx.status.toLowerCase() === transactionStatus.value,
    )
    .filter(
      (tx) =>
        !query ||
        `${tx.description} ${tx.type} ${tx.status} ${tx.reference || ''}`
          .toLowerCase()
          .includes(query),
    )
    .sort(
      (a, b) =>
        new Date(b.date).getTime() - new Date(a.date).getTime(),
    )
})

// ==========================================
// MONTHLY TRANSACTION ACTIVITY
// ==========================================
const monthlyActivity = computed(() => {
  const now = new Date()

  return Array.from({ length: 6 }, (_, index) => {
    const monthDate = new Date(
      now.getFullYear(),
      now.getMonth() - (5 - index),
      1,
    )

    const key = `${monthDate.getFullYear()}-${String(
      monthDate.getMonth() + 1,
    ).padStart(2, '0')}`

    const count = bank.transactions.filter((tx) => {
      const date = new Date(tx.date)

      const transactionMonth = `${date.getFullYear()}-${String(
        date.getMonth() + 1,
      ).padStart(2, '0')}`

      return transactionMonth === key
    }).length

    return {
      label: monthDate.toLocaleDateString('en', {
        month: 'short',
      }),
      count,
    }
  })
})

const maxMonthlyActivity = computed(() =>
  Math.max(1, ...monthlyActivity.value.map((month) => month.count)),
)

// ==========================================
// LOAN STATUS SUMMARY
// ==========================================
const loanStatusSummary = computed(() => [
  {
    label: 'Pending',
    count: bank.loans.filter((loan) => loan.status === 'Pending').length,
    color: 'pending',
  },
  {
    label: 'Approved',
    count: bank.loans.filter((loan) => loan.status === 'Approved').length,
    color: 'approved',
  },
  {
    label: 'Rejected',
    count: bank.loans.filter((loan) => loan.status === 'Rejected').length,
    color: 'rejected',
  },
])

const maxLoanCount = computed(() =>
  Math.max(1, ...loanStatusSummary.value.map((item) => item.count)),
)

// ==========================================
// EARLY-PAYER ANALYTICS
// ==========================================
// Read optional date fields safely because older demo loan records
// may not contain repayment dates.
function optionalLoanDate(loan: unknown, keys: string[]): string | null {
  if (!loan || typeof loan !== 'object') return null

  const record = loan as Record<string, unknown>

  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'string' && value.trim()) return value
  }

  return null
}

function dayDifference(later: string, earlier: string): number {
  const laterTime = new Date(later).getTime()
  const earlierTime = new Date(earlier).getTime()

  if (!Number.isFinite(laterTime) || !Number.isFinite(earlierTime)) {
    return 0
  }

  return Math.max(0, Math.floor((laterTime - earlierTime) / 86400000))
}

const completedLoans = computed(() =>
  bank.loans.filter((loan) => {
    const status = String(loan.status || '').toLowerCase()
    const fullyRepaid =
      Number(loan.principal) > 0 &&
      Number(loan.paid) >= Number(loan.principal)

    return status.includes('paid') || fullyRepaid
  }),
)

const earlyPayers = computed(() =>
  bank.loans
    .map((loan) => {
      const dueDate = optionalLoanDate(loan, ['dueDate', 'due_date'])
      const paidDate = optionalLoanDate(loan, [
        'paidDate',
        'paymentDate',
        'repaidAt',
        'completedAt',
        'paidAt',
      ])
      const status = String(loan.status || '')
        .toLowerCase()
        .replaceAll('_', '-')
        .replaceAll(' ', '-')
      const fullyPaid =
        Number(loan.principal) > 0 &&
        Number(loan.paid) >= Number(loan.principal)
      const paidEarlyStatus =
        status.includes('paid-early') || status.includes('early-paid')
      const paidBeforeDue = Boolean(
        dueDate &&
          paidDate &&
          new Date(paidDate).getTime() < new Date(dueDate).getTime(),
      )

      return {
        id: loan.id,
        applicant: loan.applicant || 'Unnamed borrower',
        principal: Number(loan.principal) || 0,
        paid: Number(loan.paid) || 0,
        dueDate,
        paidDate,
        daysEarly:
          dueDate && paidDate ? dayDifference(dueDate, paidDate) : 0,
        status: loan.status,
        qualifies: fullyPaid && (paidEarlyStatus || paidBeforeDue),
      }
    })
    .filter((loan) => loan.qualifies)
    .sort((a, b) => b.daysEarly - a.daysEarly || b.paid - a.paid),
)

const earlyPayerRate = computed(() =>
  completedLoans.value.length
    ? Math.round((earlyPayers.value.length / completedLoans.value.length) * 100)
    : 0,
)

const monthlyEarlyTrend = computed(() => {
  const now = new Date()

  return Array.from({ length: 6 }, (_, index) => {
    const monthDate = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1)
    const key = `${monthDate.getFullYear()}-${String(
      monthDate.getMonth() + 1,
    ).padStart(2, '0')}`

    const count = earlyPayers.value.filter((payer) => {
      if (!payer.paidDate) return false

      const paidDate = new Date(payer.paidDate)
      const paidMonth = `${paidDate.getFullYear()}-${String(
        paidDate.getMonth() + 1,
      ).padStart(2, '0')}`

      return paidMonth === key
    }).length

    return {
      label: monthDate.toLocaleDateString('en', { month: 'short' }),
      count,
    }
  })
})

const maxEarlyTrend = computed(() =>
  Math.max(1, ...monthlyEarlyTrend.value.map((month) => month.count)),
)

// ==========================================
// ADMIN ACTIONS
// ==========================================
function decide(
  type: 'loans' | 'organizations' | 'requests',
  id: number,
  status: string,
) {
  bank.adminDecision(type, id, status)
}

// ==========================================
// CSV EXPORT
// ==========================================
function downloadCsv(
  filename: string,
  rows: (string | number)[][],
) {
  const csv = rows
    .map((row) =>
      row
        .map(
          (value) =>
            `"${String(value).replaceAll('"', '""')}"`,
        )
        .join(','),
    )
    .join('\n')

  const blob = new Blob([csv], {
    type: 'text/csv;charset=utf-8;',
  })

  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')

  anchor.href = url
  anchor.download = filename
  anchor.click()

  URL.revokeObjectURL(url)
}

function exportTransactions() {
  const rows: (string | number)[][] = [
    [
      'Type',
      'Description',
      'Amount PHP',
      'Status',
      'Date',
      'Reference',
    ],
    ...filteredTransactions.value.map((tx) => [
      tx.type,
      tx.description,
      (tx.amount / 100).toFixed(2),
      tx.status,
      new Date(tx.date).toLocaleDateString(),
      tx.reference || '',
    ]),
  ]

  downloadCsv('bancsu-transaction-report.csv', rows)
}

function exportLoans() {
  const rows: (string | number)[][] = [
    [
      'Applicant',
      'Purpose',
      'Principal PHP',
      'Paid PHP',
      'Outstanding PHP',
      'Status',
      'Due date',
    ],
    ...bank.loans.map((loan) => [
      loan.applicant,
      loan.purpose,
      (loan.principal / 100).toFixed(2),
      (loan.paid / 100).toFixed(2),
      (Math.max(0, loan.principal - loan.paid) / 100).toFixed(2),
      loan.status,
      loan.dueDate || '',
    ]),
  ]

  downloadCsv('bancsu-loan-report.csv', rows)
}

function exportEarlyPayers() {
  const rows: (string | number)[][] = [
    ['Borrower', 'Principal PHP', 'Paid PHP', 'Due date', 'Paid date', 'Days early'],
    ...earlyPayers.value.map((payer) => [
      payer.applicant,
      (payer.principal / 100).toFixed(2),
      (payer.paid / 100).toFixed(2),
      payer.dueDate || '',
      payer.paidDate || '',
      payer.daysEarly,
    ]),
  ]

  downloadCsv('bancsu-early-payers.csv', rows)
}

// ==========================================
// SAVE DEMO SETTINGS
// ==========================================
function saveSettings() {
  saved.value = true

  window.setTimeout(() => {
    saved.value = false
  }, 2500)
}


provide('adminFeatureContext', {
  bank,
  section,
  interestRate,
  dailyLimit,
  saved,
  transactionSearch,
  transactionType,
  transactionStatus,
  sectionTitles,
  title,
  pendingLoans,
  pendingOrgs,
  pendingRequests,
  approvedLoans,
  outstanding,
  totalPaid,
  totalDeposits,
  totalWithdrawals,
  totalTransfers,
  totalVolume,
  attentionCount,
  recentTransactions,
  transactionTypes,
  filteredTransactions,
  monthlyActivity,
  maxMonthlyActivity,
  loanStatusSummary,
  maxLoanCount,
  completedLoans,
  earlyPayers,
  earlyPayerRate,
  monthlyEarlyTrend,
  maxEarlyTrend,
  decide,
  downloadCsv,
  exportTransactions,
  exportLoans,
  exportEarlyPayers,
  saveSettings
})
</script>

<template>
  <section
    class="page admin-page"
    :class="`admin-page-${section}`"
  >
    <!-- ======================================
         PAGE HEADING
    ======================================= -->
    <header class="page-heading admin-page-heading">
      <div>
        <span class="eyebrow">ADMIN</span>

        <h1>{{ title }}</h1>

        <p class="muted">
          {{
            section === 'overview'
              ? 'Your banking operations at a glance.'
              : section === 'reports'
                ? 'Review transaction records, summaries, and downloadable reports.'
                : section === 'analytics'
                  ? 'Recognize borrowers who completed repayment ahead of schedule.'
                  : 'Manage BanCSU operations and review activity.'
          }}
        </p>
      </div>

      <span class="pill admin-role-pill">
        ADMINISTRATOR
      </span>
    </header>


    <!-- ======================================
         ADMIN OVERVIEW
    ======================================= -->
    <AdminOverviewFeature v-if="section === 'overview'" />


    <!-- ======================================
         ORGANIZATIONS
    ======================================= -->
    <AdminOrganizationsFeature v-else-if="section === 'organizations'" />


    <!-- ======================================
         LOAN MANAGEMENT
    ======================================= -->
    <AdminLoansFeature v-else-if="section === 'loans'" />


    <!-- ======================================
         APPROVAL QUEUES
    ======================================= -->
    <AdminQueuesFeature v-else-if="section === 'queues'" />


    <!-- CASHIER / ADMIN DEPOSIT TRANSACTIONS -->
    <AdminDepositFeature v-else-if="section === 'deposits'" />

    <!-- ======================================
         USERS AND ROLES
    ======================================= -->
    <AdminUsersFeature v-else-if="section === 'users'" />


    <!-- ======================================
         REPORTS AND ANALYTICS
    ======================================= -->
    <AdminReportsFeature v-else-if="section === 'reports'" />


    <!-- ======================================
         ANALYTICS - EARLY PAYERS
    ======================================= -->
    <AdminAnalyticsFeature v-else-if="section === 'analytics'" />


    <!-- ======================================
         SYSTEM SETTINGS
    ======================================= -->
    <AdminSettingsFeature v-else-if="section === 'settings'" />


    <!-- ======================================
         AUDIT LOG
    ======================================= -->
    <AdminAuditFeature v-else-if="section === 'audit'" />
  </section>
</template>


<style>
.early-trend-chart {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 12px;
  align-items: end;
  min-height: 190px;
  padding-top: 16px;
}

.early-trend-column {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  min-width: 0;
  height: 180px;
}

.early-trend-column strong,
.early-trend-column small {
  color: var(--muted, #697469);
  font-size: 12px;
}

.early-trend-track {
  display: flex;
  align-items: flex-end;
  width: 100%;
  max-width: 48px;
  height: 125px;
  overflow: hidden;
  border-radius: 7px 7px 0 0;
  border-bottom: 1px solid var(--border, #cfD6d2);
  background: repeating-linear-gradient(
    to top,
    transparent 0,
    transparent 30px,
    var(--border, #cfd6d2) 31px
  );
}

.early-trend-track span {
  display: block;
  width: 100%;
  min-height: 3px;
  border-radius: 6px 6px 0 0;
  background: #22b96f;
}

.early-days {
  color: #22b96f;
  font-weight: 700;
}

@media (max-width: 650px) {
  .early-trend-chart {
    gap: 7px;
  }

  .early-trend-column {
    height: 160px;
  }

  .early-trend-track {
    height: 105px;
  }
}
</style>
