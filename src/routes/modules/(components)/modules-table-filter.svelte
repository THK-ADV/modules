<script lang="ts">
  import { browser } from '$app/env'
  import { onDestroy } from 'svelte'
  import FilterOption from '#lib/components/filter-option.svelte'
  import {
    applyModuleFilterShareStateToSearchParams,
    clearModuleFilterShareParams
  } from '#lib/settings/module-filter-share-url.js'
  import { StudyProgramFilter } from '#lib/components/study-program-filter/index.js'
  import { Badge } from '#lib/components/ui/badge/index.js'
  import { Button } from '#lib/components/ui/button/index.js'
  import * as Collapsible from '#lib/components/ui/collapsible/index.js'
  import { Input } from '#lib/components/ui/input/index.js'
  import { IsMobile } from '#lib/hooks/is-mobile.svelte.js'
  import { moduleFilter } from '#lib/stores/module-filter.svelte.js'
  import { cn } from '#lib/utils.js'
  import { Check, ChevronDown, Copy, Funnel, Search, X } from '@lucide/svelte'

  let showReset = $derived.by(() => {
    const {
      selectedStudyPrograms,
      selectedIdentities,
      selectedSemester,
      selectedModuleTypes,
      selectedModuleStatus,
      title
    } = moduleFilter

    return (
      selectedStudyPrograms.length > 0 ||
      selectedIdentities.length > 0 ||
      selectedSemester.length > 0 ||
      selectedModuleTypes.length > 0 ||
      selectedModuleStatus.length > 0 ||
      title.length > 0
    )
  })

  // Mobile handling

  let filtersOpen = $state(false)

  const isMobile = new IsMobile()

  let activeFilterDimensions = $derived.by(() => {
    const {
      selectedStudyPrograms,
      selectedIdentities,
      selectedSemester,
      selectedModuleTypes,
      selectedModuleStatus
    } = moduleFilter

    let count = 0
    if (selectedStudyPrograms.length > 0) {
      count++
    }
    if (selectedSemester.length > 0) {
      count++
    }
    if (selectedIdentities.length > 0) {
      count++
    }
    if (selectedModuleTypes.length > 0) {
      count++
    }
    if (selectedModuleStatus.length > 0) {
      count++
    }
    return count
  })

  // Quick search

  let searchInputEl: HTMLInputElement | null = $state(null)

  function handleGlobalKeydown(e: KeyboardEvent) {
    // Press `/` to focus the search input.
    if (e.key === '/') {
      const target = e.target
      // Don't hijack typing in inputs/contenteditable elements (e.g. filter popovers).
      if (target instanceof HTMLElement) {
        if (
          target.isContentEditable ||
          target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT'
        ) {
          return
        }
      }

      if (document.activeElement !== searchInputEl) {
        e.preventDefault()
        searchInputEl?.focus()
        return
      }
    }
    // Press `Esc` to clear search when the input is focused.
    if (e.key === 'Escape' && document.activeElement === searchInputEl) {
      e.preventDefault()
      moduleFilter.title = ''
      searchInputEl?.blur()
    }
  }

  let shareStatus = $state<'idle' | 'copied' | 'error'>('idle')
  let shareFeedbackTimeout: ReturnType<typeof setTimeout> | null = null
  let showSearchShortcut = $derived(moduleFilter.title.trim().length === 0)

  function resetShareFeedbackAfterDelay() {
    if (shareFeedbackTimeout !== null) {
      clearTimeout(shareFeedbackTimeout)
    }
    shareFeedbackTimeout = setTimeout(() => {
      shareStatus = 'idle'
      shareFeedbackTimeout = null
    }, 2000)
  }

  onDestroy(() => {
    if (shareFeedbackTimeout !== null) {
      clearTimeout(shareFeedbackTimeout)
    }
  })

  async function shareCurrentSelection() {
    if (!browser) {
      return
    }

    const shareUrl = new URL(window.location.href)
    applyModuleFilterShareStateToSearchParams(shareUrl.searchParams, moduleFilter.shareState)
    const shareText = shareUrl.toString()

    try {
      await navigator.clipboard.writeText(shareText)
      shareStatus = 'copied'
    } catch {
      const helper = document.createElement('textarea')
      helper.value = shareText
      helper.setAttribute('readonly', 'true')
      helper.style.position = 'fixed'
      helper.style.opacity = '0'
      helper.style.pointerEvents = 'none'
      document.body.appendChild(helper)
      helper.select()
      helper.setSelectionRange(0, helper.value.length)

      const copiedWithFallback = document.execCommand('copy')
      document.body.removeChild(helper)

      if (copiedWithFallback) {
        shareStatus = 'copied'
      } else {
        window.prompt('Link manuell kopieren:', shareText)
        shareStatus = 'error'
      }
    }

    resetShareFeedbackAfterDelay()
  }

  function resetFilters() {
    if (!browser) {
      moduleFilter.clearSelections()
      return
    }

    if (!moduleFilter.temporaryShareSession) {
      moduleFilter.clearSelections()
      return
    }

    moduleFilter.setTemporaryShareSession(false)
    const cleanUrl = new URL(window.location.href)
    clearModuleFilterShareParams(cleanUrl.searchParams)
    history.replaceState(history.state, '', cleanUrl.toString())
  }
</script>

<svelte:window onkeydown={handleGlobalKeydown} />

{#snippet filterOptions()}
  <StudyProgramFilter
    displayVariant={5}
    filterValues={moduleFilter.selectedStudyPrograms}
    handleSelect={moduleFilter.selectStudyProgram}
    title="Studiengang"
    options={moduleFilter.studyPrograms}
    clearFilters={moduleFilter.clearSelectedStudyPrograms}
  />
  <FilterOption
    filterValues={moduleFilter.selectedSemester}
    handleSelect={moduleFilter.selectSemester}
    title="Semester"
    options={moduleFilter.semester}
    clearFilters={moduleFilter.clearSelectedSemester}
  />
  <FilterOption
    filterValues={moduleFilter.selectedIdentities}
    handleSelect={moduleFilter.selectIdentity}
    title="Modulverantwortliche"
    options={moduleFilter.identities}
    clearFilters={moduleFilter.clearSelectedIdentities}
  />
  <FilterOption
    filterValues={moduleFilter.selectedModuleTypes}
    handleSelect={moduleFilter.selectModuleType}
    title="Modulart"
    options={moduleFilter.moduleTypes}
    clearFilters={moduleFilter.clearSelectedModuleTypes}
  />
  <FilterOption
    filterValues={moduleFilter.selectedModuleStatus}
    handleSelect={moduleFilter.selectModuleStatus}
    title="Status"
    options={moduleFilter.moduleStatus}
    clearFilters={moduleFilter.clearSelectedModuleStatus}
  />
{/snippet}

<div class="min-w-0 space-y-4">
  {#if isMobile.current}
    <Collapsible.Root bind:open={filtersOpen} class="min-w-0">
      <!-- Search + Mobile Filter Toggle -->
      <div class="flex min-w-0 items-center gap-2">
        <div
          class="text-muted-foreground hidden shrink-0 items-center gap-2 text-sm font-medium md:flex md:w-16"
        >
          <Search class="size-4" />
          <span>Suche</span>
        </div>
        <div class="w-full min-w-0 flex-1 md:w-auto">
          <div class="relative">
            <Input
              placeholder="Suche nach Name oder Kürzel…"
              class={cn(
                'border-muted-foreground/20 focus-visible:border-primary focus-visible:ring-primary/20 h-10 w-full border-2 text-sm transition-colors focus-visible:ring-2 md:max-w-md',
                showSearchShortcut ? 'pr-10' : 'pr-3'
              )}
              type="search"
              bind:value={moduleFilter.title}
              bind:ref={searchInputEl}
            />
            {#if showSearchShortcut}
              <kbd
                class="bg-muted text-muted-foreground pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded px-1.5 py-0.5 text-xs font-medium"
              >
                /
              </kbd>
            {/if}
          </div>
        </div>

        <Collapsible.Trigger>
          {#snippet child({ props })}
            <Button
              {...props}
              variant="outline"
              class="border-muted-foreground/25 hover:bg-muted/50 h-10 w-auto justify-between gap-2 border-2 border-dashed px-2.5 font-medium"
              type="button"
            >
              <span class="flex min-w-0 items-center gap-2">
                <Funnel class="text-muted-foreground size-4 shrink-0" />
                <span class="max-w-30 truncate">Filter</span>
                {#if activeFilterDimensions > 0}
                  <Badge variant="secondary" class="shrink-0 rounded-sm px-1 tabular-nums">
                    {activeFilterDimensions}
                  </Badge>
                {/if}
              </span>
              <ChevronDown
                class={cn(
                  'text-muted-foreground size-4 shrink-0 transition-transform duration-200',
                  filtersOpen && 'rotate-180'
                )}
              />
            </Button>
          {/snippet}
        </Collapsible.Trigger>

        {#if showReset}
          <Button
            onclick={shareCurrentSelection}
            variant="outline"
            size="icon"
            class={cn(
              'h-10 w-10 shrink-0 border-2 border-dashed',
              shareStatus === 'copied'
                ? 'border-emerald-400/50 text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/30'
                : shareStatus === 'error'
                  ? 'border-destructive/40 text-destructive hover:bg-destructive/10'
                  : 'border-muted-foreground/25 hover:bg-muted/50'
            )}
            aria-label={shareStatus === 'copied'
              ? 'Link kopiert'
              : shareStatus === 'error'
                ? 'Kopieren fehlgeschlagen'
                : 'Filteransicht teilen'}
            title={shareStatus === 'copied'
              ? 'Link kopiert'
              : shareStatus === 'error'
                ? 'Kopieren fehlgeschlagen'
                : 'Filteransicht teilen'}
          >
            {#if shareStatus === 'copied'}
              <Check class="size-4" />
            {:else}
              <Copy class="size-4" />
            {/if}
          </Button>
        {/if}
      </div>

      <Collapsible.Content class="overflow-hidden">
        <div class="border-border/60 flex flex-wrap gap-2 border-t pt-3">
          {@render filterOptions()}
        </div>
      </Collapsible.Content>
    </Collapsible.Root>
  {:else}
    <!-- Search Section -->
    <div class="flex min-w-0 items-center gap-3">
      <div
        class="text-muted-foreground hidden shrink-0 items-center gap-2 text-sm font-medium md:flex md:w-16"
      >
        <Search class="size-4" />
        <span>Suche</span>
      </div>
      <div class="flex w-full min-w-0 flex-1 items-center gap-2 md:w-auto md:flex-none">
        <div class="relative w-full md:w-md">
          <Input
            placeholder="Suche nach Modulbezeichnung oder Kürzel…"
            class={cn(
              'border-muted-foreground/20 focus-visible:border-primary focus-visible:ring-primary/20 h-10 w-full border-2 text-sm transition-colors focus-visible:ring-2',
              showSearchShortcut ? 'pr-10' : 'pr-3'
            )}
            type="search"
            bind:value={moduleFilter.title}
            bind:ref={searchInputEl}
          />
          {#if showSearchShortcut}
            <kbd
              class="bg-muted text-muted-foreground pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded px-1.5 py-0.5 text-xs font-medium"
            >
              /
            </kbd>
          {/if}
        </div>

        {#if showReset}
          <Button
            onclick={shareCurrentSelection}
            variant="outline"
            size="sm"
            class={cn(
              'h-10 shrink-0 gap-2 border-dashed',
              shareStatus === 'copied'
                ? 'border-emerald-400/50 text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/30'
                : shareStatus === 'error'
                  ? 'border-destructive/40 text-destructive hover:bg-destructive/10'
                  : ''
            )}
          >
            {#if shareStatus === 'copied'}
              <Check class="size-4" />
              Link kopiert
            {:else if shareStatus === 'error'}
              <Copy class="size-4" />
              Kopieren fehlgeschlagen
            {:else}
              <Copy class="size-4" />
              Filteransicht teilen
            {/if}
          </Button>
        {/if}
      </div>
    </div>

    <div class="flex min-w-0 items-center gap-3">
      <div
        class="text-muted-foreground flex shrink-0 items-center gap-2 text-sm font-medium md:w-16"
      >
        <Funnel class="size-4" />
        <span>Filter</span>
      </div>

      <div class="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        {@render filterOptions()}
      </div>
    </div>
  {/if}

  <div class="flex flex-wrap items-center gap-3">
    {#if showReset}
      <Button
        onclick={resetFilters}
        variant="outline"
        size="sm"
        class="border-destructive/20 text-destructive hover:bg-destructive/10 hover:text-destructive h-8"
      >
        <X class="size-4" />
        {moduleFilter.resetButtonLabel}
      </Button>
    {/if}
  </div>
</div>
