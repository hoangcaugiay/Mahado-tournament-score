<template>
  <div class="space-y-6">
    <!-- Top bar -->
    <header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div class="space-y-1.5">
        <div class="font-display text-xs font-bold uppercase tracking-[0.16em] text-accent">
          Trung tâm quản trị
        </div>
        <h1 class="mahado-display-title">Quản trị</h1>
        <p v-if="auth.user" class="flex flex-wrap items-center gap-2 pt-0.5 text-sm text-muted">
          <span>
            Tài khoản <span class="font-medium text-ink">{{ auth.user.username || auth.user.email }}</span>
          </span>
          <span
            v-if="auth.user.role?.name"
            class="rounded-md border border-line bg-elevated px-2 py-0.5 text-xs text-ink-soft"
          >
            {{ auth.user.role.name }}
          </span>
        </p>
      </div>

      <button type="button" class="mahado-btn-secondary self-start sm:self-auto" @click="handleLogout">
        <LogOut class="h-4 w-4" />
        Đăng xuất
      </button>
    </header>

    <!-- Toast -->
    <div
      v-if="toast.message"
      class="flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm"
      :class="
        toast.type === 'success'
          ? 'border-win/30 bg-win/10 text-win'
          : 'border-loss/30 bg-loss/10 text-loss'
      "
    >
      <div class="flex items-center gap-2">
        <CheckCircle2 v-if="toast.type === 'success'" class="h-4 w-4 shrink-0" />
        <AlertCircle v-else class="h-4 w-4 shrink-0" />
        <span>{{ toast.message }}</span>
      </div>
      <button type="button" class="text-xs font-semibold opacity-80 hover:opacity-100" @click="toast.message = ''">
        Đóng
      </button>
    </div>

    <!-- Tabs -->
    <div class="flex gap-1 overflow-x-auto border-b border-line">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        type="button"
        class="-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors"
        :class="
          activeTab === tab.key
            ? 'border-accent text-ink'
            : 'border-transparent text-muted hover:text-ink'
        "
        @click="activeTab = tab.key"
      >
        <component :is="tab.icon" class="h-4 w-4" />
        {{ tab.label }}
      </button>
    </div>

    <!-- ================= TAB 1: SEASONS ================= -->
    <section v-if="activeTab === 'seasons'" class="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div class="mahado-card h-fit space-y-4 p-5 lg:col-span-4">
        <h2 class="font-display text-lg font-bold uppercase tracking-wide text-ink">
          {{ seasonForm.documentId ? 'Chỉnh sửa mùa giải' : 'Tạo mùa giải mới' }}
        </h2>

        <form class="space-y-3.5" @submit.prevent="submitSeason">
          <div>
            <label class="mahado-label">Tên mùa giải *</label>
            <input
              v-model="seasonForm.name"
              required
              placeholder="Ví dụ: Season 2 - 2027"
              class="mahado-input"
            />
          </div>

          <div>
            <label class="mahado-label">Ngày giờ bắt đầu *</label>
            <input
              v-model="seasonForm.start_date"
              type="datetime-local"
              required
              class="mahado-input"
            />
          </div>

          <div>
            <label class="mahado-label">Ngày giờ kết thúc</label>
            <input
              v-model="seasonForm.end_date"
              type="datetime-local"
              class="mahado-input"
            />
          </div>

          <div>
            <label class="mahado-label">Trạng thái</label>
            <select v-model="seasonForm.status" class="mahado-input cursor-pointer">
              <option value="upcoming">Sắp diễn ra (upcoming)</option>
              <option value="active">Đang diễn ra (active)</option>
              <option value="ended">Đã kết thúc (ended)</option>
            </select>
          </div>

          <div>
            <label class="mahado-label">Mô tả</label>
            <textarea
              v-model="seasonForm.description"
              rows="3"
              placeholder="Ghi chú về thể thức, phần thưởng mùa giải..."
              class="mahado-input"
            ></textarea>
          </div>

          <div class="flex gap-2 pt-1">
            <button type="submit" class="mahado-btn-primary flex-1" :disabled="savingSeason">
              <Save class="h-4 w-4" />
              {{ seasonForm.documentId ? 'Cập nhật' : 'Tạo mùa giải' }}
            </button>
            <button
              v-if="seasonForm.documentId"
              type="button"
              class="mahado-btn-secondary"
              @click="resetSeasonForm"
            >
              Hủy
            </button>
          </div>
        </form>
      </div>

      <div class="mahado-card overflow-hidden lg:col-span-8">
        <div class="flex items-center justify-between border-b border-line px-4 py-3.5">
          <h2 class="text-sm font-semibold text-ink">
            Danh sách mùa giải <span class="tabular-nums text-muted">({{ seasons.length }})</span>
          </h2>
          <button type="button" class="text-xs font-medium text-accent hover:underline" @click="loadAll">
            Làm mới
          </button>
        </div>

        <div v-if="seasons.length === 0" class="px-4 py-12 text-center text-sm text-muted">
          Chưa có mùa giải nào.
        </div>
        <div v-else class="divide-y divide-line">
          <div
            v-for="s in seasons"
            :key="s.documentId"
            class="flex flex-col justify-between gap-4 p-4 transition-colors hover:bg-elevated/50 sm:flex-row sm:items-center"
          >
            <div class="min-w-0 space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="font-semibold text-ink">{{ s.name }}</span>
                <StatusBadge :status="s.status" />
              </div>
              <div class="text-xs tabular-nums text-muted">
                Bắt đầu: {{ formatDateTime(s.start_date) }}
                <template v-if="s.end_date"> · Kết thúc: {{ formatDateTime(s.end_date) }}</template>
              </div>
              <p v-if="s.description" class="line-clamp-2 text-xs text-muted">{{ s.description }}</p>
            </div>

            <div class="flex shrink-0 flex-wrap items-center gap-1.5">
              <button
                v-if="s.status !== 'active'"
                type="button"
                class="inline-flex items-center gap-1 rounded-md border border-line bg-base px-2.5 py-1.5 text-xs font-medium text-win transition-colors hover:bg-elevated"
                @click="changeSeasonStatus(s, 'active')"
              >
                <Play class="h-3.5 w-3.5" />
                Start Season
              </button>
              <button
                v-if="s.status !== 'ended'"
                type="button"
                class="inline-flex items-center gap-1 rounded-md border border-line bg-base px-2.5 py-1.5 text-xs font-medium text-draw transition-colors hover:bg-elevated"
                @click="changeSeasonStatus(s, 'ended')"
              >
                <Flag class="h-3.5 w-3.5" />
                End Season
              </button>
              <button
                type="button"
                class="rounded-md border border-line p-1.5 text-muted transition-colors hover:bg-elevated hover:text-ink"
                title="Sửa"
                @click="editSeason(s)"
              >
                <Pencil class="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                class="rounded-md border border-line p-1.5 text-muted transition-colors hover:border-loss/35 hover:bg-loss/10 hover:text-loss"
                title="Xóa"
                @click="removeSeason(s)"
              >
                <Trash2 class="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- ================= TAB 2: TOURNAMENTS ================= -->
    <section v-if="activeTab === 'tournaments'" class="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div class="mahado-card h-fit space-y-4 p-5 lg:col-span-5">
        <h2 class="font-display text-lg font-bold uppercase tracking-wide text-ink">
          {{ tournamentForm.documentId ? 'Chỉnh sửa giải đấu' : 'Tạo giải đấu mới' }}
        </h2>

        <form class="space-y-3.5" @submit.prevent="submitTournament">
          <div>
            <label class="mahado-label">Tên giải đấu *</label>
            <input
              v-model="tournamentForm.name"
              required
              placeholder="Ví dụ: Mahado Weekly #3"
              class="mahado-input"
            />
          </div>

          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label class="mahado-label">Thuộc mùa giải *</label>
              <select v-model="tournamentForm.season" required class="mahado-input cursor-pointer">
                <option value="" disabled>Chọn mùa giải</option>
                <option v-for="s in seasons" :key="s.documentId" :value="s.documentId">
                  {{ s.name }}
                </option>
              </select>
            </div>
            <div>
              <label class="mahado-label">Ngạch giải (Tier)</label>
              <select v-model="tournamentForm.tier" class="mahado-input cursor-pointer">
                <option v-for="tier in TOURNAMENT_TIERS" :key="tier.value" :value="tier.value">
                  {{ tier.label }}
                </option>
              </select>
            </div>
          </div>

          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label class="mahado-label">Trạng thái</label>
              <select v-model="tournamentForm.status" class="mahado-input cursor-pointer">
                <option value="upcoming">Sắp diễn ra</option>
                <option value="ongoing">Đang diễn ra</option>
                <option value="completed">Đã kết thúc</option>
              </select>
            </div>
            <div>
              <label class="mahado-label">Số round dự kiến</label>
              <input
                v-model.number="tournamentForm.total_rounds"
                type="number"
                min="0"
                class="mahado-input tabular-nums"
              />
            </div>
          </div>

          <div>
            <label class="mahado-label">Ngày giờ bắt đầu *</label>
            <input
              v-model="tournamentForm.start_date"
              type="datetime-local"
              required
              class="mahado-input"
            />
          </div>

          <div>
            <label class="mahado-label">Link Challonge</label>
            <input
              v-model="tournamentForm.challonge_url"
              placeholder="https://challonge.com/yugioh_online_tournament"
              class="mahado-input"
              @input="autoFillChallongeSlug"
            />
          </div>

          <div>
            <label class="mahado-label">Challonge Slug</label>
            <input
              v-model="tournamentForm.challonge_slug"
              placeholder="yugioh_online_tournament"
              class="mahado-input"
            />
          </div>

          <div class="space-y-2.5 rounded-lg border border-line bg-base p-3.5">
            <div class="text-xs font-semibold uppercase tracking-wider text-muted">
              Cấu hình điểm (scoring_rule)
            </div>
            <div class="grid grid-cols-3 gap-2">
              <div>
                <label class="mb-1 block text-[11px] text-muted">Win</label>
                <input v-model.number="tournamentForm.scoring_rule.win" type="number" step="0.25" class="mahado-input py-1.5 text-center tabular-nums" />
              </div>
              <div>
                <label class="mb-1 block text-[11px] text-muted">Draw</label>
                <input v-model.number="tournamentForm.scoring_rule.draw" type="number" step="0.25" class="mahado-input py-1.5 text-center tabular-nums" />
              </div>
              <div>
                <label class="mb-1 block text-[11px] text-muted">Loss</label>
                <input v-model.number="tournamentForm.scoring_rule.loss" type="number" step="0.25" class="mahado-input py-1.5 text-center tabular-nums" />
              </div>
              <div>
                <label class="mb-1 block text-[11px] text-muted">Bye</label>
                <input v-model.number="tournamentForm.scoring_rule.bye" type="number" step="0.25" class="mahado-input py-1.5 text-center tabular-nums" />
              </div>
              <div>
                <label class="mb-1 block text-[11px] text-muted">Bonus Top 4</label>
                <input v-model.number="tournamentForm.scoring_rule.top4_bonus" type="number" step="0.25" class="mahado-input py-1.5 text-center tabular-nums" />
              </div>
              <div>
                <label class="mb-1 block text-[11px] text-muted">Bonus Top 5–8</label>
                <input v-model.number="tournamentForm.scoring_rule.top8_bonus" type="number" step="0.25" class="mahado-input py-1.5 text-center tabular-nums" />
              </div>
            </div>
          </div>

          <div class="flex gap-2 pt-1">
            <button type="submit" class="mahado-btn-primary flex-1" :disabled="savingTournament">
              <Save class="h-4 w-4" />
              {{ tournamentForm.documentId ? 'Cập nhật giải' : 'Tạo giải đấu' }}
            </button>
            <button
              v-if="tournamentForm.documentId"
              type="button"
              class="mahado-btn-secondary"
              @click="resetTournamentForm"
            >
              Hủy
            </button>
          </div>
        </form>
      </div>

      <div class="mahado-card overflow-hidden lg:col-span-7">
        <div class="flex items-center justify-between border-b border-line px-4 py-3.5">
          <h2 class="text-sm font-semibold text-ink">
            Danh sách giải đấu <span class="tabular-nums text-muted">({{ tournaments.length }})</span>
          </h2>
          <button type="button" class="text-xs font-medium text-accent hover:underline" @click="loadAll">
            Làm mới
          </button>
        </div>

        <div v-if="tournaments.length === 0" class="px-4 py-12 text-center text-sm text-muted">
          Chưa có giải đấu nào.
        </div>
        <div v-else class="divide-y divide-line">
          <div v-for="t in tournaments" :key="t.documentId" class="space-y-3 p-4 transition-colors hover:bg-elevated/50">
            <div class="space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="font-semibold text-ink">{{ t.name }}</span>
                <span class="rounded border border-accent/30 bg-accent/10 px-1.5 py-0.5 font-display text-[11px] font-bold uppercase tracking-wider text-accent">
                  {{ tierShortLabel(t.tier) }}
                </span>
                <StatusBadge :status="t.status" />
              </div>
              <div class="text-xs tabular-nums text-muted">
                {{ t.season?.name || 'Chưa gắn mùa' }} · {{ formatDateTime(t.start_date) }} ·
                {{ t.total_rounds || 0 }} round
              </div>
              <a
                v-if="t.challonge_url"
                :href="t.challonge_url"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1 text-xs text-accent hover:underline"
              >
                <ExternalLink class="h-3 w-3" />
                {{ t.challonge_slug || t.challonge_url }}
              </a>
            </div>

            <div class="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                class="inline-flex items-center gap-1.5 rounded-md border border-line bg-base px-2.5 py-1.5 text-xs font-medium text-accent transition-colors hover:bg-elevated disabled:opacity-50"
                :disabled="syncingId === t.documentId"
                @click="syncChallonge(t)"
              >
                <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': syncingId === t.documentId }" />
                {{ syncingId === t.documentId ? 'Đang đồng bộ…' : 'Sync từ Challonge' }}
              </button>

              <button
                type="button"
                class="inline-flex items-center gap-1 rounded-md border border-line bg-base px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-elevated"
                @click="openScoreEntryFor(t.documentId)"
              >
                <Grid class="h-3.5 w-3.5" />
                Nhập điểm
              </button>

              <button
                v-if="t.status === 'upcoming'"
                type="button"
                class="inline-flex items-center gap-1 rounded-md border border-line bg-base px-2.5 py-1.5 text-xs font-medium text-win transition-colors hover:bg-elevated"
                @click="changeTournamentStatus(t, 'ongoing')"
              >
                <Play class="h-3.5 w-3.5" />
                Start
              </button>

              <button
                v-if="t.status !== 'completed'"
                type="button"
                class="inline-flex items-center gap-1 rounded-md border border-line bg-base px-2.5 py-1.5 text-xs font-medium text-draw transition-colors hover:bg-elevated"
                @click="changeTournamentStatus(t, 'completed')"
              >
                <CheckCircle2 class="h-3.5 w-3.5" />
                Complete
              </button>

              <button
                type="button"
                class="rounded-md border border-line p-1.5 text-muted transition-colors hover:bg-elevated hover:text-ink"
                title="Sửa"
                @click="editTournament(t)"
              >
                <Pencil class="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                class="rounded-md border border-line p-1.5 text-muted transition-colors hover:border-loss/35 hover:bg-loss/10 hover:text-loss"
                title="Xóa"
                @click="removeTournament(t)"
              >
                <Trash2 class="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- ================= TAB 3: SCORE MATRIX ================= -->
    <section v-if="activeTab === 'scores'" class="space-y-4">
      <div class="mahado-card flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center">
        <div class="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <label class="whitespace-nowrap text-xs font-semibold uppercase tracking-wider text-muted">
            Giải đấu
          </label>
          <select
            v-model="selectedTournamentId"
            class="mahado-input max-w-md cursor-pointer"
            @change="loadSelectedTournamentScores"
          >
            <option value="" disabled>Chọn một giải đấu…</option>
            <option v-for="t in tournaments" :key="t.documentId" :value="t.documentId">
              {{ t.name }} ({{ t.season?.name || '—' }})
            </option>
          </select>
        </div>

        <div
          v-if="selectedTournament?.scoring_rule"
          class="flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums text-muted"
        >
          <span>W <strong class="font-semibold text-win">{{ selectedTournament.scoring_rule.win ?? 1 }}</strong></span>
          <span>D <strong class="font-semibold text-draw">{{ selectedTournament.scoring_rule.draw ?? 0.5 }}</strong></span>
          <span>L <strong class="font-semibold text-loss">{{ selectedTournament.scoring_rule.loss ?? 0 }}</strong></span>
          <span>BYE <strong class="font-semibold text-accent">{{ selectedTournament.scoring_rule.bye ?? 1 }}</strong></span>
        </div>
      </div>

      <div v-if="!selectedTournament" class="mahado-card px-4 py-12 text-center text-sm text-muted">
        Hãy chọn một giải đấu để bắt đầu nhập điểm nhanh.
      </div>
      <div v-else-if="loadingScores" class="mahado-card space-y-3 p-4">
        <div v-for="i in 5" :key="i" class="h-8 animate-pulse rounded bg-elevated"></div>
      </div>
      <ScoreMatrix
        v-else
        editable
        :scores="selectedTournamentScores"
        :total-rounds="selectedTournament.total_rounds"
        :players="players"
        :scoring-rule="selectedTournament.scoring_rule"
        :saving="savingScores"
        @save="handleBulkSaveScores"
      />
    </section>

    <!-- ================= TAB 4: PLAYERS ================= -->
    <section v-if="activeTab === 'players'" class="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div class="mahado-card h-fit space-y-4 p-5 lg:col-span-4">
        <h2 class="font-display text-lg font-bold uppercase tracking-wide text-ink">
          {{ playerForm.documentId ? 'Chỉnh sửa người chơi' : 'Thêm người chơi mới' }}
        </h2>

        <form class="space-y-3.5" @submit.prevent="submitPlayer">
          <div>
            <label class="mahado-label">Tên người chơi *</label>
            <input
              v-model="playerForm.name"
              required
              placeholder="Ví dụ: Seto Kaiba"
              class="mahado-input"
            />
          </div>

          <div>
            <label class="mahado-label">Biệt danh (Nickname)</label>
            <input
              v-model="playerForm.nickname"
              placeholder="Ví dụ: BlueEyes"
              class="mahado-input"
            />
          </div>

          <div>
            <label class="mahado-label">Challonge Username</label>
            <input
              v-model="playerForm.challonge_username"
              placeholder="Dùng để tự khớp khi Sync"
              class="mahado-input"
            />
          </div>

          <div>
            <label class="mahado-label">Ảnh đại diện (Avatar)</label>
            <input
              type="file"
              accept="image/*"
              class="block w-full cursor-pointer text-xs text-muted file:mr-3 file:rounded-md file:border file:border-line file:bg-elevated file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-ink hover:file:border-accent"
              @change="onAvatarSelected"
            />
            <p v-if="avatarFile" class="mt-1.5 text-xs text-win">
              Đã chọn: {{ avatarFile.name }}
            </p>
          </div>

          <div>
            <label class="mahado-label">Tiểu sử / Bộ bài sở trường</label>
            <textarea
              v-model="playerForm.bio"
              rows="3"
              placeholder="Giới thiệu ngắn..."
              class="mahado-input"
            ></textarea>
          </div>

          <div class="flex gap-2 pt-1">
            <button type="submit" class="mahado-btn-primary flex-1" :disabled="savingPlayer">
              <Save class="h-4 w-4" />
              {{ savingPlayer ? 'Đang lưu…' : playerForm.documentId ? 'Cập nhật' : 'Thêm người chơi' }}
            </button>
            <button
              v-if="playerForm.documentId"
              type="button"
              class="mahado-btn-secondary"
              @click="resetPlayerForm"
            >
              Hủy
            </button>
          </div>
        </form>
      </div>

      <div class="mahado-card overflow-hidden lg:col-span-8">
        <div class="flex items-center justify-between border-b border-line px-4 py-3.5">
          <h2 class="text-sm font-semibold text-ink">
            Danh sách người chơi <span class="tabular-nums text-muted">({{ players.length }})</span>
          </h2>
          <button type="button" class="text-xs font-medium text-accent hover:underline" @click="loadAll">
            Làm mới
          </button>
        </div>

        <div v-if="players.length === 0" class="px-4 py-12 text-center text-sm text-muted">
          Chưa có người chơi nào.
        </div>
        <div v-else class="divide-y divide-line">
          <div
            v-for="p in players"
            :key="p.documentId"
            class="flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-elevated/50"
          >
            <div class="flex min-w-0 items-center gap-3">
              <img
                v-if="api.getMediaUrl(p.avatar?.url)"
                :src="api.getMediaUrl(p.avatar?.url)!"
                :alt="p.name"
                class="h-9 w-9 shrink-0 rounded-full border border-line object-cover"
              />
              <span
                v-else
                class="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line bg-elevated text-xs font-semibold text-ink-soft"
              >
                {{ getInitials(p.name) }}
              </span>
              <div class="min-w-0">
                <NuxtLink
                  :to="`/players/${p.documentId}`"
                  class="block truncate font-semibold text-ink transition-colors hover:text-accent"
                >
                  {{ p.name }}
                </NuxtLink>
                <div class="truncate text-xs text-muted">
                  <span v-if="p.nickname">{{ p.nickname }}</span>
                  <span v-if="p.nickname && p.challonge_username"> · </span>
                  <span v-if="p.challonge_username" class="text-accent">@{{ p.challonge_username }}</span>
                </div>
              </div>
            </div>

            <div class="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                class="rounded-md border border-line p-1.5 text-muted transition-colors hover:bg-elevated hover:text-ink"
                title="Sửa"
                @click="editPlayer(p)"
              >
                <Pencil class="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                class="rounded-md border border-line p-1.5 text-muted transition-colors hover:border-loss/35 hover:bg-loss/10 hover:text-loss"
                title="Xóa"
                @click="removePlayer(p)"
              >
                <Trash2 class="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import {
  LogOut,
  CalendarRange,
  Swords,
  Grid,
  Users,
  Pencil,
  Trash2,
  Save,
  Play,
  Flag,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
} from 'lucide-vue-next';
import { useAuthStore } from '~/stores/auth';
import { useSeasonsStore } from '~/stores/seasons';
import { extractApiError } from '~/composables/useApi';
import type {
  MatchResult,
  Player,
  RoundScore,
  Season,
  SeasonStatus,
  ScoringRule,
  Tournament,
  TournamentStatus,
  TournamentTier,
} from '~/types';
import {
  DEFAULT_SCORING_RULE,
  extractChallongeSlug,
  formatDateTime,
  fromDateTimeLocal,
  getInitials,
  normalizeTier,
  tierShortLabel,
  toDateTimeLocal,
  TOURNAMENT_TIERS,
} from '~/utils/format';

definePageMeta({
  middleware: ['auth'],
});

const auth = useAuthStore();
const seasonsStore = useSeasonsStore();
const api = useApi();

const tabs = [
  { key: 'seasons', label: 'Mùa giải', icon: CalendarRange },
  { key: 'tournaments', label: 'Giải đấu', icon: Swords },
  { key: 'scores', label: 'Nhập điểm nhanh', icon: Grid },
  { key: 'players', label: 'Người chơi', icon: Users },
] as const;

const activeTab = ref<(typeof tabs)[number]['key']>('seasons');

const seasons = ref<Season[]>([]);
const tournaments = ref<Tournament[]>([]);
const players = ref<Player[]>([]);

const toast = reactive<{ type: 'success' | 'error'; message: string }>({
  type: 'success',
  message: '',
});

function showToast(type: 'success' | 'error', message: string) {
  toast.type = type;
  toast.message = message;
}

// ===== SEASONS =====
const savingSeason = ref(false);
const seasonForm = reactive({
  documentId: '',
  name: '',
  start_date: '',
  end_date: '',
  status: 'upcoming' as SeasonStatus,
  description: '',
});

function resetSeasonForm() {
  seasonForm.documentId = '';
  seasonForm.name = '';
  seasonForm.start_date = '';
  seasonForm.end_date = '';
  seasonForm.status = 'upcoming';
  seasonForm.description = '';
}

function editSeason(s: Season) {
  seasonForm.documentId = s.documentId;
  seasonForm.name = s.name;
  seasonForm.start_date = toDateTimeLocal(s.start_date);
  seasonForm.end_date = toDateTimeLocal(s.end_date);
  seasonForm.status = s.status;
  seasonForm.description = s.description || '';
}

async function submitSeason() {
  savingSeason.value = true;
  try {
    const startIso = fromDateTimeLocal(seasonForm.start_date);
    if (!startIso) {
      showToast('error', 'Ngày giờ bắt đầu không hợp lệ.');
      return;
    }
    const payload = {
      name: seasonForm.name.trim(),
      start_date: startIso,
      end_date: fromDateTimeLocal(seasonForm.end_date),
      status: seasonForm.status,
      description: seasonForm.description.trim() || null,
    };

    if (seasonForm.documentId) {
      await api.updateSeason(seasonForm.documentId, payload);
      showToast('success', 'Đã cập nhật mùa giải.');
    } else {
      await api.createSeason(payload);
      showToast('success', 'Đã tạo mùa giải mới.');
    }
    resetSeasonForm();
    await loadAll();
  } catch (err) {
    showToast('error', extractApiError(err));
  } finally {
    savingSeason.value = false;
  }
}

async function changeSeasonStatus(s: Season, status: SeasonStatus) {
  try {
    await api.updateSeason(s.documentId, { status });
    showToast(
      'success',
      status === 'active'
        ? `Đã bắt đầu mùa giải "${s.name}".`
        : `Đã kết thúc mùa giải "${s.name}".`
    );
    await loadAll();
  } catch (err) {
    showToast('error', extractApiError(err));
  }
}

async function removeSeason(s: Season) {
  if (!confirm(`Bạn chắc chắn muốn xóa mùa giải "${s.name}"?`)) return;
  try {
    await api.deleteSeason(s.documentId);
    showToast('success', 'Đã xóa mùa giải.');
    if (seasonForm.documentId === s.documentId) resetSeasonForm();
    await loadAll();
  } catch (err) {
    showToast('error', extractApiError(err));
  }
}

// ===== TOURNAMENTS =====
const savingTournament = ref(false);
const syncingId = ref('');
const tournamentForm = reactive({
  documentId: '',
  name: '',
  season: '',
  tier: 'weekly' as TournamentTier,
  start_date: '',
  status: 'upcoming' as TournamentStatus,
  total_rounds: 0,
  challonge_url: '',
  challonge_slug: '',
  scoring_rule: { ...DEFAULT_SCORING_RULE } as ScoringRule,
});

function autoFillChallongeSlug() {
  const slug = extractChallongeSlug(tournamentForm.challonge_url);
  if (slug) {
    tournamentForm.challonge_slug = slug;
  }
}

function resetTournamentForm() {
  tournamentForm.documentId = '';
  tournamentForm.name = '';
  tournamentForm.season = seasons.value[0]?.documentId || '';
  tournamentForm.tier = 'weekly';
  tournamentForm.start_date = '';
  tournamentForm.status = 'upcoming';
  tournamentForm.total_rounds = 0;
  tournamentForm.challonge_url = '';
  tournamentForm.challonge_slug = '';
  tournamentForm.scoring_rule = { ...DEFAULT_SCORING_RULE };
}

function editTournament(t: Tournament) {
  tournamentForm.documentId = t.documentId;
  tournamentForm.name = t.name;
  tournamentForm.season = t.season?.documentId || '';
  tournamentForm.tier = normalizeTier(t.tier);
  tournamentForm.start_date = toDateTimeLocal(t.start_date);
  tournamentForm.status = t.status;
  tournamentForm.total_rounds = t.total_rounds || 0;
  tournamentForm.challonge_url = t.challonge_url || '';
  tournamentForm.challonge_slug = t.challonge_slug || '';
  tournamentForm.scoring_rule = {
    ...DEFAULT_SCORING_RULE,
    ...(t.scoring_rule || {}),
  };
}

async function submitTournament() {
  savingTournament.value = true;
  try {
    const startIso = fromDateTimeLocal(tournamentForm.start_date);
    if (!startIso) {
      showToast('error', 'Ngày giờ bắt đầu giải đấu không hợp lệ.');
      return;
    }
    const payload = {
      name: tournamentForm.name.trim(),
      season: tournamentForm.season || null,
      tier: tournamentForm.tier,
      start_date: startIso,
      status: tournamentForm.status,
      total_rounds: Number(tournamentForm.total_rounds || 0),
      challonge_url: tournamentForm.challonge_url.trim() || null,
      challonge_slug:
        tournamentForm.challonge_slug.trim() ||
        extractChallongeSlug(tournamentForm.challonge_url) ||
        null,
      scoring_rule: { ...tournamentForm.scoring_rule },
    };

    if (tournamentForm.documentId) {
      await api.updateTournament(tournamentForm.documentId, payload);
      showToast('success', 'Đã cập nhật giải đấu.');
    } else {
      await api.createTournament(payload);
      showToast('success', 'Đã tạo giải đấu mới.');
    }
    resetTournamentForm();
    await loadAll();
  } catch (err) {
    showToast('error', extractApiError(err));
  } finally {
    savingTournament.value = false;
  }
}

async function changeTournamentStatus(t: Tournament, status: TournamentStatus) {
  try {
    await api.updateTournament(t.documentId, { status });
    showToast('success', `Đã cập nhật trạng thái giải "${t.name}".`);
    await loadAll();
  } catch (err) {
    showToast('error', extractApiError(err));
  }
}

async function syncChallonge(t: Tournament) {
  syncingId.value = t.documentId;
  try {
    const res = await api.importChallonge(t.documentId, {
      challonge_url: t.challonge_url || undefined,
      challonge_slug: t.challonge_slug || undefined,
    });
    showToast('success', res.message);
    await loadAll();
    if (selectedTournamentId.value === t.documentId) {
      await loadSelectedTournamentScores();
    }
  } catch (err) {
    showToast('error', extractApiError(err));
  } finally {
    syncingId.value = '';
  }
}

async function removeTournament(t: Tournament) {
  if (!confirm(`Bạn chắc chắn muốn xóa giải đấu "${t.name}"?`)) return;
  try {
    await api.deleteTournament(t.documentId);
    showToast('success', 'Đã xóa giải đấu.');
    if (tournamentForm.documentId === t.documentId) resetTournamentForm();
    if (selectedTournamentId.value === t.documentId) selectedTournamentId.value = '';
    await loadAll();
  } catch (err) {
    showToast('error', extractApiError(err));
  }
}

// ===== SCORE MATRIX =====
const selectedTournamentId = ref('');
const selectedTournamentScores = ref<RoundScore[]>([]);
const loadingScores = ref(false);
const savingScores = ref(false);

const selectedTournament = computed(
  () => tournaments.value.find((t) => t.documentId === selectedTournamentId.value) || null
);

async function openScoreEntryFor(tournamentDocId: string) {
  selectedTournamentId.value = tournamentDocId;
  activeTab.value = 'scores';
  await loadSelectedTournamentScores();
}

async function loadSelectedTournamentScores() {
  if (!selectedTournamentId.value) {
    selectedTournamentScores.value = [];
    return;
  }
  loadingScores.value = true;
  try {
    selectedTournamentScores.value = await api.getAllRoundScores(
      selectedTournamentId.value
    );
  } catch (err) {
    showToast('error', extractApiError(err));
  } finally {
    loadingScores.value = false;
  }
}

async function handleBulkSaveScores(
  items: Array<{
    playerId: string;
    round_number: number;
    result: MatchResult;
    points: number;
    opponent_name: string | null;
    note: string | null;
  }>
) {
  if (!selectedTournamentId.value) return;
  savingScores.value = true;
  try {
    const res = await api.bulkSaveScores({
      tournamentId: selectedTournamentId.value,
      scores: items,
    });
    showToast('success', res.message);
    await Promise.all([loadAll(), loadSelectedTournamentScores()]);
  } catch (err) {
    showToast('error', extractApiError(err));
  } finally {
    savingScores.value = false;
  }
}

// ===== PLAYERS =====
const savingPlayer = ref(false);
const avatarFile = ref<File | null>(null);
const playerForm = reactive({
  documentId: '',
  name: '',
  nickname: '',
  challonge_username: '',
  bio: '',
});

function onAvatarSelected(event: Event) {
  const input = event.target as HTMLInputElement;
  avatarFile.value = input.files?.[0] || null;
}

function resetPlayerForm() {
  playerForm.documentId = '';
  playerForm.name = '';
  playerForm.nickname = '';
  playerForm.challonge_username = '';
  playerForm.bio = '';
  avatarFile.value = null;
}

function editPlayer(p: Player) {
  playerForm.documentId = p.documentId;
  playerForm.name = p.name;
  playerForm.nickname = p.nickname || '';
  playerForm.challonge_username = p.challonge_username || '';
  playerForm.bio = p.bio || '';
  avatarFile.value = null;
}

async function submitPlayer() {
  savingPlayer.value = true;
  try {
    let avatarId: number | undefined;
    if (avatarFile.value) {
      const uploaded = await api.uploadFile(avatarFile.value);
      avatarId = uploaded?.id;
    }

    const payload: Record<string, any> = {
      name: playerForm.name.trim(),
      nickname: playerForm.nickname.trim() || null,
      challonge_username: playerForm.challonge_username.trim() || null,
      bio: playerForm.bio.trim() || null,
    };
    if (avatarId) {
      payload.avatar = avatarId;
    }

    if (playerForm.documentId) {
      await api.updatePlayer(playerForm.documentId, payload as any);
      showToast('success', 'Đã cập nhật thông tin người chơi.');
    } else {
      await api.createPlayer(payload as any);
      showToast('success', 'Đã thêm người chơi mới.');
    }
    resetPlayerForm();
    await loadAll();
  } catch (err) {
    showToast('error', extractApiError(err));
  } finally {
    savingPlayer.value = false;
  }
}

async function removePlayer(p: Player) {
  if (!confirm(`Bạn chắc chắn muốn xóa người chơi "${p.name}"?`)) return;
  try {
    await api.deletePlayer(p.documentId);
    showToast('success', 'Đã xóa người chơi.');
    if (playerForm.documentId === p.documentId) resetPlayerForm();
    await loadAll();
  } catch (err) {
    showToast('error', extractApiError(err));
  }
}

// ===== LOAD ALL =====
async function loadAll() {
  try {
    const [sRes, tRes, pRes] = await Promise.all([
      api.getSeasons(),
      api.getTournaments(),
      api.getPlayers(),
    ]);
    seasons.value = sRes.data || [];
    tournaments.value = tRes.data || [];
    players.value = pRes.data || [];
    seasonsStore.seasons = seasons.value;

    if (!tournamentForm.season && seasons.value.length > 0) {
      tournamentForm.season = seasons.value[0].documentId;
    }
    if (!selectedTournamentId.value && tournaments.value.length > 0) {
      selectedTournamentId.value = tournaments.value[0].documentId;
      await loadSelectedTournamentScores();
    }
  } catch (err) {
    showToast('error', extractApiError(err));
  }
}

async function handleLogout() {
  auth.logout();
  await navigateTo('/admin/login');
}

onMounted(loadAll);
</script>
