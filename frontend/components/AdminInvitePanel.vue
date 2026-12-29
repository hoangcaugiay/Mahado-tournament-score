<template>
  <div class="space-y-6">
    <!-- Dismissible credential banner after auto-creating a new admin account -->
    <Transition name="dropdown-pop">
      <div
        v-if="createdCredential"
        class="mahado-card overflow-hidden border-win/40 bg-win/10 p-4 sm:p-5"
        role="status"
        aria-live="polite"
      >
        <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div class="min-w-0 flex-1 space-y-2">
            <div class="flex items-center gap-2 text-win">
              <KeyRound class="h-4 w-4 shrink-0" />
              <h3 class="text-sm font-semibold">
                Đã tạo tài khoản quản trị mới
                <span v-if="createdCredential.playerName" class="text-ink">
                  — {{ createdCredential.playerName }}
                </span>
              </h3>
            </div>
            <p class="text-xs text-muted">
              Hãy sao chép thông tin đăng nhập dưới đây để gửi cho quản trị viên mới (mật khẩu mặc định chỉ hiển thị một lần).
            </p>
            <div class="grid grid-cols-1 gap-2 pt-1 text-xs sm:grid-cols-3">
              <div class="min-w-0 rounded-md border border-line bg-surface px-3 py-2">
                <div class="text-[11px] uppercase tracking-wider text-muted">Tên đăng nhập</div>
                <div class="mt-0.5 break-all font-mono font-semibold text-ink">
                  {{ createdCredential.username }}
                </div>
              </div>
              <div class="min-w-0 rounded-md border border-line bg-surface px-3 py-2">
                <div class="text-[11px] uppercase tracking-wider text-muted">Email</div>
                <div class="mt-0.5 break-all font-mono font-semibold text-ink">
                  {{ createdCredential.email }}
                </div>
              </div>
              <div class="min-w-0 rounded-md border border-line bg-surface px-3 py-2">
                <div class="text-[11px] uppercase tracking-wider text-muted">Mật khẩu</div>
                <div class="mt-0.5 break-all font-mono font-semibold text-win">
                  {{ createdCredential.defaultPassword }}
                </div>
              </div>
            </div>
          </div>

          <div class="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              class="mahado-action-btn mahado-action-win"
              @click="copyCreatedCredentials"
            >
              <Check v-if="copiedCredentials" class="h-3.5 w-3.5" />
              <Copy v-else class="h-3.5 w-3.5" />
              {{ copiedCredentials ? 'Đã sao chép' : 'Sao chép' }}
            </button>
            <button
              type="button"
              class="mahado-action-icon"
              title="Đóng thông báo"
              @click="dismissCreatedCredential"
            >
              <X class="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Error state -->
    <div
      v-if="loadError"
      class="mahado-card flex flex-col items-start justify-between gap-3 border-loss/35 bg-loss/10 p-4 sm:flex-row sm:items-center"
    >
      <div class="flex items-center gap-2 text-sm text-loss">
        <AlertCircle class="h-4 w-4 shrink-0" />
        <span>{{ loadError }}</span>
      </div>
      <button type="button" class="mahado-btn-secondary" @click="loadCandidates">
        <RefreshCw class="h-3.5 w-3.5" />
        Thử lại
      </button>
    </div>

    <!-- Loading skeleton -->
    <div v-if="loading && !candidates" class="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div class="mahado-card space-y-3 p-4 lg:col-span-5">
        <div v-for="i in 4" :key="`left-${i}`" class="h-12 animate-pulse rounded bg-elevated"></div>
      </div>
      <div class="mahado-card space-y-3 p-4 lg:col-span-7">
        <div v-for="i in 5" :key="`right-${i}`" class="h-12 animate-pulse rounded bg-elevated"></div>
      </div>
    </div>

    <div v-else-if="candidates" class="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <!-- Left column: Current admins + Eligible users -->
      <div class="space-y-6 lg:col-span-5">
        <!-- Current admins -->
        <div class="mahado-card overflow-hidden">
          <div class="flex items-center justify-between gap-2 border-b border-line px-3 py-3 sm:px-4 sm:py-3.5">
            <div class="flex items-center gap-2">
              <ShieldCheck class="h-4 w-4 text-accent" />
              <h2 class="text-sm font-semibold text-ink">
                Quản trị viên hiện tại
                <span class="tabular-nums text-muted">({{ candidates.admins.length }})</span>
              </h2>
            </div>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline disabled:cursor-not-allowed disabled:opacity-50"
              :disabled="loading"
              @click="loadCandidates"
            >
              <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': loading }" />
              {{ loading ? 'Đang tải…' : 'Làm mới' }}
            </button>
          </div>

          <div v-if="candidates.admins.length === 0" class="px-4 py-8 text-center text-sm text-muted">
            Chưa có quản trị viên nào.
          </div>
          <div v-else class="divide-y divide-line">
            <div
              v-for="admin in candidates.admins"
              :key="`admin-${admin.id}`"
              class="flex items-start justify-between gap-3 px-3 py-3 sm:px-4"
            >
              <div class="min-w-0 flex-1 space-y-1">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="truncate font-semibold text-ink">{{ admin.username }}</span>
                  <span class="rounded border border-win/35 bg-win/10 px-1.5 py-0.5 text-[11px] font-medium text-win">
                    Đã là Quản trị
                  </span>
                  <span
                    v-if="admin.blocked"
                    class="rounded border border-loss/35 bg-loss/10 px-1.5 py-0.5 text-[11px] font-medium text-loss"
                  >
                    Bị khóa
                  </span>
                </div>
                <div class="break-all text-xs text-muted">{{ admin.email }}</div>
                <div v-if="admin.linkedPlayer" class="break-words text-[11px] text-accent">
                  Người chơi: {{ admin.linkedPlayer.name }}
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Eligible existing users -->
        <div class="mahado-card overflow-hidden">
          <div class="space-y-3 border-b border-line px-3 py-3 sm:px-4 sm:py-3.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <UserPlus class="h-4 w-4 text-accent" />
                <h2 class="text-sm font-semibold text-ink">
                  Mời tài khoản có sẵn
                  <span class="tabular-nums text-muted">({{ candidates.eligibleUsers.length }})</span>
                </h2>
              </div>
            </div>
            <input
              v-model="userSearch"
              type="search"
              placeholder="Tìm theo username hoặc email…"
              class="mahado-input py-1.5 text-xs"
            />
          </div>

          <div
            v-if="filteredEligibleUsers.length === 0"
            class="px-4 py-8 text-center text-sm text-muted"
          >
            {{
              candidates.eligibleUsers.length === 0
                ? 'Không còn tài khoản nào khác để mời.'
                : 'Không tìm thấy tài khoản phù hợp.'
            }}
          </div>
          <div v-else class="divide-y divide-line">
            <div
              v-for="u in filteredEligibleUsers"
              :key="`user-${u.id}`"
              class="flex flex-col justify-between gap-3 px-3 py-3 transition-colors hover:bg-elevated/40 sm:flex-row sm:items-center sm:px-4"
            >
              <div class="min-w-0 flex-1 space-y-1">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="truncate font-semibold text-ink">{{ u.username }}</span>
                  <span
                    v-if="u.role?.name"
                    class="rounded border border-line bg-elevated/60 px-1.5 py-0.5 text-[11px] text-muted"
                  >
                    {{ u.role.name }}
                  </span>
                  <span
                    v-if="u.blocked"
                    class="rounded border border-loss/35 bg-loss/10 px-1.5 py-0.5 text-[11px] font-medium text-loss"
                  >
                    Bị khóa
                  </span>
                </div>
                <div class="break-all text-xs text-muted">{{ u.email }}</div>
                <div v-if="u.linkedPlayer" class="break-words text-[11px] text-accent">
                  Người chơi: {{ u.linkedPlayer.name }}
                </div>
              </div>

              <button
                type="button"
                class="mahado-action-btn mahado-action-accent shrink-0 self-start sm:self-auto"
                :disabled="u.blocked || Boolean(invitingKey)"
                :title="
                  u.blocked
                    ? 'Tài khoản này đang bị khóa, không thể mời làm quản trị'
                    : 'Cấp quyền quản trị cho tài khoản này'
                "
                @click="inviteExistingUser(u)"
              >
                <RefreshCw
                  v-if="invitingKey === `user:${u.id}`"
                  class="h-3.5 w-3.5 animate-spin"
                />
                <UserPlus v-else class="h-3.5 w-3.5" />
                {{ invitingKey === `user:${u.id}` ? 'Đang mời…' : 'Mời làm quản trị' }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Right column: Players invite list -->
      <div class="mahado-card overflow-hidden lg:col-span-7">
        <div class="space-y-3 border-b border-line px-3 py-3 sm:px-4 sm:py-3.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <Users class="h-4 w-4 text-accent" />
              <h2 class="text-sm font-semibold text-ink">
                Mời người chơi làm quản trị
                <span class="tabular-nums text-muted">({{ candidates.players.length }})</span>
              </h2>
            </div>
            <span class="text-[11px] text-muted">
              Người chơi chưa có tài khoản sẽ được lập theo tên đăng nhập; mật khẩu mặc định
              <span class="font-mono font-medium text-ink">
                {{ candidates.defaultPasswordConfigured ? '(cấu hình trong .env)' : 'Mahado@123' }}
              </span>
              (có thể thay thế khi mời)
            </span>
          </div>

          <input
            v-model="playerSearch"
            type="search"
            placeholder="Tìm người chơi theo tên, biệt danh, Challonge…"
            class="mahado-input py-1.5 text-xs"
          />
        </div>

        <div
          v-if="filteredPlayers.length === 0"
          class="px-4 py-10 text-center text-sm text-muted"
        >
          {{
            candidates.players.length === 0
              ? 'Chưa có người chơi nào trong hệ thống.'
              : 'Không tìm thấy người chơi phù hợp.'
          }}
        </div>
        <div v-else class="divide-y divide-line">
          <div
            v-for="p in filteredPlayers"
            :key="p.documentId"
            class="space-y-3 px-3 py-3.5 transition-colors hover:bg-elevated/40 sm:px-4"
          >
            <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div class="flex min-w-0 flex-1 items-center gap-3">
                <img
                  v-if="api.getMediaUrl(p.avatar_url)"
                  :src="api.getMediaUrl(p.avatar_url)!"
                  :alt="p.name"
                  class="h-9 w-9 shrink-0 rounded-full border border-line object-cover"
                />
                <span
                  v-else
                  class="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line bg-elevated text-xs font-semibold text-ink-soft"
                >
                  {{ getInitials(p.name) }}
                </span>

                <div class="min-w-0 flex-1 space-y-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="truncate font-semibold text-ink">{{ p.name }}</span>
                    <span
                      v-if="p.inviteStatus === 'already_admin'"
                      class="rounded border border-win/35 bg-win/10 px-1.5 py-0.5 text-[11px] font-medium text-win"
                    >
                      Đã là Quản trị
                    </span>
                    <span
                      v-else-if="p.inviteStatus === 'has_user'"
                      class="rounded border border-accent/35 bg-accent/10 px-1.5 py-0.5 text-[11px] font-medium text-accent"
                    >
                      Đã có tài khoản
                    </span>
                    <span
                      v-else
                      class="rounded border border-draw/40 bg-draw/10 px-1.5 py-0.5 text-[11px] font-medium text-draw"
                    >
                      Chưa có tài khoản
                    </span>

                    <span
                      v-if="p.linkedUser?.blocked"
                      class="rounded border border-loss/35 bg-loss/10 px-1.5 py-0.5 text-[11px] font-medium text-loss"
                    >
                      Bị khóa
                    </span>
                  </div>

                  <div class="break-words text-xs text-muted">
                    <span v-if="p.nickname">{{ p.nickname }}</span>
                    <span v-if="p.nickname && p.challonge_username"> · </span>
                    <span v-if="p.challonge_username" class="text-accent">@{{ p.challonge_username }}</span>
                    <template v-if="p.linkedUser">
                      <span v-if="p.nickname || p.challonge_username"> · </span>
                      <span class="break-all">Tài khoản: {{ p.linkedUser.username }} ({{ p.linkedUser.email }})</span>
                    </template>
                  </div>
                </div>
              </div>

              <div class="flex shrink-0 flex-wrap items-center gap-2">
                <span
                  v-if="p.inviteStatus === 'already_admin'"
                  class="inline-flex items-center gap-1 rounded-md border border-win/30 bg-win/10 px-2.5 py-1.5 text-xs font-medium text-win"
                >
                  <Check class="h-3.5 w-3.5" />
                  Đang là Quản trị
                </span>

                <button
                  v-else-if="p.inviteStatus === 'has_user'"
                  type="button"
                  class="mahado-action-btn mahado-action-accent"
                  :disabled="Boolean(p.linkedUser?.blocked) || Boolean(invitingKey)"
                  :title="
                    p.linkedUser?.blocked
                      ? 'Tài khoản liên kết đang bị khóa, không thể mời làm quản trị'
                      : 'Cấp quyền quản trị cho tài khoản đã liên kết'
                  "
                  @click="inviteExistingPlayerAccount(p)"
                >
                  <RefreshCw
                    v-if="invitingKey === `player:${p.documentId}`"
                    class="h-3.5 w-3.5 animate-spin"
                  />
                  <UserPlus v-else class="h-3.5 w-3.5" />
                  {{ invitingKey === `player:${p.documentId}` ? 'Đang mời…' : 'Mời làm quản trị' }}
                </button>

                <button
                  v-else
                  type="button"
                  class="mahado-action-btn mahado-action-accent"
                  :disabled="Boolean(invitingKey)"
                  @click="toggleNewAccountConfirm(p)"
                >
                  <UserPlus class="h-3.5 w-3.5" />
                  {{ expandedPlayerId === p.documentId ? 'Đóng' : 'Tạo TK & Mời' }}
                </button>
              </div>
            </div>

            <!-- Inline username + default/custom password confirm box for player without account -->
            <div
              v-if="p.inviteStatus === 'no_account' && expandedPlayerId === p.documentId"
              class="rounded-lg border border-line bg-base p-3 sm:p-3.5"
            >
              <form class="space-y-3" @submit.prevent="confirmCreateAndInvitePlayer(p)">
                <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div class="min-w-0">
                    <label class="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                      Tên đăng nhập *
                    </label>
                    <input
                      v-model="pendingUsername"
                      type="text"
                      required
                      minlength="3"
                      maxlength="50"
                      pattern="[A-Za-z0-9._-]{3,50}"
                      placeholder="vd: anh_dat (chỉ chữ không dấu, số, _ , - , .)"
                      class="mahado-input py-1.5 font-mono text-xs"
                      :class="isPendingUsernameInvalid ? 'border-loss focus:border-loss' : ''"
                    />
                    <p v-if="isPendingUsernameInvalid" class="mt-1 text-[11px] text-loss">
                      Không được chứa dấu tiếng Việt hoặc khoảng trắng (chỉ dùng a-z, 0-9, _, -, .).
                    </p>
                  </div>

                  <div class="min-w-0">
                    <div class="mb-1 flex flex-wrap items-center justify-between gap-2">
                      <label class="block text-[11px] font-semibold uppercase tracking-wider text-muted">
                        Mật khẩu (có thể sửa)
                      </label>
                      <button
                        v-if="!candidates.defaultPasswordConfigured && pendingPassword !== SYSTEM_DEFAULT_PASSWORD"
                        type="button"
                        class="text-[11px] font-medium text-accent hover:underline"
                        @click="pendingPassword = SYSTEM_DEFAULT_PASSWORD"
                      >
                        Dùng mặc định
                      </button>
                    </div>
                    <div class="relative">
                      <input
                        v-model="pendingPassword"
                        :type="showPendingPassword ? 'text' : 'password'"
                        minlength="6"
                        :required="!candidates.defaultPasswordConfigured"
                        :placeholder="
                          candidates.defaultPasswordConfigured
                            ? 'Bỏ trống để dùng mật khẩu .env, hoặc nhập mật khẩu mới'
                            : 'Nhập mật khẩu (tối thiểu 6 ký tự)'
                        "
                        class="mahado-input py-1.5 pr-9 font-mono text-xs"
                      />
                      <button
                        type="button"
                        class="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-ink"
                        :title="showPendingPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'"
                        @click="showPendingPassword = !showPendingPassword"
                      >
                        <EyeOff v-if="showPendingPassword" class="h-3.5 w-3.5" />
                        <Eye v-else class="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <div class="flex flex-col justify-between gap-2 border-t border-line pt-2.5 sm:flex-row sm:items-center">
                  <p class="text-[11px] text-muted">
                    <template v-if="candidates.defaultPasswordConfigured">
                      Mật khẩu mặc định lấy từ <code class="text-ink">.env</code> (bỏ trống ô mật khẩu để giữ mặc định, hoặc nhập mới để thay thế).
                    </template>
                    <template v-else>
                      Mật khẩu mặc định hiển thị sẵn là <code class="font-semibold text-ink">{{ SYSTEM_DEFAULT_PASSWORD }}</code> — bạn có thể giữ nguyên hoặc sửa trực tiếp.
                    </template>
                  </p>

                  <div class="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="submit"
                      class="mahado-btn-primary py-1.5 text-xs"
                      :disabled="Boolean(invitingKey)"
                    >
                      <RefreshCw
                        v-if="invitingKey === `player:${p.documentId}`"
                        class="h-3.5 w-3.5 animate-spin"
                      />
                      <ShieldCheck v-else class="h-3.5 w-3.5" />
                      {{ invitingKey === `player:${p.documentId}` ? 'Đang tạo…' : 'Xác nhận tạo & mời' }}
                    </button>
                    <button
                      type="button"
                      class="mahado-btn-secondary py-1.5 text-xs"
                      :disabled="Boolean(invitingKey)"
                      @click="closeNewAccountConfirm"
                    >
                      Hủy
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  AlertCircle,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-vue-next';
import { extractApiError } from '~/composables/useApi';
import { useAuthStore } from '~/stores/auth';
import type {
  AdminInviteCandidatePlayer,
  AdminInviteCandidatesResponse,
  AdminInviteUserSummary,
} from '~/types';
import { getInitials } from '~/utils/format';

const emit = defineEmits<{
  toast: [type: 'success' | 'error', message: string];
}>();

const auth = useAuthStore();
const api = useApi();

const loading = ref(false);
const loadError = ref('');
const candidates = ref<AdminInviteCandidatesResponse | null>(null);
const invitingKey = ref('');

const userSearch = ref('');
const playerSearch = ref('');

const SYSTEM_DEFAULT_PASSWORD = 'Mahado@123';
const expandedPlayerId = ref('');
const pendingUsername = ref('');
const pendingPassword = ref('');
const showPendingPassword = ref(true);

const createdCredential = ref<{
  username: string;
  email: string;
  defaultPassword: string;
  playerName?: string;
} | null>(null);
const copiedCredentials = ref(false);

const filteredEligibleUsers = computed(() => {
  const list = candidates.value?.eligibleUsers || [];
  const q = userSearch.value.trim().toLowerCase();
  if (!q) return list;
  return list.filter(
    (u) =>
      u.username.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.linkedPlayer?.name || '').toLowerCase().includes(q)
  );
});

const filteredPlayers = computed(() => {
  const list = candidates.value?.players || [];
  const q = playerSearch.value.trim().toLowerCase();
  if (!q) return list;
  return list.filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      (p.nickname || '').toLowerCase().includes(q) ||
      (p.challonge_username || '').toLowerCase().includes(q) ||
      (p.linkedUser?.username || '').toLowerCase().includes(q)
  );
});

async function loadCandidates() {
  if (!auth.isAdmin) return;
  loading.value = true;
  loadError.value = '';
  try {
    candidates.value = await api.getAdminInviteCandidates();
  } catch (err) {
    loadError.value = extractApiError(err);
  } finally {
    loading.value = false;
  }
}

function dismissCreatedCredential() {
  createdCredential.value = null;
  copiedCredentials.value = false;
}

async function copyCreatedCredentials() {
  if (!createdCredential.value) return;
  const text = [
    `Username: ${createdCredential.value.username}`,
    `Email: ${createdCredential.value.email}`,
    `Mật khẩu mặc định: ${createdCredential.value.defaultPassword}`,
  ].join('\n');
  try {
    await navigator.clipboard.writeText(text);
    copiedCredentials.value = true;
    emit('toast', 'success', 'Đã sao chép thông tin tài khoản vào clipboard.');
  } catch {
    emit('toast', 'error', 'Không thể sao chép tự động, vui lòng sao chép thủ công.');
  }
}

async function inviteExistingUser(user: AdminInviteUserSummary) {
  if (user.blocked || invitingKey.value) return;
  invitingKey.value = `user:${user.id}`;
  try {
    const res = await api.inviteAdmin({
      targetType: 'user',
      userId: user.id,
    });
    emit('toast', 'success', res.message);
    await loadCandidates();
  } catch (err) {
    emit('toast', 'error', extractApiError(err));
  } finally {
    invitingKey.value = '';
  }
}

async function inviteExistingPlayerAccount(player: AdminInviteCandidatePlayer) {
  if (player.linkedUser?.blocked || invitingKey.value) return;
  invitingKey.value = `player:${player.documentId}`;
  try {
    const res = await api.inviteAdmin({
      targetType: 'player',
      playerId: player.documentId,
    });
    emit('toast', 'success', res.message);
    await loadCandidates();
  } catch (err) {
    emit('toast', 'error', extractApiError(err));
  } finally {
    invitingKey.value = '';
  }
}

const USERNAME_REGEX = /^[A-Za-z0-9._-]{3,50}$/;

const isPendingUsernameInvalid = computed(() => {
  const v = pendingUsername.value.trim();
  return v.length > 0 && !USERNAME_REGEX.test(v);
});

function suggestUsernameFromPlayer(player: AdminInviteCandidatePlayer): string {
  const stripped = String(player.name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '_')
    .replace(/^[_.-]+|[_.-]+$/g, '')
    .replace(/_{2,}/g, '_');

  const base = !stripped
    ? 'user_player'
    : stripped.length >= 3
      ? stripped.slice(0, 44)
      : `${stripped}_player`;

  const taken = new Set(
    [
      ...(candidates.value?.admins || []),
      ...(candidates.value?.eligibleUsers || []),
    ].map((u) => u.username.trim().toLowerCase())
  );

  if (!taken.has(base)) return base;
  let suffix = 2;
  while (taken.has(`${base}_${suffix}`)) {
    suffix += 1;
  }
  return `${base}_${suffix}`;
}

function toggleNewAccountConfirm(player: AdminInviteCandidatePlayer) {
  if (expandedPlayerId.value === player.documentId) {
    closeNewAccountConfirm();
    return;
  }
  expandedPlayerId.value = player.documentId;
  pendingUsername.value = suggestUsernameFromPlayer(player);
  pendingPassword.value = candidates.value?.defaultPasswordConfigured ? '' : SYSTEM_DEFAULT_PASSWORD;
  showPendingPassword.value = true;
}

function closeNewAccountConfirm() {
  expandedPlayerId.value = '';
  pendingUsername.value = '';
  pendingPassword.value = '';
  showPendingPassword.value = true;
}

async function confirmCreateAndInvitePlayer(player: AdminInviteCandidatePlayer) {
  if (invitingKey.value) return;
  const trimmedUsername = pendingUsername.value.trim();
  if (!USERNAME_REGEX.test(trimmedUsername)) {
    emit(
      'toast',
      'error',
      'Tên đăng nhập chỉ được dùng chữ cái không dấu, số, _, - hoặc . (3–50 ký tự, không khoảng trắng).'
    );
    return;
  }
  const trimmedPassword = pendingPassword.value.trim();
  if (trimmedPassword.length > 0 && trimmedPassword.length < 6) {
    emit('toast', 'error', 'Mật khẩu phải có ít nhất 6 ký tự.');
    return;
  }

  invitingKey.value = `player:${player.documentId}`;
  try {
    const res = await api.inviteAdmin({
      targetType: 'player',
      playerId: player.documentId,
      username: trimmedUsername,
      ...(trimmedPassword ? { password: trimmedPassword } : {}),
    });

    if (res.accountCreated) {
      createdCredential.value = {
        username: res.user.username,
        email: res.user.email,
        defaultPassword: res.defaultPassword || trimmedPassword,
        playerName: res.player?.name || player.name,
      };
      copiedCredentials.value = false;
    }

    closeNewAccountConfirm();
    emit('toast', 'success', res.message);
    await loadCandidates();
  } catch (err) {
    emit('toast', 'error', extractApiError(err));
  } finally {
    invitingKey.value = '';
  }
}

onMounted(() => {
  loadCandidates();
});
</script>
