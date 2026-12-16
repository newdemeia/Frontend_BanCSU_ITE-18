
<script setup lang="ts">
import {
  computed,
  ref,
  nextTick,
  onBeforeUnmount,
  provide,
} from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { Html5Qrcode } from 'html5-qrcode'
import { useBankStore } from '@/stores/bank'

import MemberMoneyFeature from '@/views/member/features/MemberMoneyFeature.vue'
import MemberHistoryFeature from '@/views/member/features/MemberHistoryFeature.vue'
import MemberQrFeature from '@/views/member/features/MemberQrFeature.vue'
import MemberScanFeature from '@/views/member/features/MemberScanFeature.vue'
import MemberLoanFeature from '@/views/member/features/MemberLoanFeature.vue'
import MemberProfileFeature from '@/views/member/features/MemberProfileFeature.vue'

const props = defineProps<{ page: string }>()

const bank = useBankStore()
const route = useRoute()
const router = useRouter()

const amount = ref('')

const recipient = ref(
  typeof route.query.recipient === 'string'
    ? route.query.recipient
    : '',
)

const note = ref('')
const pin = ref('')
const purpose = ref('School expenses')
const term = ref('12')
const fullName = ref(bank.currentUser?.fullName || '')
const email = ref(bank.currentUser?.email || '')
const message = ref('')
const error = ref('')
const scanMessage = ref('')
const scannerActive = ref(false)
const isStartingScanner = ref(false)

let scanner: Html5Qrcode | null = null

const titles: Record<string, string> = {
  transfer: 'Transfer funds',
  deposit: 'Deposit money',
  withdraw: 'Withdraw money',
  history: 'Transaction history',
  qr: 'My QR',
  scan: 'Scan QR',
  loan: 'Loan center',
  profile: 'My profile',
}

const pageTitle = computed(
  () => titles[props.page] || 'BanCSU',
)

// =========================================================
// TRANSFER, DEPOSIT, AND WITHDRAWAL
// =========================================================

function submitMoney() {
  message.value = ''
  error.value = ''

  const value = Math.round(Number(amount.value) * 100)

  if (!Number.isSafeInteger(value) || value <= 0) {
    error.value = 'Enter a valid amount greater than zero.'
    return
  }

  if (
    props.page === 'transfer' &&
    !recipient.value.trim()
  ) {
    error.value =
      'Enter a recipient account number, username, or email.'
    return
  }

  if (
    ['transfer', 'withdraw'].includes(props.page) &&
    !/^\d{6}$/.test(pin.value)
  ) {
    error.value = 'Enter your six-digit transaction PIN.'
    return
  }

  // -------------------------------------------------------
  // DEPOSIT
  // Deposit requests require admin/cashier approval.
  // -------------------------------------------------------

  if (props.page === 'deposit') {
    const success = bank.requestDeposit(
      value,
      note.value,
    )

    if (!success) {
      error.value =
        'Unable to submit your deposit request. Check your account status and try again.'
      return
    }

    message.value =
      'Deposit request submitted successfully. Your balance will update after admin approval.'
  }

// -------------------------------------------------------
// WITHDRAWAL
// Create a pending request; do not deduct the balance here.
// -------------------------------------------------------

else if (props.page === 'withdraw') {
  const success = bank.requestWithdrawal(
    value,
    note.value,
  )

  if (!success) {
    error.value =
      'Withdrawal request failed. Check your account status and available balance.'
    return
  }

  message.value =
    'Withdrawal request submitted successfully. Your balance will update after admin approval.'
}
  // -------------------------------------------------------
  // TRANSFER
  // Transfers are completed immediately by the store.
  // -------------------------------------------------------

  else if (props.page === 'transfer') {
    const description =
      `Transfer to ${recipient.value.trim()}`

    const success = bank.record(
      'Transfer',
      value,
      description,
      pin.value,
    )

    if (!success) {
      error.value =
        'Transfer failed. Check the recipient, PIN, and available balance.'
      return
    }

    message.value = 'Transfer completed successfully.'
  }

  else {
    error.value = 'Unsupported transaction type.'
    return
  }

  // Clear form fields only after a successful submission.
  amount.value = ''
  recipient.value = ''
  note.value = ''
  pin.value = ''
}

// =========================================================
// LOAN APPLICATION
// =========================================================

function applyLoan() {
  error.value = ''
  message.value = ''

  const value = Number(amount.value)

  if (!Number.isFinite(value) || value <= 0) {
    error.value = 'Enter a valid loan amount.'
    return
  }

  if (!Number.isInteger(Number(term.value)) || Number(term.value) <= 0) {
    error.value = 'Enter a valid loan term.'
    return
  }

  bank.applyLoan(
    value,
    purpose.value,
    Number(term.value),
  )

  message.value =
    'Loan application submitted for review.'

  amount.value = ''
}

// =========================================================
// PROFILE
// =========================================================

function saveProfile() {
  error.value = ''
  message.value = ''

  if (!fullName.value.trim() || !email.value.trim()) {
    error.value = 'Name and email are required.'
    return
  }

  bank.updateProfile(
    fullName.value.trim(),
    email.value.trim(),
  )

  message.value = 'Profile updated successfully.'
}

// =========================================================
// COPY ACCOUNT NUMBER
// =========================================================

async function copyAccount() {
  const accountNumber = bank.currentUser?.accountNumber

  if (!accountNumber) {
    message.value = ''
    error.value = 'Your account number is unavailable.'
    return
  }

  try {
    await navigator.clipboard.writeText(accountNumber)

    message.value =
      'Account number copied successfully.'

    error.value = ''
  } catch {
    message.value = ''

    error.value =
      'Unable to copy. Please copy your account number manually.'
  }
}

// =========================================================
// QR CODE
// =========================================================

const qrPayload = computed(() =>
  JSON.stringify({
    app: 'BanCSU',
    version: 1,
    accountNumber: bank.currentUser?.accountNumber,
    username: bank.currentUser?.username,
  }),
)

function saveQr() {
  const svg = document.querySelector(
    '#bancsu-own-qr svg',
  ) as SVGElement | null

  if (!svg) {
    error.value = 'QR code is not ready yet.'
    return
  }

  const source =
    new XMLSerializer().serializeToString(svg)

  const blob = new Blob([source], {
    type: 'image/svg+xml;charset=utf-8',
  })

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = 'bancsu-payment-qr.svg'
  link.click()

  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// =========================================================
// QR SCANNER
// =========================================================

async function startScanner() {
  if (isStartingScanner.value || scannerActive.value) {
    return
  }

  isStartingScanner.value = true
  scanMessage.value = 'Preparing camera...'

  await nextTick()

  const reader = document.getElementById(
    'bancsu-qr-reader',
  )

  if (!reader) {
    scanMessage.value =
      'Scanner area not found. Please leave this page and open Scan QR again.'

    isStartingScanner.value = false
    return
  }

  try {
    await stopScanner()

    scanMessage.value =
      'Requesting camera access. Please allow access if Chrome asks.'

    const qrScanner = new Html5Qrcode(
      'bancsu-qr-reader',
    )

    scanner = qrScanner

    await qrScanner.start(
      { facingMode: 'environment' },
      {
        fps: 10,
        qrbox: { width: 230, height: 230 },
        aspectRatio: 1,
      },
      (decodedText) => {
        void handleScannedCode(decodedText)
      },
      () => {
        // A QR code may not be detected in every video frame.
      },
    )

    scannerActive.value = true

    scanMessage.value =
      'Camera is active. Point it at a BanCSU account QR code.'

    error.value = ''
  } catch (err) {
    console.error('BanCSU QR camera error:', err)

    if (scanner) {
      try {
        if (scanner.isScanning) {
          await scanner.stop()
        }

        await scanner.clear()
      } catch (cleanupError) {
        console.warn(
          'Scanner cleanup:',
          cleanupError,
        )
      }
    }

    scanner = null
    scannerActive.value = false

    const details =
      err instanceof Error
        ? err.message
        : String(err)

    if (/permission|denied|notallowed/i.test(details)) {
      scanMessage.value =
        'Camera permission was denied. Click the icon beside the address bar, allow Camera access, then try again.'
    } else if (
      /notfound|no camera|devicesnotfound/i.test(details)
    ) {
      scanMessage.value =
        'No available camera was found. Connect or enable a camera, then try again.'
    } else if (
      /notreadable|could not start video source|trackstart/i.test(details)
    ) {
      scanMessage.value =
        'The camera may be in use by another application. Close other camera apps and try again.'
    } else {
      scanMessage.value =
        `Unable to start the camera (${details}). Check camera permission and try again.`
    }
  } finally {
    isStartingScanner.value = false
  }
}

async function stopScanner() {
  const currentScanner = scanner

  if (!currentScanner) {
    scannerActive.value = false
    return
  }

  try {
    if (currentScanner.isScanning) {
      await currentScanner.stop()
    }
  } catch (err) {
    console.warn(
      'Unable to stop camera cleanly:',
      err,
    )
  }

  try {
    await currentScanner.clear()
  } catch (err) {
    console.warn(
      'Unable to clear scanner:',
      err,
    )
  }

  if (scanner === currentScanner) {
    scanner = null
  }

  scannerActive.value = false
}

// =========================================================
// HANDLE SCANNED QR
// =========================================================

async function handleScannedCode(decoded: string) {
  let account = ''

  try {
    const data = JSON.parse(decoded)

    if (
      data?.app === 'BanCSU' &&
      data?.version === 1 &&
      typeof data.accountNumber === 'string'
    ) {
      account = data.accountNumber
    }
  } catch {
    // Also accept a QR containing only a numeric account number.
    if (/^\d{6,20}$/.test(decoded.trim())) {
      account = decoded.trim()
    }
  }

  if (!account) {
    scanMessage.value =
      'This is not a supported BanCSU account QR. Try scanning another code.'
    return
  }

  await stopScanner()

  scanMessage.value =
    'QR detected. Opening the transfer form...'

  await router.push({
    path: '/transfer',
    query: { recipient: account },
  })
}

// =========================================================
// CLEAN UP
// =========================================================

onBeforeUnmount(() => {
  void stopScanner()
})

// =========================================================
// PROVIDE SHARED BANKING FEATURE CONTEXT
// =========================================================

provide('bankingFeatureContext', {
  bank,
  page: computed(() => props.page),
  amount,
  recipient,
  note,
  pin,
  purpose,
  term,
  fullName,
  email,
  message,
  error,
  scanMessage,
  scannerActive,
  isStartingScanner,
  submitMoney,
  applyLoan,
  saveProfile,
  copyAccount,
  qrPayload,
  saveQr,
  startScanner,
  stopScanner,
  handleScannedCode,
})
</script>

<template>
  <section class="page">
    <div class="page-heading">
      <div>
        <span class="eyebrow">MEMBER SERVICES</span>

        <h1>{{ pageTitle }}</h1>

        <p class="muted">
          {{
            page === 'history'
              ? 'Review completed activity on your account.'
              : 'Securely manage your BanCSU account.'
          }}
        </p>
      </div>

      <RouterLink to="/home" class="btn ghost">
        ← Dashboard
      </RouterLink>
    </div>

    <div
      v-if="message"
      class="notice success"
      role="status"
    >
      ✓ {{ message }}
    </div>

    <div
      v-if="error"
      class="notice error"
      role="alert"
    >
      {{ error }}
    </div>

    <!-- TRANSFER, DEPOSIT AND WITHDRAWAL -->
    <MemberMoneyFeature
      v-if="['transfer', 'deposit', 'withdraw'].includes(page)"
    />

    <!-- TRANSACTION HISTORY -->
    <MemberHistoryFeature
      v-else-if="page === 'history'"
    />

    <!-- MY QR -->
    <MemberQrFeature
      v-else-if="page === 'qr'"
    />

    <!-- SCAN QR -->
    <MemberScanFeature
      v-else-if="page === 'scan'"
    />

    <!-- LOAN -->
    <MemberLoanFeature
      v-else-if="page === 'loan'"
    />

    <!-- PROFILE -->
    <MemberProfileFeature
      v-else-if="page === 'profile'"
    />
  </section>
</template>
