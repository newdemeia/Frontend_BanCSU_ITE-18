
import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'

type Role = 'member' | 'organization' | 'admin'

export type User = {
  id: number
  fullName: string
  username: string
  email: string
  role: Role
  status: string
  balance: number
  accountNumber: string
  accountType: string
  organizationName?: string
}

type Transaction = {
  id: number
  type: string
  description: string
  amount: number
  status: string
  date: string
  userId: number
  reference?: string
  relatedUserId?: number
}

type Loan = {
  id: number
  userId: number
  applicant: string
  principal: number
  paid: number
  purpose: string
  termMonths: number
  status: string
  date: string
  dueDate?: string
  paidDate?: string
  interestRate?: number
}

type Org = {
  id: number
  name: string
  representative: string
  status: string
  email: string
}

type Request = {
  id: number
  type: string
  user: string
  amount: number
  status: string
  date: string
  userId?: number
  note?: string
}

type ApprovalCollection =
  | 'users'
  | 'loans'
  | 'organizations'
  | 'requests'

type LoginResult =
  | 'otp-required'
  | 'success'
  | 'invalid'
  | 'locked'
  | 'role-mismatch'
  | 'otp-invalid'

const seedUsers: User[] = [
  {
    id: 1,
    fullName: 'Wonwoo Jeon',
    username: 'wonwoo.jeon',
    email: 'wonwoo@example.com',
    role: 'member',
    status: 'active',
    balance: 4525000,
    accountNumber: '10004821',
    accountType: 'Savings',
  },
  {
    id: 2,
    fullName: 'BanCSU Administrator',
    username: 'admin',
    email: 'admin@bancsu.local',
    role: 'admin',
    status: 'active',
    balance: 0,
    accountNumber: 'ADMIN',
    accountType: 'Admin',
  },
]

function read<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key)
    return value ? (JSON.parse(value) as T) : fallback
  } catch {
    return fallback
  }
}

function dateString(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function addMonths(dateValue: string, months: number): string {
  const date = new Date(`${dateValue}T12:00:00`)

  if (Number.isNaN(date.getTime())) return ''

  const originalDay = date.getDate()

  date.setDate(1)
  date.setMonth(date.getMonth() + months)

  const lastDay = new Date(
    date.getFullYear(),
    date.getMonth() + 1,
    0,
  ).getDate()

  date.setDate(Math.min(originalDay, lastDay))

  return dateString(date)
}

export const useBankStore = defineStore('bank', () => {
  // DATA
  // All stored monetary amounts are in centavos.
  // Example: PHP 100.00 = 10000 centavos.

  const users = ref<User[]>(
    read('bancsu-users', seedUsers),
  )

  const transactions = ref<Transaction[]>(
    read('bancsu-transactions', [
      {
        id: 1,
        userId: 1,
        type: 'Deposit',
        description: 'Initial deposit',
        amount: 4525000,
        status: 'Completed',
        date: new Date().toISOString(),
        reference: 'BCS-INIT-0001',
      },
    ]),
  )

  const loans = ref<Loan[]>(
    read('bancsu-loans', [
      {
        id: 1,
        userId: 1,
        applicant: 'Wonwoo Jeon',
        principal: 1500000,
        paid: 300000,
        purpose: 'School expenses',
        termMonths: 12,
        status: 'Pending',
        date: dateString(new Date()),
        dueDate: '2027-11-24',
        interestRate: 3.5,
      },
    ]),
  )

  const organizations = ref<Org[]>(
    read('bancsu-organizations', [
      {
        id: 1,
        name: 'CSU Student Organization',
        representative: 'Maria Santos',
        status: 'Pending',
        email: 'csu.org@example.com',
      },
    ]),
  )

  const requests = ref<Request[]>(
    read('bancsu-requests', [
      {
        id: 1,
        type: 'Deposit',
        user: 'Wonwoo Jeon',
        amount: 25000,
        status: 'Pending',
        date: dateString(new Date()),
        userId: 1,
      },
      {
        id: 2,
        type: 'Withdrawal',
        user: 'Wonwoo Jeon',
        amount: 10000,
        status: 'Pending',
        date: dateString(new Date()),
        userId: 1,
      },
    ]),
  )

  const currentUserId = ref<number | null>(
    read<number | null>('bancsu-current-user', null),
  )

  const pendingLoginId = ref<number | null>(null)
  const authError = ref('')

  // COMPUTED VALUES

  const currentUser = computed(
    () =>
      users.value.find(
        (user) => user.id === currentUserId.value,
      ) ?? null,
  )

  const isAdmin = computed(
    () =>
      currentUser.value?.role === 'admin' &&
      currentUser.value.status === 'active',
  )

  const isOrganization = computed(
    () => currentUser.value?.role === 'organization',
  )

  const myTransactions = computed(() =>
    transactions.value
      .filter(
        (transaction) =>
          transaction.userId === currentUserId.value,
      )
      .slice()
      .sort((a, b) => b.id - a.id),
  )

  const money = (centavos: number) =>
    new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
    }).format(centavos / 100)

  // SAVE DATA

  function persist() {
    try {
      localStorage.setItem(
        'bancsu-users',
        JSON.stringify(users.value),
      )

      localStorage.setItem(
        'bancsu-transactions',
        JSON.stringify(transactions.value),
      )

      localStorage.setItem(
        'bancsu-loans',
        JSON.stringify(loans.value),
      )

      localStorage.setItem(
        'bancsu-organizations',
        JSON.stringify(organizations.value),
      )

      localStorage.setItem(
        'bancsu-requests',
        JSON.stringify(requests.value),
      )

      localStorage.setItem(
        'bancsu-current-user',
        JSON.stringify(currentUserId.value),
      )
    } catch (error) {
      console.error('Unable to save BanCSU data:', error)
    }
  }

  watch(
    [
      users,
      transactions,
      loans,
      organizations,
      requests,
      currentUserId,
    ],
    persist,
    { deep: true },
  )

  // REPAIR EXISTING LOAN RECORDS

  function repairLoanDates() {
    let changed = false

    for (const loan of loans.value) {
      const borrower = users.value.find(
        (user) => user.id === loan.userId,
      )

      if (borrower) {
        const expectedName =
          borrower.role === 'organization'
            ? borrower.organizationName || borrower.fullName
            : borrower.fullName

        if (
          !loan.applicant ||
          loan.applicant === 'Unknown borrower'
        ) {
          loan.applicant = expectedName
          changed = true
        }
      }

      if (
        !loan.date &&
        Number.isFinite(loan.termMonths) &&
        loan.termMonths > 0
      ) {
        loan.date = dateString(new Date())
        changed = true
      }

      if (
        !loan.dueDate &&
        loan.date &&
        Number.isInteger(loan.termMonths) &&
        loan.termMonths > 0
      ) {
        const derivedDueDate = addMonths(
          loan.date,
          loan.termMonths,
        )

        if (derivedDueDate) {
          loan.dueDate = derivedDueDate
          changed = true
        }
      }
    }

    if (changed) persist()
  }

  repairLoanDates()

  // LOGIN
  // Demo OTP: 123456

  const lockKey = (username: string) =>
    `bancsu-lock-${username.trim().toLowerCase()}`

  function login(
    username: string,
    password: string,
    expectedRole: Role = 'member',
    otp?: string,
  ): LoginResult {
    authError.value = ''

    const key = lockKey(username)

    const lock = read<{ failures: number; until: number }>(
      key,
      { failures: 0, until: 0 },
    )

    if (lock.until > Date.now()) {
      authError.value =
        'Too many attempts. Try again in 15 minutes.'
      return 'locked'
    }

    const normalizedUsername = username.trim().toLowerCase()

    const user = users.value.find(
      (item) =>
        item.username.toLowerCase() === normalizedUsername ||
        item.email.toLowerCase() === normalizedUsername,
    )

    if (!user) {
      authError.value =
        'Account not found. Check your login details.'
      return 'invalid'
    }

    if (
      user.status.toLowerCase() === 'pending'
    ) {
      authError.value =
        'Your account is awaiting administrator approval.'
      return 'invalid'
    }

    if (
      user.status.toLowerCase() === 'rejected'
    ) {
      authError.value =
        'Your registration was rejected. Please contact the administrator.'
      return 'invalid'
    }

    if (user.status !== 'active') {
      authError.value =
        'This account is not active. Please contact the administrator.'
      return 'invalid'
    }

    const storedPassword = localStorage.getItem(
      `bancsu-password-${user.id}`,
    )

    const expectedPassword =
      user.role === 'admin'
        ? 'admin123'
        : storedPassword || 'password'

    if (password !== expectedPassword) {
      const failures = lock.failures + 1

      localStorage.setItem(
        key,
        JSON.stringify({
          failures,
          until:
            failures >= 5
              ? Date.now() + 15 * 60 * 1000
              : 0,
        }),
      )

      authError.value =
        failures >= 5
          ? 'Too many attempts. Try again in 15 minutes.'
          : `Invalid credentials. ${
              5 - failures
            } attempt(s) remaining.`

      return failures >= 5 ? 'locked' : 'invalid'
    }

    if (user.role !== expectedRole) {
      authError.value =
        'This account does not match the selected account type.'
      return 'role-mismatch'
    }

    if (otp === undefined) {
      pendingLoginId.value = user.id
      return 'otp-required'
    }

    if (otp !== '123456') {
      authError.value = 'Incorrect OTP. Use 123456.'
      return 'otp-invalid'
    }

    pendingLoginId.value = null
    localStorage.removeItem(key)

    currentUserId.value = user.id

    persist()
    return 'success'
  }

  function logout() {
    currentUserId.value = null
    pendingLoginId.value = null
    authError.value = ''
    persist()
  }


  // REGISTRATION
  // New member and organization accounts require admin approval.

  async function register(
    fullName: string,
    username: string,
    email: string,
    password: string,
    role: 'member' | 'organization' = 'member',
    organizationName = '',
  ): Promise<boolean> {
    authError.value = ''

    const cleanName = fullName.trim()
    const cleanUsername = username.trim()
    const cleanEmail = email.trim().toLowerCase()
    const cleanOrganizationName = organizationName.trim()

    if (!cleanName || !cleanUsername || !cleanEmail || !password.trim()) {
      authError.value = 'Please complete all required fields.'
      return false
    }

    if (password.length < 6) {
      authError.value = 'Password must contain at least 6 characters.'
      return false
    }

    if (role === 'organization' && !cleanOrganizationName) {
      authError.value = 'Enter your organization name.'
      return false
    }

    try {
      // Read the server's current user records.
      const response = await fetch('http://localhost:3001/users')

      if (!response.ok) {
        throw new Error('Cannot connect to JSON Server. Check port 3001.')
      }

      const serverUsers: User[] = await response.json()

      // Check server and local accounts without duplicate ID checks.
      const duplicate = serverUsers.some(
        (user) =>
          user.username.toLowerCase() === cleanUsername.toLowerCase() ||
          user.email.toLowerCase() === cleanEmail,
      )

      if (duplicate) {
        authError.value = 'That username or email is already registered.'
        return false
      }

      const newUser = {
        fullName: cleanName,
        username: cleanUsername,
        email: cleanEmail,
        role,
        status: 'pending',
        balance: 0,
        accountNumber: '',
        accountType: role === 'organization' ? 'Organization' : 'Savings',
        ...(role === 'organization'
          ? { organizationName: cleanOrganizationName }
          : {}),
      }

      // Create the user record on JSON Server.
      const createResponse = await fetch('http://localhost:3001/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newUser),
      })

      if (!createResponse.ok) {
        throw new Error('JSON Server could not create the account.')
      }

      const savedUser: User = await createResponse.json()

      // Save the account number to the server.
      savedUser.accountNumber = String(
        10000000 + Number(savedUser.id) * 173,
      )

      const updateResponse = await fetch(
        `http://localhost:3001/users/${savedUser.id}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            accountNumber: savedUser.accountNumber,
          }),
        },
      )

      if (!updateResponse.ok) {
        throw new Error(
          'Account created, but saving its account number failed.',
        )
      }

      // Add the user to Pinia immediately so the admin UI can see it.
      const localIndex = users.value.findIndex(
        (user) => user.id === savedUser.id,
      )

      if (localIndex === -1) {
        users.value.push(savedUser)
      } else {
        users.value[localIndex] = savedUser
      }

      // Keep compatibility with the existing local login implementation.
      localStorage.setItem(
        `bancsu-password-${savedUser.id}`,
        password,
      )

      // Save organization information when applicable.
      if (role === 'organization') {
        const organization = {
          id: savedUser.id,
          name: cleanOrganizationName,
          representative: cleanName,
          status: 'Pending',
          email: cleanEmail,
        }

        const orgResponse = await fetch(
          'http://localhost:3001/organizations',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(organization),
          },
        )

        if (!orgResponse.ok) {
          throw new Error(
            'User created, but saving the organization failed.',
          )
        }

        const exists = organizations.value.some(
          (item) => item.id === organization.id,
        )

        if (!exists) {
          organizations.value.unshift(organization)
        }
      }

      persist()
      authError.value = ''
      return true
    } catch (error) {
      console.error('Registration error:', error)

      authError.value =
        error instanceof Error
          ? error.message
          : 'Registration failed. Please try again.'

      return false
    }
  }

  // TRANSACTION PIN
  // Demo PIN: 123456

  function verifyPin(pin: string): boolean {
    const savedPin = localStorage.getItem(
      `bancsu-pin-${currentUserId.value}`,
    )

    return pin === (savedPin || '123456')
  }


  // DEPOSITS, WITHDRAWALS, AND TRANSFERS
  // Amounts must be in centavos.

  function record(
    type: string,
    amount: number,
    description: string,
    pin?: string,
  ): boolean {
    const sender = currentUser.value

    if (
      !sender ||
      !['member', 'organization'].includes(sender.role) ||
      sender.status !== 'active' ||
      !Number.isSafeInteger(amount) ||
      amount <= 0
    ) {
      return false
    }

    // Cash withdrawals must use an admin-approved request.
    if (type === 'Withdrawal') {
      authError.value =
        'Please submit a withdrawal request for admin approval.'
      return false
    }

    if (
      type === 'Transfer' &&
      !verifyPin(pin || '')
    ) {
      authError.value = 'Incorrect transaction PIN.'
      return false
    }

    if (
      type === 'Transfer' &&
      sender.balance < amount
    ) {
      authError.value = 'Insufficient balance.'
      return false
    }

    if (type === 'Transfer') {
      const targetText = description
        .replace(/^Transfer to\s*/i, '')
        .trim()
        .toLowerCase()

      const recipient = users.value.find(
        (user) =>
          (
            user.accountNumber.toLowerCase() === targetText ||
            user.username.toLowerCase() === targetText ||
            user.email.toLowerCase() === targetText
          ) &&
          user.id !== sender.id &&
          user.role !== 'admin' &&
          user.status === 'active',
      )

      if (!recipient) {
        authError.value = 'Recipient account was not found.'
        return false
      }

      sender.balance -= amount
      recipient.balance += amount

      const reference =
        `BCS-${Date.now().toString(36).toUpperCase()}`

      transactions.value.unshift({
        id: Date.now(),
        userId: sender.id,
        type: 'Transfer',
        description: `Transfer to ${recipient.fullName}`,
        amount,
        status: 'Completed',
        date: new Date().toISOString(),
        reference,
        relatedUserId: recipient.id,
      })

      transactions.value.unshift({
        id: Date.now() + 1,
        userId: recipient.id,
        type: 'Transfer received',
        description: `Transfer from ${sender.fullName}`,
        amount,
        status: 'Completed',
        date: new Date().toISOString(),
        reference,
        relatedUserId: sender.id,
      })

      authError.value = ''
      persist()
      return true
    }

    if (type === 'Deposit') {
      // Cash deposits should use requestDeposit().
      // This direct operation is retained for existing workflows.
      sender.balance += amount
    } else {
      return false
    }

    transactions.value.unshift({
      id: Date.now(),
      userId: sender.id,
      type,
      description,
      amount,
      status: 'Completed',
      date: new Date().toISOString(),
      reference:
        `BCS-${Date.now().toString(36).toUpperCase()}`,
    })

    authError.value = ''
    persist()
    return true
  }

  // MEMBER/ORGANIZATION CASH DEPOSIT REQUESTS

  function requestDeposit(
    amount: number,
    note = '',
  ): boolean {
    const user = currentUser.value

    if (
      !user ||
      !['member', 'organization'].includes(user.role) ||
      user.status !== 'active'
    ) {
      authError.value = 'Your account cannot request a deposit.'
      return false
    }

    if (!Number.isSafeInteger(amount) || amount <= 0) {
      authError.value = 'Enter a valid deposit amount.'
      return false
    }

    requests.value.unshift({
      id:
        Math.max(0, ...requests.value.map((item) => item.id)) + 1,
      type: 'Deposit',
      user:
        user.role === 'organization'
          ? user.organizationName || user.fullName
          : user.fullName,
      amount,
      status: 'Pending',
      date: new Date().toISOString(),
      userId: user.id,
      note: note.trim(),
    })

    authError.value = ''
    persist()
    return true
  }

  // MEMBER/ORGANIZATION CASH WITHDRAWAL REQUESTS
  // The balance is NOT deducted until admin approval.

  function requestWithdrawal(
    amount: number,
    description = 'Withdrawal request',
  ): boolean {
    const user = currentUser.value

    if (!user) {
      authError.value = 'Please log in to continue.'
      return false
    }

    if (
      !['member', 'organization'].includes(user.role) ||
      user.status !== 'active'
    ) {
      authError.value =
        'Your account cannot request a withdrawal.'
      return false
    }

    if (!Number.isSafeInteger(amount) || amount <= 0) {
      authError.value = 'Enter a valid withdrawal amount.'
      return false
    }

    if (user.balance < amount) {
      authError.value = 'Insufficient balance.'
      return false
    }

    const hasPendingWithdrawal = requests.value.some(
      (request) =>
        request.userId === user.id &&
        request.type === 'Withdrawal' &&
        request.status.toLowerCase() === 'pending',
    )

    if (hasPendingWithdrawal) {
      authError.value =
        'You already have a pending withdrawal request.'
      return false
    }

    requests.value.unshift({
      id:
        Math.max(0, ...requests.value.map((item) => item.id)) + 1,
      userId: user.id,
      user:
        user.role === 'organization'
          ? user.organizationName || user.fullName
          : user.fullName,
      type: 'Withdrawal',
      amount,
      status: 'Pending',
      date: new Date().toISOString(),
      note: description.trim(),
    })

    authError.value = ''
    persist()
    return true
  }

  // ADMIN/CASHIER POSTS A VERIFIED DEPOSIT

  function adminDeposit(
    userId: number,
    amount: number,
    note = '',
  ): boolean {
    if (
      !isAdmin.value ||
      !Number.isSafeInteger(amount) ||
      amount <= 0
    ) {
      return false
    }

    const user = users.value.find(
      (item) =>
        item.id === userId &&
        ['member', 'organization'].includes(item.role) &&
        item.status === 'active',
    )

    if (!user) return false

    user.balance += amount

    const reference =
      `BCS-DEP-${Date.now().toString(36).toUpperCase()}`

    transactions.value.unshift({
      id: Date.now(),
      userId: user.id,
      type: 'Deposit',
      description: `Cashier deposit${
        note.trim() ? ` - ${note.trim()}` : ''
      }`,
      amount,
      status: 'Completed',
      date: new Date().toISOString(),
      reference,
    })

    persist()
    return true
  }

  // APPLY FOR A LOAN
  // Input is PHP; storage is centavos.

  function applyLoan(
    amount: number,
    purpose: string,
    termMonths: number,
  ): void {
    const user = currentUser.value

    if (
      !user ||
      !['member', 'organization'].includes(user.role) ||
      user.status !== 'active' ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !Number.isInteger(termMonths) ||
      termMonths <= 0 ||
      !purpose.trim()
    ) {
      authError.value = 'Check your loan application details.'
      return
    }

    const applicationDate = dateString(new Date())
    const dueDate = addMonths(applicationDate, termMonths)

    const applicant =
      user.role === 'organization'
        ? user.organizationName || user.fullName
        : user.fullName

    loans.value.unshift({
      id: Math.max(0, ...loans.value.map((loan) => loan.id)) + 1,
      userId: user.id,
      applicant,
      principal: Math.round(amount * 100),
      paid: 0,
      purpose: purpose.trim(),
      termMonths,
      status: 'Pending',
      date: applicationDate,
      dueDate,
      interestRate: 3.5,
    })

    authError.value = ''
    persist()
  }

  // REPAY A LOAN
  // Amount is in centavos; this version tracks principal only.

  function repayLoan(
    loanId: number,
    amount: number,
    pin: string,
  ): boolean {
    const user = currentUser.value

    const loan = loans.value.find(
      (item) =>
        item.id === loanId &&
        item.userId === user?.id,
    )

    if (
      !user ||
      user.status !== 'active' ||
      !loan ||
      !['Approved', 'Active'].includes(loan.status)
    ) {
      authError.value = 'This loan cannot be repaid.'
      return false
    }

    if (
      !Number.isSafeInteger(amount) ||
      amount <= 0 ||
      !verifyPin(pin)
    ) {
      authError.value =
        'Enter a valid amount and transaction PIN.'
      return false
    }

    const outstanding = Math.max(
      0,
      loan.principal - loan.paid,
    )

    if (
      outstanding <= 0 ||
      amount > outstanding ||
      amount > user.balance
    ) {
      authError.value =
        'Check your outstanding loan amount and available balance.'
      return false
    }

    const now = new Date()
    const paymentDate = dateString(now)

    user.balance -= amount
    loan.paid += amount

    if (loan.paid >= loan.principal) {
      loan.paid = loan.principal
      loan.paidDate = paymentDate

      const due = loan.dueDate
        ? new Date(`${loan.dueDate}T00:00:00`)
        : null

      const paid = new Date(`${paymentDate}T00:00:00`)

      loan.status =
        due && paid.getTime() < due.getTime()
          ? 'Paid Early'
          : 'Paid'
    } else {
      loan.status = 'Active'
    }

    transactions.value.unshift({
      id: Date.now(),
      userId: user.id,
      type: 'Loan Repayment',
      description: `Loan repayment - ${loan.purpose}`,
      amount,
      status: 'Completed',
      date: now.toISOString(),
      reference:
        `BCS-LOAN-${Date.now().toString(36).toUpperCase()}`,
    })

    authError.value = ''
    persist()
    return true
  }

  // ADMIN APPROVALS
  // Only an active administrator can approve or reject records.

  function adminDecision(
    collection: ApprovalCollection,
    id: number,
    status: string,
  ): boolean {
    if (!isAdmin.value) return false

    if (
      status !== 'Approved' &&
      status !== 'Rejected'
    ) {
      return false
    }

    // MEMBER ACCOUNT APPROVALS

    if (collection === 'users') {
      const user = users.value.find(
        (entry) =>
          entry.id === id &&
          entry.role === 'member',
      )

      if (
        !user ||
        user.status.toLowerCase() !== 'pending'
      ) {
        return false
      }

      user.status =
        status === 'Approved' ? 'active' : 'rejected'

      persist()
      return true
    }

    // ORGANIZATION APPROVALS

    if (collection === 'organizations') {
      const organization = organizations.value.find(
        (entry) => entry.id === id,
      )

      const user = users.value.find(
        (entry) =>
          entry.id === id &&
          entry.role === 'organization',
      )

      if (
        !organization ||
        organization.status.toLowerCase() !== 'pending' ||
        !user ||
        user.status.toLowerCase() !== 'pending'
      ) {
        return false
      }

      organization.status = status

      user.status =
        status === 'Approved' ? 'active' : 'rejected'

      persist()
      return true
    }

    // LOAN APPROVALS

    if (collection === 'loans') {
      const loan = loans.value.find(
        (entry) => entry.id === id,
      )

      if (
        !loan ||
        loan.status.toLowerCase() !== 'pending'
      ) {
        return false
      }

      if (status === 'Approved') {
        const borrower = users.value.find(
          (user) => user.id === loan.userId,
        )

        if (
          !borrower ||
          borrower.status !== 'active' ||
          !['member', 'organization'].includes(
            borrower.role,
          )
        ) {
          return false
        }

        borrower.balance += loan.principal
        loan.status = 'Approved'

        transactions.value.unshift({
          id: Date.now(),
          userId: borrower.id,
          type: 'Loan Disbursement',
          description: `Approved loan - ${loan.purpose}`,
          amount: loan.principal,
          status: 'Completed',
          date: new Date().toISOString(),
          reference: `BCS-LOAN-${loan.id}`,
        })
      } else {
        loan.status = 'Rejected'
      }

      persist()
      return true
    }

    // DEPOSIT AND WITHDRAWAL REQUESTS

    if (collection === 'requests') {
      const request = requests.value.find(
        (entry) => entry.id === id,
      )

      if (
        !request ||
        request.status.toLowerCase() !== 'pending'
      ) {
        return false
      }

      const user = users.value.find(
        (entry) => entry.id === request.userId,
      )

      if (
        !Number.isSafeInteger(request.amount) ||
        request.amount <= 0
      ) {
        return false
      }

      if (
        status === 'Approved' &&
        (
          !user ||
          user.status !== 'active' ||
          !['member', 'organization'].includes(user.role)
        )
      ) {
        return false
      }

      // Check the balance again at approval time.
      if (
        status === 'Approved' &&
        request.type === 'Withdrawal' &&
        user &&
        user.balance < request.amount
      ) {
        return false
      }

      if (status === 'Approved') {
        if (user && request.type === 'Deposit') {
          user.balance += request.amount

          transactions.value.unshift({
            id: Date.now(),
            userId: user.id,
            type: 'Deposit',
            description: 'Cash deposit approved by cashier/admin',
            amount: request.amount,
            status: 'Completed',
            date: new Date().toISOString(),
            reference:
              `BCS-DEP-${Date.now().toString(36).toUpperCase()}`,
          })
        } else if (
          user &&
          request.type === 'Withdrawal'
        ) {
          user.balance -= request.amount

          transactions.value.unshift({
            id: Date.now(),
            userId: user.id,
            type: 'Withdrawal',
            description:
              request.note?.trim() ||
              'Withdrawal approved by admin',
            amount: request.amount,
            status: 'Completed',
            date: new Date().toISOString(),
            reference:
              `BCS-WDR-${Date.now().toString(36).toUpperCase()}`,
          })
        } else {
          return false
        }

        request.status = 'Approved'
      } else {
        request.status = 'Rejected'
      }

      persist()
      return true
    }

    return false
  }

  // DELETE A LOAN (ADMIN ONLY)

  function deleteLoan(loanId: number): boolean {
    if (!isAdmin.value) return false

    const index = loans.value.findIndex(
      (loan) => loan.id === loanId,
    )

    if (index === -1) return false

    loans.value.splice(index, 1)

    persist()
    return true
  }

  // PROFILE

  function updateProfile(
    fullName: string,
    email: string,
  ): void {
    const user = currentUser.value

    if (!user) return

    const cleanName = fullName.trim()
    const cleanEmail = email.trim().toLowerCase()

    if (!cleanName || !cleanEmail) {
      authError.value = 'Name and email are required.'
      return
    }

    const emailTaken = users.value.some(
      (entry) =>
        entry.id !== user.id &&
        entry.email.toLowerCase() === cleanEmail,
    )

    if (emailTaken) {
      authError.value = 'That email is already in use.'
      return
    }

    user.fullName = cleanName
    user.email = cleanEmail

    for (const loan of loans.value) {
      if (loan.userId === user.id) {
        loan.applicant =
          user.role === 'organization'
            ? user.organizationName || user.fullName
            : user.fullName
      }
    }

    for (const organization of organizations.value) {
      if (
        organization.id === user.id &&
        user.role === 'organization'
      ) {
        organization.representative = cleanName
        organization.email = cleanEmail
      }
    }

    authError.value = ''
    persist()
  }

  // EXPOSE STORE STATE AND ACTIONS

  return {
    users,
    transactions,
    loans,
    organizations,
    requests,

    currentUser,
    currentUserId,
    pendingLoginId,

    isAdmin,
    isOrganization,
    myTransactions,

    money,
    login,
    logout,
    register,

    record,
    requestDeposit,
    requestWithdrawal,
    adminDeposit,
    applyLoan,
    repayLoan,
    adminDecision,
    deleteLoan,

    updateProfile,
    verifyPin,

    authError,
  }
})
