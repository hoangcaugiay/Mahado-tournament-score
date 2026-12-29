<template>
  <div class="space-y-6">
    <!-- Top bar -->
    <header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div class="min-w-0 space-y-1.5">
        <div class="font-display text-xs font-bold uppercase tracking-[0.16em] text-accent">
          Trung tâm quản trị
        </div>
        <h1 class="mahado-display-title break-words">Quản trị</h1>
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

    <!-- Floating Toast -->
    <Teleport to="body">
      <Transition name="dropdown-pop">
        <div
          v-if="toast.message"
          class="fixed inset-x-3 bottom-4 z-50 flex items-center justify-between gap-3 rounded-lg border bg-surface px-4 py-3 text-sm shadow-xl sm:inset-x-auto sm:bottom-5 sm:right-5 sm:max-w-md"
          :class="
            toast.type === 'success'
              ? 'border-win/40 text-win'
              : 'border-loss/40 text-loss'
          "
          role="status"
          aria-live="polite"
        >
          <div class="flex min-w-0 items-center gap-2">
            <CheckCircle2 v-if="toast.type === 'success'" class="h-4 w-4 shrink-0" />
            <AlertCircle v-else class="h-4 w-4 shrink-0" />
            <span class="min-w-0 break-words [overflow-wrap:anywhere]">{{ toast.message }}</span>
          </div>
          <button
            type="button"
            class="shrink-0 text-xs font-semibold opacity-80 hover:opacity-100"
            @click="clearToast"
          >
            Đóng
          </button>
        </div>
      </Transition>
    </Teleport>

    <!-- Tabs -->
    <div class="flex gap-1 overflow-x-auto border-b border-line">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        type="button"
        class="-mb-px inline-flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 py-2 text-xs font-medium transition-colors sm:gap-2 sm:px-3.5 sm:py-2.5 sm:text-sm"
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
      <div class="mahado-card h-fit space-y-4 p-4 sm:p-5 lg:col-span-4">
        <h2 class="font-display text-lg font-bold uppercase tracking-wide text-ink">
          {{ seasonForm.documentId ? 'Chỉnh sửa mùa giải' : 'Tạo mùa giải mới' }}
        </h2>

        <form class="space-y-3.5" @submit.prevent="submitSeason">
          <div>
            <label class="mahado-label">Tên mùa giải *</label>
            <input
              v-model="seasonForm.name"
              required
              minlength="2"
              placeholder="Ví dụ: Season 2 - 2027"
              class="mahado-input"
            />
          </div>

          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label for="season-start-date" class="mahado-label">Ngày bắt đầu (tùy chọn)</label>
              <input
                id="season-start-date"
                v-model="seasonForm.startDateKey"
                type="date"
                class="mahado-input tabular-nums"
              />
            </div>
            <div>
              <label for="season-end-date" class="mahado-label">Ngày kết thúc (tùy chọn)</label>
              <input
                id="season-end-date"
                v-model="seasonForm.endDateKey"
                type="date"
                class="mahado-input tabular-nums"
              />
            </div>
          </div>

          <p
            v-if="!seasonForm.documentId"
            class="rounded-md border border-line bg-base px-3 py-2 text-xs text-muted"
          >
            Mùa giải mới sẽ ở trạng thái <strong class="text-ink">Sắp diễn ra</strong>. Sau khi tạo, bấm
            <strong class="text-win">Start Season</strong> để mở mùa giải.
          </p>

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
        <div class="flex items-center justify-between gap-2 border-b border-line px-3.5 py-3 sm:px-4 sm:py-3.5">
          <h2 class="text-sm font-semibold text-ink">
            Danh sách mùa giải <span class="tabular-nums text-muted">({{ seasons.length }})</span>
          </h2>
          <button
            type="button"
            class="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-accent hover:underline disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="refreshingAll"
            @click="refreshAllData"
          >
            <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': refreshingAll }" />
            {{ refreshingAll ? 'Đang làm mới…' : 'Làm mới' }}
          </button>
        </div>

        <div
          v-if="activeSeason"
          class="flex items-center gap-2 border-b border-line bg-win/5 px-4 py-2.5 text-xs text-muted"
        >
          <span class="h-2 w-2 shrink-0 rounded-full bg-win"></span>
          <span class="min-w-0 [overflow-wrap:anywhere]">
            Đang diễn ra: <strong class="text-ink">{{ activeSeason.name }}</strong>. Cần bấm
            <strong class="text-draw">End Season</strong> trước khi Start mùa giải khác.
          </span>
        </div>

        <div v-if="seasons.length === 0" class="px-4 py-12 text-center text-sm text-muted">
          Chưa có mùa giải nào.
        </div>
        <div v-else class="divide-y divide-line">
          <div
            v-for="s in seasons"
            :key="s.documentId"
            class="flex flex-col justify-between gap-3 p-3.5 transition-colors hover:bg-elevated/50 sm:flex-row sm:items-center sm:gap-4 sm:p-4"
          >
            <div class="min-w-0 space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="min-w-0 max-w-full [overflow-wrap:anywhere] font-semibold text-ink">{{ s.name }}</span>
                <StatusBadge :status="s.status" />
              </div>
              <div class="text-xs tabular-nums text-muted">
                <template v-if="s.start_date || s.end_date">
                  <template v-if="s.start_date">Bắt đầu: {{ formatDateTime(s.start_date) }}</template>
                  <template v-if="s.start_date && s.end_date"> · </template>
                  <template v-if="s.end_date">Kết thúc: {{ formatDateTime(s.end_date) }}</template>
                </template>
                <template v-else>
                  Chưa đặt ngày bắt đầu (bấm Start Season để ghi nhận thời gian bắt đầu)
                </template>
              </div>
              <p v-if="s.description" class="line-clamp-2 text-xs text-muted">{{ s.description }}</p>
            </div>

            <div class="flex shrink-0 flex-wrap items-center gap-1.5">
              <button
                v-if="s.status === 'upcoming'"
                type="button"
                class="mahado-action-btn mahado-action-win"
                :disabled="Boolean(activeSeason) || updatingSeasonStatusId === s.documentId"
                :title="activeSeason ? `Mùa ${activeSeason.name} đang diễn ra` : 'Bắt đầu mùa giải'"
                @click="startSeason(s)"
              >
                <Play class="h-3.5 w-3.5" />
                Start Season
              </button>
              <button
                v-if="s.status === 'active'"
                type="button"
                class="mahado-action-btn mahado-action-warn"
                :disabled="endingSeason"
                @click="openEndSeasonConfirm(s)"
              >
                <Flag class="h-3.5 w-3.5" />
                End Season
              </button>
              <button
                type="button"
                class="mahado-action-icon"
                title="Sửa"
                @click="editSeason(s)"
              >
                <Pencil class="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                class="mahado-action-icon-danger"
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
      <div class="mahado-card h-fit space-y-4 p-4 sm:p-5 lg:col-span-5">
        <h2 class="font-display text-lg font-bold uppercase tracking-wide text-ink">
          {{ tournamentForm.documentId ? 'Chỉnh sửa giải đấu' : 'Tạo giải đấu mới' }}
        </h2>

        <form class="space-y-3.5" @submit.prevent="submitTournament">
          <div>
            <label class="mahado-label">Link Challonge</label>
            <div class="flex flex-col gap-2 sm:flex-row">
              <input
                v-model="tournamentForm.challonge_url"
                placeholder="https://challonge.com/vi/Eft_1"
                class="mahado-input min-w-0 flex-1"
                @input="handleChallongeUrlInput"
              />
              <button
                type="button"
                class="mahado-action-btn mahado-action-accent w-full shrink-0 px-3 py-2 sm:w-auto sm:py-1.5"
                :disabled="previewingChallonge || !hasChallongeInput"
                @click="fetchChallongePreview(true)"
              >
                <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': previewingChallonge }" />
                {{ previewingChallonge ? 'Đang lấy…' : 'Lấy tên' }}
              </button>
            </div>
            <p class="mt-1 text-[11px] text-muted">
              Dán link giải Challonge để tự động lấy tên, người chơi và điểm vào hệ thống khi tạo.
            </p>
            <div
              v-if="challongePreview"
              class="mt-2 rounded-md border border-win/35 bg-win/10 px-3 py-2 text-xs text-win"
            >
              Tìm thấy: <strong>{{ challongePreview.tournament_name || challongePreview.challonge_slug }}</strong>
              · {{ challongePreview.participants_count }} người chơi · {{ challongePreview.total_rounds }} round
            </div>
            <div
              v-else-if="challongePreviewError"
              class="mt-2 rounded-md border border-loss/35 bg-loss/10 px-3 py-2 text-xs text-loss"
            >
              {{ challongePreviewError }}
            </div>
          </div>

          <div>
            <label class="mahado-label">
              Tên giải đấu {{ hasChallongeInput ? '(tự lấy từ Challonge nếu để trống)' : '*' }}
            </label>
            <input
              v-model="tournamentForm.name"
              :required="!hasChallongeInput"
              minlength="2"
              placeholder="Ví dụ: Edison Fun Tournament"
              class="mahado-input"
              @input="nameManuallyEdited = Boolean(tournamentForm.name.trim())"
            />
          </div>

          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div class="min-w-0">
              <label class="mahado-label">Thuộc mùa giải *</label>
              <select
                v-model="tournamentForm.season"
                required
                class="mahado-input min-w-0 max-w-full cursor-pointer truncate"
                :disabled="selectableSeasons.length === 0"
              >
                <option value="" disabled>
                  {{
                    activeSeasons.length === 0
                      ? 'Chưa có mùa giải đang active'
                      : 'Chọn mùa giải đang diễn ra'
                  }}
                </option>
                <option v-for="s in selectableSeasons" :key="s.documentId" :value="s.documentId">
                  {{ s.name }}{{ s.status !== 'active' ? ' (Đã kết thúc)' : '' }}
                </option>
              </select>
              <p v-if="activeSeasons.length === 0" class="mt-1 text-[11px] text-draw">
                Vào tab Mùa giải bấm Start Season để chọn mùa cho giải đấu mới.
              </p>
            </div>
            <div class="min-w-0">
              <label class="mahado-label">Ngạch giải (Tier)</label>
              <select v-model="tournamentForm.tier" class="mahado-input min-w-0 max-w-full cursor-pointer truncate">
                <option v-for="tier in TOURNAMENT_TIERS" :key="tier.value" :value="tier.value">
                  {{ tier.label }}
                </option>
              </select>
            </div>
          </div>

          <div>
            <div class="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label class="mahado-label mb-0">Format giải đấu *</label>
              <button
                type="button"
                class="text-xs font-semibold text-accent hover:underline"
                @click="formatManagerOpen = true"
              >
                + Thêm / Quản lý format
              </button>
            </div>
            <div class="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Format giải đấu">
              <button
                v-for="fmt in formatsStore.activeFormats"
                :key="fmt.slug"
                type="button"
                role="radio"
                :aria-checked="tournamentForm.format === fmt.slug"
                :aria-label="fmt.name"
                :title="fmt.name"
                class="flex h-11 items-center justify-center rounded-lg border px-3 transition-all"
                :class="
                  tournamentForm.format === fmt.slug
                    ? formatsStore.getFormatPalette(fmt.slug).activeTabClass
                    : 'border-line bg-base opacity-70 hover:border-line-strong hover:opacity-100'
                "
                @click="tournamentForm.format = fmt.slug"
              >
                <FormatIcon :format="fmt.slug" size="lg" />
              </button>
            </div>
          </div>

          <FormatManagerModal
            :open="formatManagerOpen"
            @close="formatManagerOpen = false"
            @saved="handleFormatSaved"
          />

          <div>
            <label class="mahado-label">Challonge Slug</label>
            <input
              v-model="tournamentForm.challonge_slug"
              placeholder="Tự điền từ Link Challonge"
              class="mahado-input"
            />
          </div>

          <div class="space-y-2.5 rounded-lg border border-line bg-base p-3 sm:p-3.5">
            <div class="text-xs font-semibold uppercase tracking-wider text-muted">
              Cấu hình điểm (scoring_rule)
            </div>
            <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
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
            <button
              type="submit"
              class="mahado-btn-primary flex-1"
              :disabled="savingTournament || (!tournamentForm.documentId && activeSeasons.length === 0)"
            >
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
        <div class="flex items-center justify-between gap-2 border-b border-line px-3.5 py-3 sm:px-4 sm:py-3.5">
          <h2 class="text-sm font-semibold text-ink">
            Danh sách giải đấu <span class="tabular-nums text-muted">({{ tournaments.length }})</span>
          </h2>
          <button
            type="button"
            class="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-accent hover:underline disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="refreshingAll"
            @click="refreshAllData"
          >
            <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': refreshingAll }" />
            {{ refreshingAll ? 'Đang làm mới…' : 'Làm mới' }}
          </button>
        </div>

        <div v-if="tournaments.length === 0" class="px-4 py-12 text-center text-sm text-muted">
          Chưa có giải đấu nào.
        </div>
        <div v-else class="divide-y divide-line">
          <div v-for="t in tournaments" :key="t.documentId" class="space-y-3 p-3.5 transition-colors hover:bg-elevated/50 sm:p-4">
            <div class="min-w-0 space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="min-w-0 max-w-full [overflow-wrap:anywhere] font-semibold text-ink">{{ t.name }}</span>
                <span class="rounded border border-accent/30 bg-accent/10 px-1.5 py-0.5 font-display text-[11px] font-bold uppercase tracking-wider text-accent">
                  {{ tierShortLabel(t.tier) }}
                </span>
                <FormatBadge :format="t.format" size="xs" />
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
                class="inline-flex max-w-full items-center gap-1 text-xs text-accent hover:underline"
              >
                <ExternalLink class="h-3 w-3 shrink-0" />
                <span class="truncate">{{ t.challonge_slug || t.challonge_url }}</span>
              </a>
            </div>

            <div class="flex flex-wrap items-center gap-1.5">
              <NuxtLink
                :to="`/tournaments/${t.documentId}`"
                class="mahado-action-btn mahado-action-neutral"
              >
                <Eye class="h-3.5 w-3.5" />
                Xem chi tiết
              </NuxtLink>

              <button
                type="button"
                class="mahado-action-btn mahado-action-accent"
                :disabled="syncingId === t.documentId || !(t.challonge_url || t.challonge_slug)"
                :title="
                  !(t.challonge_url || t.challonge_slug)
                    ? 'Chưa có Link hoặc Slug Challonge để đồng bộ'
                    : 'Đồng bộ kết quả từ Challonge'
                "
                @click="syncChallonge(t)"
              >
                <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': syncingId === t.documentId }" />
                {{ syncingId === t.documentId ? 'Đang đồng bộ…' : 'Sync từ Challonge' }}
              </button>

              <button
                type="button"
                class="mahado-action-btn mahado-action-neutral"
                @click="openScoreEntryFor(t.documentId)"
              >
                <Grid class="h-3.5 w-3.5" />
                Nhập điểm
              </button>

              <button
                v-if="t.status === 'upcoming'"
                type="button"
                class="mahado-action-btn mahado-action-win"
                @click="changeTournamentStatus(t, 'ongoing')"
              >
                <Play class="h-3.5 w-3.5" />
                Start
              </button>

              <button
                v-if="t.status !== 'completed'"
                type="button"
                class="mahado-action-btn mahado-action-warn"
                @click="changeTournamentStatus(t, 'completed')"
              >
                <CheckCircle2 class="h-3.5 w-3.5" />
                Complete
              </button>

              <button
                type="button"
                class="mahado-action-icon"
                title="Sửa"
                @click="editTournament(t)"
              >
                <Pencil class="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                class="mahado-action-icon-danger"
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
      <div class="mahado-card flex flex-col justify-between gap-3.5 p-3.5 sm:flex-row sm:items-center sm:gap-4 sm:p-4">
        <div class="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <label class="whitespace-nowrap text-xs font-semibold uppercase tracking-wider text-muted">
            Giải đấu
          </label>
          <select
            v-model="selectedTournamentId"
            class="mahado-input min-w-0 w-full max-w-full cursor-pointer truncate sm:max-w-md"
            @change="loadSelectedTournamentScores"
          >
            <option value="" disabled>Chọn một giải đấu…</option>
            <option v-for="t in tournaments" :key="t.documentId" :value="t.documentId">
              {{ t.name }} ({{ t.season?.name || '—' }})
            </option>
          </select>
        </div>

        <div class="flex flex-wrap items-center gap-4">
          <div
            v-if="selectedTournament?.scoring_rule"
            class="flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums text-muted"
          >
            <span>W <strong class="font-semibold text-win">{{ selectedTournament.scoring_rule.win ?? 1 }}</strong></span>
            <span>D <strong class="font-semibold text-draw">{{ selectedTournament.scoring_rule.draw ?? 0.5 }}</strong></span>
            <span>L <strong class="font-semibold text-loss">{{ selectedTournament.scoring_rule.loss ?? 0 }}</strong></span>
            <span>BYE <strong class="font-semibold text-accent">{{ selectedTournament.scoring_rule.bye ?? 1 }}</strong></span>
          </div>

          <button
            type="button"
            class="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="refreshingAll || loadingScores"
            @click="refreshAllData"
          >
            <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': refreshingAll || loadingScores }" />
            {{ refreshingAll || loadingScores ? 'Đang làm mới…' : 'Làm mới' }}
          </button>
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
        :key="selectedTournamentId"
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
      <div class="mahado-card h-fit space-y-4 p-4 sm:p-5 lg:col-span-4">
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
            <div
              v-if="existingAvatarUrl && !removeExistingAvatar && !avatarFile"
              class="mb-2 flex items-center gap-3 rounded-lg border border-line bg-base p-2"
            >
              <img
                :src="existingAvatarUrl"
                alt="Avatar hiện tại"
                class="h-10 w-10 rounded-full border border-line object-cover"
              />
              <span class="flex-1 truncate text-xs text-muted">Ảnh đại diện hiện tại</span>
              <button
                type="button"
                class="text-xs font-medium text-loss hover:underline"
                @click="removeExistingAvatar = true"
              >
                Xóa ảnh
              </button>
            </div>
            <p v-else-if="removeExistingAvatar && !avatarFile" class="mb-2 flex items-center justify-between text-xs text-draw">
              <span>Ảnh đại diện sẽ bị xóa khi lưu.</span>
              <button type="button" class="text-accent hover:underline" @click="removeExistingAvatar = false">
                Hoàn tác
              </button>
            </p>
            <input
              ref="avatarInputRef"
              type="file"
              accept="image/*"
              class="block w-full cursor-pointer text-xs text-muted file:mr-3 file:rounded-md file:border file:border-line file:bg-elevated file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-ink hover:file:border-accent"
              @change="onAvatarSelected"
            />
            <div v-if="avatarFile" class="mt-1.5 flex items-center justify-between gap-2 text-xs text-win">
              <span class="truncate">Đã chọn: {{ avatarFile.name }}</span>
              <button type="button" class="shrink-0 text-muted hover:text-ink" @click="clearSelectedAvatarFile">
                Bỏ chọn
              </button>
            </div>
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
        <div class="flex items-center justify-between gap-2 border-b border-line px-3.5 py-3 sm:px-4 sm:py-3.5">
          <h2 class="text-sm font-semibold text-ink">
            Danh sách người chơi <span class="tabular-nums text-muted">({{ players.length }})</span>
          </h2>
          <button
            type="button"
            class="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-accent hover:underline disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="refreshingAll"
            @click="refreshAllData"
          >
            <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': refreshingAll }" />
            {{ refreshingAll ? 'Đang làm mới…' : 'Làm mới' }}
          </button>
        </div>

        <div v-if="players.length === 0" class="px-4 py-12 text-center text-sm text-muted">
          Chưa có người chơi nào.
        </div>
        <div v-else class="divide-y divide-line">
          <div
            v-for="p in players"
            :key="p.documentId"
            class="flex items-center justify-between gap-2.5 px-3 py-3 transition-colors hover:bg-elevated/50 sm:gap-4 sm:px-4"
          >
            <div class="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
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
                class="mahado-action-icon"
                title="Sửa"
                @click="editPlayer(p)"
              >
                <Pencil class="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                class="mahado-action-icon-danger"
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

    <!-- ================= TAB 5: ADMINS (TOURNAMENT_ADMIN ONLY) ================= -->
    <section v-if="auth.isAdmin && activeTab === 'admins'">
      <AdminInvitePanel @toast="showToast" />
    </section>

    <!-- Confirm End Season Modal -->
    <Teleport to="body">
      <Transition name="modal-fade">
        <div
          v-if="confirmEndSeasonTarget"
          class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2.5 sm:p-4"
          @click.self="closeEndSeasonConfirm"
        >
          <div
            class="modal-panel flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-line-strong bg-surface shadow-xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="end-season-modal-title"
          >
            <div class="h-1 w-full shrink-0 bg-amber-500"></div>

            <div class="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
              <div class="flex items-start justify-between gap-3">
                <div class="flex min-w-0 items-start gap-3">
                  <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-draw/40 bg-draw/15 text-draw">
                    <AlertTriangle class="h-5 w-5" />
                  </div>
                  <div class="min-w-0 space-y-1">
                    <h3
                      id="end-season-modal-title"
                      class="break-words font-display text-lg font-bold uppercase tracking-wide text-ink sm:text-xl"
                    >
                      Xác nhận kết thúc mùa giải
                    </h3>
                    <p class="text-xs text-muted">
                      Thao tác này sẽ đóng mùa giải hiện tại.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  class="mahado-action-icon shrink-0"
                  title="Đóng"
                  :disabled="endingSeason"
                  @click="closeEndSeasonConfirm"
                >
                  <X class="h-4 w-4" />
                </button>
              </div>

              <div class="rounded-lg border border-line bg-base p-3.5 space-y-1.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="font-semibold text-ink">{{ confirmEndSeasonTarget.name }}</span>
                  <StatusBadge :status="confirmEndSeasonTarget.status" />
                </div>
                <div class="text-xs tabular-nums text-muted">
                  {{
                    confirmEndSeasonTarget.start_date
                      ? `Bắt đầu: ${formatDateTime(confirmEndSeasonTarget.start_date)}`
                      : 'Chưa ghi nhận ngày bắt đầu'
                  }}
                </div>
              </div>

              <p class="text-xs leading-relaxed text-muted">
                Hệ thống sẽ ghi nhận thời gian kết thúc ngay lúc này và chuyển mùa giải sang trạng thái
                <strong class="text-ink">Đã kết thúc (ended)</strong>. Sau khi xác nhận, bạn mới có thể bấm
                <strong class="text-win">Start Season</strong> cho mùa giải khác.
              </p>
            </div>

            <div class="flex shrink-0 flex-col-reverse gap-2.5 border-t border-line bg-elevated/40 px-4 py-3 sm:flex-row sm:justify-end sm:px-6 sm:py-4">
              <button
                type="button"
                class="mahado-btn-secondary"
                :disabled="endingSeason"
                @click="closeEndSeasonConfirm"
              >
                Hủy
              </button>
              <button
                type="button"
                class="mahado-btn-warn"
                :disabled="endingSeason"
                @click="confirmEndSeason"
              >
                <Flag class="h-4 w-4" />
                {{ endingSeason ? 'Đang kết thúc…' : 'Xác nhận End Season' }}
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import {
  LogOut,
  CalendarRange,
  Swords,
  Grid,
  Users,
  ShieldCheck,
  Pencil,
  Trash2,
  Save,
  Play,
  Flag,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  X,
  Eye,
} from 'lucide-vue-next';
import type { Component } from 'vue';
import { useAuthStore } from '~/stores/auth';
import { useSeasonsStore } from '~/stores/seasons';
import { useTournamentDataStore } from '~/stores/tournamentData';
import { extractApiError } from '~/composables/useApi';
import type { AdminTabKey } from '~/utils/auth';
import { getVisibleAdminTabs } from '~/utils/auth';
import type {
  MatchResult,
  Player,
  RoundScore,
  Season,
  SeasonStatus,
  ScoringRule,
  Tournament,
  TournamentFormat,
  TournamentFormatItem,
  TournamentStatus,
  TournamentTier,
} from '~/types';
import { useFormatsStore } from '~/stores/formats';
import {
  DEFAULT_SCORING_RULE,
  extractChallongeSlug,
  formatDateTime,
  getInitials,
  normalizeTier,
  normalizeTournamentFormat,
  tierShortLabel,
  TOURNAMENT_TIERS,
} from '~/utils/format';
import { fromVnDateAndTime, toVnDateKey } from '~/utils/calendar';

definePageMeta({
  middleware: ['auth'],
});

const auth = useAuthStore();
const seasonsStore = useSeasonsStore();
const formatsStore = useFormatsStore();
const dataStore = useTournamentDataStore();
const api = useApi();

const formatManagerOpen = ref(false);
function handleFormatSaved(item: TournamentFormatItem) {
  if (item?.slug) {
    tournamentForm.format = item.slug;
  }
}

const TAB_ICONS: Record<AdminTabKey, Component> = {
  seasons: CalendarRange,
  tournaments: Swords,
  scores: Grid,
  players: Users,
  admins: ShieldCheck,
};

const tabs = computed(() =>
  getVisibleAdminTabs(auth.isAdmin).map((tab) => ({
    ...tab,
    icon: TAB_ICONS[tab.key],
  }))
);

const activeTab = ref<AdminTabKey>('seasons');

watch(
  () => auth.isAdmin,
  (isAdmin) => {
    if (!isAdmin && activeTab.value === 'admins') {
      activeTab.value = 'seasons';
    }
  },
  { immediate: true }
);

const seasons = ref<Season[]>([]);
const tournaments = ref<Tournament[]>([]);
const players = ref<Player[]>([]);

const toast = reactive<{ type: 'success' | 'error'; message: string }>({
  type: 'success',
  message: '',
});
let toastTimer: ReturnType<typeof setTimeout> | null = null;

function clearToast() {
  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }
  toast.message = '';
}

function showToast(type: 'success' | 'error', message: string) {
  if (toastTimer) clearTimeout(toastTimer);
  toast.type = type;
  toast.message = message;
  toastTimer = setTimeout(() => {
    toast.message = '';
    toastTimer = null;
  }, 4500);
}

// ===== SEASONS =====
const savingSeason = ref(false);
const updatingSeasonStatusId = ref('');
const confirmEndSeasonTarget = ref<Season | null>(null);
const endingSeason = ref(false);

const activeSeason = computed(() => seasons.value.find((s) => s.status === 'active') || null);

const seasonForm = reactive({
  documentId: '',
  name: '',
  startDateKey: '',
  endDateKey: '',
  description: '',
});

function resetSeasonForm() {
  seasonForm.documentId = '';
  seasonForm.name = '';
  seasonForm.startDateKey = '';
  seasonForm.endDateKey = '';
  seasonForm.description = '';
}

function editSeason(s: Season) {
  seasonForm.documentId = s.documentId;
  seasonForm.name = s.name;
  seasonForm.startDateKey = toVnDateKey(s.start_date);
  seasonForm.endDateKey = toVnDateKey(s.end_date);
  seasonForm.description = s.description || '';
}

function makeUniqueSlug(name: string, existingSlugs: Array<string | undefined | null>): string {
  const base =
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `item-${Date.now()}`;

  const used = new Set(existingSlugs.filter(Boolean).map((s) => String(s).toLowerCase()));
  let candidate = base;
  let suffix = 1;
  while (used.has(candidate.toLowerCase())) {
    suffix += 1;
    candidate = `${base}-${suffix}`;
  }
  return candidate;
}

async function submitSeason() {
  savingSeason.value = true;
  try {
    const trimmedName = seasonForm.name.trim();
    if (trimmedName.length < 2) {
      showToast('error', 'Tên mùa giải phải có ít nhất 2 ký tự (ví dụ: Season 1 - 2027).');
      return;
    }

    if (seasonForm.startDateKey && seasonForm.endDateKey && seasonForm.startDateKey > seasonForm.endDateKey) {
      showToast('error', 'Ngày kết thúc mùa giải phải lớn hơn hoặc bằng ngày bắt đầu.');
      return;
    }

    const startDateIso = seasonForm.startDateKey
      ? fromVnDateAndTime(seasonForm.startDateKey, '00:00')
      : null;
    const endDateIso = seasonForm.endDateKey
      ? fromVnDateAndTime(seasonForm.endDateKey, '23:59')
      : null;

    if (seasonForm.documentId) {
      await api.updateSeason(seasonForm.documentId, {
        name: trimmedName,
        start_date: startDateIso,
        end_date: endDateIso,
        description: seasonForm.description.trim() || null,
      });
      showToast('success', 'Đã cập nhật mùa giải.');
    } else {
      await api.createSeason({
        name: trimmedName,
        slug: makeUniqueSlug(
          trimmedName,
          seasons.value.map((s) => s.slug)
        ),
        start_date: startDateIso,
        end_date: endDateIso,
        status: 'upcoming',
        description: seasonForm.description.trim() || null,
      });
      showToast('success', 'Đã tạo mùa giải mới. Bấm "Start Season" khi sẵn sàng mở mùa.');
    }
    resetSeasonForm();
    dataStore.invalidateAll();
    await loadAll();
  } catch (err) {
    showToast('error', extractApiError(err));
  } finally {
    savingSeason.value = false;
  }
}

async function startSeason(s: Season) {
  if (activeSeason.value && activeSeason.value.documentId !== s.documentId) {
    showToast(
      'error',
      `Hiện đang có mùa giải "${activeSeason.value.name}" hoạt động. Vui lòng End mùa giải đó trước.`
    );
    return;
  }
  updatingSeasonStatusId.value = s.documentId;
  try {
    await api.updateSeason(s.documentId, {
      status: 'active',
      start_date: s.start_date || new Date().toISOString(),
    });
    dataStore.invalidateAll();
    showToast('success', `Đã bắt đầu mùa giải "${s.name}".`);
    await loadAll();
  } catch (err) {
    showToast('error', extractApiError(err));
  } finally {
    updatingSeasonStatusId.value = '';
  }
}

function openEndSeasonConfirm(s: Season) {
  confirmEndSeasonTarget.value = s;
}

function closeEndSeasonConfirm() {
  if (endingSeason.value) return;
  confirmEndSeasonTarget.value = null;
}

async function confirmEndSeason() {
  const target = confirmEndSeasonTarget.value;
  if (!target) return;

  endingSeason.value = true;
  try {
    await api.updateSeason(target.documentId, {
      status: 'ended',
      end_date: target.end_date || new Date().toISOString(),
    });
    confirmEndSeasonTarget.value = null;
    dataStore.invalidateAll();
    showToast('success', `Đã kết thúc mùa giải "${target.name}".`);
    await loadAll();
  } catch (err) {
    showToast('error', extractApiError(err));
  } finally {
    endingSeason.value = false;
  }
}

async function removeSeason(s: Season) {
  if (!confirm(`Bạn chắc chắn muốn xóa mùa giải "${s.name}"?`)) return;
  try {
    await api.deleteSeason(s.documentId);
    dataStore.invalidateAll();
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
const previewingChallonge = ref(false);
const nameManuallyEdited = ref(false);
const challongePreview = ref<{
  challonge_slug: string;
  tournament_name: string | null;
  status: TournamentStatus;
  start_date: string | null;
  participants_count: number;
  total_rounds: number;
  entries_count: number;
} | null>(null);
const challongePreviewError = ref('');
let previewTimer: ReturnType<typeof setTimeout> | null = null;

const tournamentForm = reactive({
  documentId: '',
  name: '',
  season: '',
  tier: 'weekly' as TournamentTier,
  format: 'edison' as TournamentFormat,
  challonge_url: '',
  challonge_slug: '',
  scoring_rule: { ...DEFAULT_SCORING_RULE } as ScoringRule,
});

const activeSeasons = computed(() => seasons.value.filter((s) => s.status === 'active'));
const selectableSeasons = computed(() => {
  if (!tournamentForm.documentId || !tournamentForm.season) {
    return activeSeasons.value;
  }
  const alreadyIncluded = activeSeasons.value.some(
    (s) => s.documentId === tournamentForm.season
  );
  if (alreadyIncluded) return activeSeasons.value;
  const currentSeason = seasons.value.find((s) => s.documentId === tournamentForm.season);
  return currentSeason ? [currentSeason, ...activeSeasons.value] : activeSeasons.value;
});

const hasChallongeInput = computed(() =>
  Boolean(tournamentForm.challonge_url.trim() || tournamentForm.challonge_slug.trim())
);

async function fetchChallongePreview(forceToast = false) {
  const url = tournamentForm.challonge_url.trim();
  const slugInput = tournamentForm.challonge_slug.trim();
  const extracted = slugInput || extractChallongeSlug(url) || '';
  if (!extracted) {
    challongePreview.value = null;
    challongePreviewError.value = '';
    return;
  }

  previewingChallonge.value = true;
  challongePreviewError.value = '';
  try {
    const preview = await api.previewChallonge({
      challonge_url: url || undefined,
      challonge_slug: slugInput || undefined,
      scoring_rule: { ...tournamentForm.scoring_rule },
    });
    challongePreview.value = preview;
    if (preview.challonge_slug) {
      tournamentForm.challonge_slug = preview.challonge_slug;
    }
    if (
      preview.tournament_name &&
      (forceToast || !tournamentForm.name.trim() || !nameManuallyEdited.value)
    ) {
      tournamentForm.name = preview.tournament_name;
      nameManuallyEdited.value = false;
    }
  } catch (err) {
    challongePreview.value = null;
    const msg = extractApiError(err);
    challongePreviewError.value = msg;
    if (forceToast) showToast('error', msg);
  } finally {
    previewingChallonge.value = false;
  }
}

function handleChallongeUrlInput() {
  const slug = extractChallongeSlug(tournamentForm.challonge_url);
  tournamentForm.challonge_slug = slug || '';
  challongePreview.value = null;
  challongePreviewError.value = '';

  if (previewTimer) clearTimeout(previewTimer);
  if (!slug || tournamentForm.documentId) return;

  previewTimer = setTimeout(() => {
    fetchChallongePreview(false);
  }, 450);
}

function resetTournamentForm() {
  if (previewTimer) clearTimeout(previewTimer);
  tournamentForm.documentId = '';
  tournamentForm.name = '';
  tournamentForm.season = activeSeason.value?.documentId || '';
  tournamentForm.tier = 'weekly';
  tournamentForm.format = 'edison';
  tournamentForm.challonge_url = '';
  tournamentForm.challonge_slug = '';
  tournamentForm.scoring_rule = { ...DEFAULT_SCORING_RULE };
  challongePreview.value = null;
  challongePreviewError.value = '';
  nameManuallyEdited.value = false;
}

function editTournament(t: Tournament) {
  if (previewTimer) clearTimeout(previewTimer);
  tournamentForm.documentId = t.documentId;
  tournamentForm.name = t.name;
  tournamentForm.season = t.season?.documentId || '';
  tournamentForm.tier = normalizeTier(t.tier);
  tournamentForm.format = normalizeTournamentFormat(t.format);
  tournamentForm.challonge_url = t.challonge_url || '';
  tournamentForm.challonge_slug = t.challonge_slug || '';
  tournamentForm.scoring_rule = {
    ...DEFAULT_SCORING_RULE,
    ...(t.scoring_rule || {}),
  };
  challongePreview.value = null;
  challongePreviewError.value = '';
  nameManuallyEdited.value = true;
}

async function submitTournament() {
  savingTournament.value = true;
  try {
    const trimmedName = tournamentForm.name.trim();
    const challongeUrl = tournamentForm.challonge_url.trim() || null;
    const challongeSlug =
      tournamentForm.challonge_slug.trim() ||
      extractChallongeSlug(tournamentForm.challonge_url) ||
      null;

    if (!challongeUrl && !challongeSlug && trimmedName.length < 2) {
      showToast('error', 'Nhập tên giải đấu (tối thiểu 2 ký tự) hoặc dán Link Challonge.');
      return;
    }

    const basePayload = {
      ...(trimmedName ? { name: trimmedName } : {}),
      season: tournamentForm.season || null,
      tier: tournamentForm.tier,
      format: tournamentForm.format,
      challonge_url: challongeUrl,
      challonge_slug: challongeSlug,
      scoring_rule: { ...tournamentForm.scoring_rule },
    };

    if (tournamentForm.documentId) {
      if (trimmedName.length < 2) {
        showToast('error', 'Tên giải đấu phải có ít nhất 2 ký tự.');
        return;
      }
      await api.updateTournament(tournamentForm.documentId, {
        ...basePayload,
        name: trimmedName,
      });
      showToast('success', 'Đã cập nhật giải đấu.');
    } else {
      const slugSeed = trimmedName || challongeSlug || `tournament-${Date.now()}`;
      const res = await api.createTournament({
        ...basePayload,
        slug: makeUniqueSlug(
          slugSeed,
          tournaments.value.map((t) => t.slug)
        ),
      });
      const syncMsg = res?.meta?.sync?.message;
      showToast('success', syncMsg || 'Đã tạo giải đấu mới.');
    }
    resetTournamentForm();
    dataStore.invalidateAll();
    await loadAll();
    if (selectedTournamentId.value) {
      await loadSelectedTournamentScores();
    }
  } catch (err) {
    showToast('error', extractApiError(err));
  } finally {
    savingTournament.value = false;
  }
}

async function changeTournamentStatus(t: Tournament, status: TournamentStatus) {
  try {
    await api.updateTournament(t.documentId, { status });
    dataStore.invalidateAll();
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
    dataStore.invalidateAll();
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
    dataStore.invalidateAll();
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
    result: MatchResult | null;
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
    dataStore.invalidateAll();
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
const avatarInputRef = ref<HTMLInputElement | null>(null);
const existingAvatarUrl = ref<string | null>(null);
const removeExistingAvatar = ref(false);
const playerForm = reactive({
  documentId: '',
  name: '',
  nickname: '',
  challonge_username: '',
  bio: '',
});

function clearSelectedAvatarFile() {
  avatarFile.value = null;
  if (avatarInputRef.value) {
    avatarInputRef.value.value = '';
  }
}

function onAvatarSelected(event: Event) {
  const input = event.target as HTMLInputElement;
  avatarFile.value = input.files?.[0] || null;
  if (avatarFile.value) {
    removeExistingAvatar.value = false;
  }
}

function resetPlayerForm() {
  playerForm.documentId = '';
  playerForm.name = '';
  playerForm.nickname = '';
  playerForm.challonge_username = '';
  playerForm.bio = '';
  existingAvatarUrl.value = null;
  removeExistingAvatar.value = false;
  clearSelectedAvatarFile();
}

function editPlayer(p: Player) {
  playerForm.documentId = p.documentId;
  playerForm.name = p.name;
  playerForm.nickname = p.nickname || '';
  playerForm.challonge_username = p.challonge_username || '';
  playerForm.bio = p.bio || '';
  existingAvatarUrl.value = api.getMediaUrl(p.avatar?.url);
  removeExistingAvatar.value = false;
  clearSelectedAvatarFile();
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
    } else if (playerForm.documentId && removeExistingAvatar.value) {
      payload.avatar = null;
    }

    if (playerForm.documentId) {
      await api.updatePlayer(playerForm.documentId, payload as any);
      showToast('success', 'Đã cập nhật thông tin người chơi.');
    } else {
      await api.createPlayer(payload as any);
      showToast('success', 'Đã thêm người chơi mới.');
    }
    resetPlayerForm();
    dataStore.invalidateAll();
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
    dataStore.invalidateAll();
    showToast('success', 'Đã xóa người chơi.');
    if (playerForm.documentId === p.documentId) resetPlayerForm();
    await loadAll();
  } catch (err) {
    showToast('error', extractApiError(err));
  }
}

// ===== LOAD ALL =====
const refreshingAll = ref(false);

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
    seasonsStore.setSeasonsFromAdmin(seasons.value);

    if (!tournamentForm.season || !activeSeasons.value.some((s) => s.documentId === tournamentForm.season)) {
      tournamentForm.season = activeSeason.value?.documentId || '';
    }
    if (!selectedTournamentId.value && tournaments.value.length > 0) {
      selectedTournamentId.value = tournaments.value[0].documentId;
      await loadSelectedTournamentScores();
    }
  } catch (err) {
    showToast('error', extractApiError(err));
  }
}

async function refreshAllData() {
  if (refreshingAll.value) return;
  refreshingAll.value = true;
  try {
    await loadAll();
    if (activeTab.value === 'scores' && selectedTournamentId.value) {
      await loadSelectedTournamentScores();
    }
  } finally {
    refreshingAll.value = false;
  }
}

async function handleLogout() {
  auth.logout();
  await navigateTo('/admin/login');
}

function handleGlobalKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && confirmEndSeasonTarget.value) {
    closeEndSeasonConfirm();
  }
}

onMounted(() => {
  dataStore.activeRouteContext = { kind: 'other' };
  document.addEventListener('keydown', handleGlobalKeydown);
  loadAll();
});

onBeforeUnmount(() => {
  document.removeEventListener('keydown', handleGlobalKeydown);
  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }
  if (previewTimer) {
    clearTimeout(previewTimer);
    previewTimer = null;
  }
});
</script>
