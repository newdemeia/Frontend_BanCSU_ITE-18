```vue
<script setup lang="ts">
import { computed, inject, onMounted, ref } from 'vue'

const { bank, decide } = inject<any>('adminFeatureContext')!

const API_URL = 'http://localhost:3001'

const message = ref('')
const error = ref('')
const loading = ref(false)

type ServerUser = {
  id: number
  fullName: string
  username: string
  email: string
  role: string
  status: string
  accountNumber?: string
  [key: string]: any
}

// Load users saved in JSON Server into the Pinia store.
async function loadRegisteredUsers() {
  loading.value = true
  error.value = ''

  try {
    const response = await fetch(`${API_URL}/users`)

    if (!response.ok) {
      throw new Error('Unable to load registered users.')
    }

    const serverUsers: ServerUser[] = await response.json()
    const localUsers = [...bank.users]

    const mergedUsers = [...localUsers]

    for (const serverUser of serverUsers) {
      if (serverUser.role !== 'member') {
        continue
      }

      const email = String(serverUser.email ?? '').toLowerCase()

      // Match by email first to avoid creating duplicate accounts.
      const existingIndex = mergedUsers.findIndex(
        (user: any) =>
          String(user.email ?? '').toLowerCase() === email,
      )

      if (existingIndex !== -1) {
        const existingUser = mergedUsers[existingIndex]

        mergedUsers[existingIndex] = {
          ...existingUser,
          ...serverUser,
          id: existingUser.id,
          serverId: serverUser.id,
        } as any

        continue
      }

      // Protect local users if a server ID conflicts with theirs.
      const conflictingId = mergedUsers.some(
        (user: any) => user.id === serverUser.id,
      )

      const localId = conflictingId
        ? -Math.abs(Number(serverUser.id))
        : Number(serverUser.id)

      mergedUsers.push({
        ...serverUser,
        id: localId,
        serverId: Number(serverUser.id),
      } as any)
    }

    bank.users = mergedUsers
  } catch (err) {
    console.error('Failed to load registered users:', err)
    error.value =
      'Could not load registrations from JSON Server. Make sure the backend is running on port 3001.'
  } finally {
    loading.value = false
  }
}

onMounted(loadRegisteredUsers)

const pendingMembers = computed(() =>
  bank.users
    .filter(
      (user: any) =>
        user.role === 'member' &&
        String(user.status ?? '').toLowerCase() === 'pending',
    )
    .slice()
    .sort((a: any, b: any) => a.id - b.id),
)

async function decideMember(
  userId: number,
  decision: 'Approved' | 'Rejected',
) {
  message.value = ''
  error.value = ''

  const member = bank.users.find(
    (user: any) => user.id === userId,
  )

  if (!member) {
    error.value = 'Member account not found. Refresh the registrations.'
    return
  }

  const serverId = Number(member.serverId ?? member.id)

  try {
    // Update the saved database record first.
    const response = await fetch(`${API_URL}/users/${serverId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        status:
          decision === 'Approved' ? 'active' : 'rejected',
      }),
    })

    if (!response.ok) {
      throw new Error('The database could not update this member.')
    }

    // Update the Pinia store using your existing approval action.
    const success = bank.adminDecision(
      'users',
      userId,
      decision,
    )

    if (!success) {
      // Restore the database to pending if the store rejects the action.
      await fetch(`${API_URL}/users/${serverId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: 'pending' }),
      })

      error.value =
        'The database was reached, but the store could not process the approval. Check the admin session and bank.ts.'
      await loadRegisteredUsers()
      return
    }

    message.value =
      decision === 'Approved'
        ? 'Member account approved. The member can now log in.'
        : 'Member registration rejected.'
  } catch (err) {
    console.error('Member approval failed:', err)
    error.value =
      'Could not update the registration. Check JSON Server and try again.'
    await loadRegisteredUsers()
  }
}
</script>

<template>
  <div class="space-y-6">
    <!-- FEEDBACK -->
    <div
      v-if="message"
      class="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800"
      role="status"
    >
      {{ message }}
    </div>

    <div
      v-if="error"
      class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
      role="alert"
    >
      {{ error }}
    </div>

    <!-- PERSONAL MEMBER APPROVALS -->
    <section class="card">
      <div class="section-heading">
        <div>
          <h2>Personal Member Registrations</h2>
          <p class="mt-1 text-sm text-gray-500">
            Review and approve new personal accounts before
            allowing members to log in.
          </p>
        </div>

        <div class="flex items-center gap-3">
          <span class="pill">
            {{ pendingMembers.length }} pending
          </span>

          <button
            type="button"
            class="btn small"
            :disabled="loading"
            @click="loadRegisteredUsers"
          >
            {{ loading ? 'Refreshing...' : 'Refresh' }}
          </button>
        </div>
      </div>

      <div
        v-if="loading && pendingMembers.length === 0"
        class="empty-state"
      >
        Loading registrations...
      </div>

      <div
        v-for="member in pendingMembers"
        :key="member.id"
        class="admin-row"
      >
        <div class="row-main">
          <strong>{{ member.fullName }}</strong>
          <small>
            {{ member.username }} · {{ member.email }}
          </small>
          <small>
            Account: {{ member.accountNumber || 'Not assigned' }}
          </small>
        </div>

        <span class="status pending">
          Pending
        </span>

        <div class="row-actions">
          <button
            type="button"
            class="btn small primary"
            @click="decideMember(member.id, 'Approved')"
          >
            Approve
          </button>

          <button
            type="button"
            class="btn small danger"
            @click="decideMember(member.id, 'Rejected')"
          >
            Reject
          </button>
        </div>
      </div>

      <div
        v-if="!loading && pendingMembers.length === 0 && !error"
        class="empty-state"
      >
        No pending personal member registrations.
      </div>
    </section>

    <!-- ORGANIZATION APPROVALS -->
    <section class="card">
      <div class="section-heading">
        <div>
          <h2>Organization Registrations</h2>
          <p class="mt-1 text-sm text-gray-500">
            Review and approve newly registered organizations.
          </p>
        </div>

        <span class="pill">
          {{ bank.organizations.length }} total
        </span>
      </div>

      <div
        v-for="org in bank.organizations"
        :key="org.id"
        class="admin-row"
      >
        <div class="row-main">
          <strong>{{ org.name }}</strong>
          <small>
            {{ org.representative }} · {{ org.email }}
          </small>
        </div>

        <span
          class="status"
          :class="String(org.status).toLowerCase()"
        >
          {{ org.status }}
        </span>

        <div
          v-if="String(org.status).toLowerCase() === 'pending'"
          class="row-actions"
        >
          <button
            type="button"
            class="btn small primary"
            @click="decide('organizations', org.id, 'Approved')"
          >
            Approve
          </button>

          <button
            type="button"
            class="btn small danger"
            @click="decide('organizations', org.id, 'Rejected')"
          >
            Reject
          </button>
        </div>
      </div>

      <div
        v-if="!bank.organizations.length"
        class="empty-state"
      >
        No organization registrations.
      </div>
    </section>
  </div>
</template>
```
