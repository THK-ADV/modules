<script lang="ts">
  import FilterOption from '#lib/components/filter-option.svelte'
  import { FilterShareButton, resetFilter } from '#lib/components/filter-share/index.ts'
  import { ModuleMultiSelect } from '#lib/components/module-filter/index.ts'
  import { Badge } from '#lib/components/ui/badge/index.js'
  import { Button, buttonVariants } from '#lib/components/ui/button/index.js'
  import { Checkbox } from '#lib/components/ui/checkbox/index.js'
  import { Input } from '#lib/components/ui/input/index.js'
  import { Label } from '#lib/components/ui/label/index.js'
  import * as Tooltip from '#lib/components/ui/tooltip/index.js'
  import { IsMobile } from '#lib/hooks/is-mobile.svelte.ts'
  import { cn } from '#lib/utils.js'
  import { ChevronDown, EyeOff, Funnel, Layers, Search, X } from '@lucide/svelte'
  import type { ScheduleProps } from './types'
  import { StudyProgramFilter } from '#lib/components/study-program-filter/index.ts'

  let {
    scheduleFilter,
    canShowFaculty = false,
    canShowExams = false,
    shareable = false
  }: {
    scheduleFilter: ScheduleProps['scheduleFilter']
    canShowFaculty?: boolean
    /** Whether the calendar loads exams; otherwise the source stays disabled. */
    canShowExams?: boolean
    shareable?: boolean
  } = $props()

  const showReset = $derived.by(() => {
    const {
      searchString,
      selectedTeachingUnits,
      selectedCourseTypes,
      selectedModules,
      selectedCourses,
      selectedStudyPrograms,
      selectedSemesters,
      selectedLecturers,
      selectedModuleManagers,
      showModuleManagementFilter,
      selectedRooms,
      selectedModuleTypes
    } = scheduleFilter

    return (
      searchString.length > 0 ||
      selectedTeachingUnits.length > 0 ||
      selectedCourseTypes.length > 0 ||
      selectedModules.length > 0 ||
      selectedCourses.length > 0 ||
      selectedStudyPrograms.length > 0 ||
      selectedSemesters.length > 0 ||
      selectedLecturers.length > 0 ||
      (showModuleManagementFilter && selectedModuleManagers.length > 0) ||
      selectedRooms.length > 0 ||
      selectedModuleTypes.length > 0
    )
  })

  // Why switched-on sources are hidden: an active filter needs a field they lack.
  const listFormat = new Intl.ListFormat('de')
  const hiddenReason = (shown: boolean, label: string, missing: string[]) =>
    shown && missing.length > 0
      ? `Ausgeblendet: ${label} haben ${listFormat.format(missing)}.`
      : undefined
  const hidden = $derived({
    campus: hiddenReason(scheduleFilter.showCampus, 'Campus-Events', scheduleFilter.eventsMissing),
    faculty: hiddenReason(
      scheduleFilter.showFaculty,
      'Fakultäts-Events',
      scheduleFilter.eventsMissing
    ),
    exams: hiddenReason(scheduleFilter.showExams, 'Prüfungen', scheduleFilter.examsMissing)
  })

  // Tooltips open on hover and keyboard focus; a tap toggles them, since touch has neither.
  let openHint: string | null = $state(null)
  let tapped = false

  // Mobile handling

  let filtersOpen = $state(false)
  let sourcesOpen = $state(false)

  const isMobile = new IsMobile()

  const activeSourceDimensions = $derived.by(() => {
    const { showSemester, showSchedule, showCampus, showFaculty, showExams } = scheduleFilter
    let count = 0
    if (showSemester) count++
    if (showSchedule) count++
    if (showCampus) count++
    if (showFaculty && canShowFaculty) count++
    if (showExams && canShowExams) count++
    return count
  })

  let activeFilterDimensions = $derived.by(() => {
    const {
      selectedTeachingUnits,
      selectedCourseTypes,
      selectedModules,
      selectedCourses,
      selectedStudyPrograms,
      selectedSemesters,
      selectedLecturers,
      selectedModuleManagers,
      showModuleManagementFilter,
      selectedRooms,
      selectedModuleTypes
    } = scheduleFilter

    let count = 0
    if (selectedTeachingUnits.length > 0) {
      count++
    }
    if (selectedCourseTypes.length > 0) {
      count++
    }
    if (selectedModules.length > 0) {
      count++
    }
    if (selectedCourses.length > 0) {
      count++
    }
    if (selectedStudyPrograms.length > 0) {
      count++
    }
    if (selectedSemesters.length > 0) {
      count++
    }
    if (selectedLecturers.length > 0) {
      count++
    }
    if (showModuleManagementFilter && selectedModuleManagers.length > 0) {
      count++
    }
    if (selectedRooms.length > 0) {
      count++
    }
    if (selectedModuleTypes.length > 0) {
      count++
    }
    return count
  })

  // Quick search

  let searchInputEl: HTMLInputElement | null = $state(null)
  const showSearchShortcut = $derived(scheduleFilter.searchString.trim().length === 0)

  function handleGlobalKeydown(e: KeyboardEvent) {
    // Press `/` to focus the search input.
    if (e.key === '/') {
      const target = e.target
      // Don't hijack typing in inputs/contenteditable elements (e.g. edit dialogs).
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
      scheduleFilter.searchString = ''
      searchInputEl?.blur()
    }
  }
</script>

<svelte:window onkeydown={handleGlobalKeydown} />

{#snippet filterOptions()}
  <FilterOption
    filterValues={scheduleFilter.selectedTeachingUnits}
    handleSelect={scheduleFilter.selectTeachingUnit}
    title="Lehreinheit"
    options={scheduleFilter.teachingUnits}
    clearFilters={scheduleFilter.clearSelectedTeachingUnits}
  />
  <FilterOption
    filterValues={scheduleFilter.selectedSemesters}
    handleSelect={scheduleFilter.selectSemester}
    title="Fachsemester"
    options={scheduleFilter.semesters}
    clearFilters={scheduleFilter.clearSelectedSemesters}
  />
  <StudyProgramFilter
    displayVariant={5}
    filterValues={scheduleFilter.selectedStudyPrograms}
    handleSelect={scheduleFilter.selectStudyProgram}
    title="Studiengang"
    options={scheduleFilter.studyPrograms}
    clearFilters={scheduleFilter.clearSelectedStudyPrograms}
  />
  <ModuleMultiSelect
    value={scheduleFilter.selectedModules}
    handleSelect={scheduleFilter.selectModule}
    label="Modul"
    options={scheduleFilter.modules}
    clearFilters={scheduleFilter.clearSelectedModules}
    maxVisibleBadges={2}
  />
  <ModuleMultiSelect
    value={scheduleFilter.selectedCourses}
    handleSelect={scheduleFilter.selectCourse}
    label="Veranstaltung"
    searchPlaceholder="Veranstaltung suchen…"
    options={scheduleFilter.courses}
    clearFilters={scheduleFilter.clearSelectedCourses}
    maxVisibleBadges={2}
  />
  <FilterOption
    filterValues={scheduleFilter.selectedModuleTypes}
    handleSelect={scheduleFilter.selectModuleType}
    title="Modulart"
    options={scheduleFilter.moduleTypes}
    clearFilters={scheduleFilter.clearSelectedModuleTypes}
  />
  <FilterOption
    filterValues={scheduleFilter.selectedCourseTypes}
    handleSelect={scheduleFilter.selectCourseType}
    title="Kursart"
    options={scheduleFilter.courseTypes}
    clearFilters={scheduleFilter.clearSelectedCourseTypes}
  />
  {#if scheduleFilter.showModuleManagementFilter}
    <FilterOption
      filterValues={scheduleFilter.selectedModuleManagers}
      handleSelect={scheduleFilter.selectModuleManager}
      title="Modulverantwortliche"
      options={scheduleFilter.identities}
      clearFilters={scheduleFilter.clearSelectedModuleManagers}
    />
  {/if}
  <FilterOption
    filterValues={scheduleFilter.selectedLecturers}
    handleSelect={scheduleFilter.selectLecturer}
    title="Dozierende"
    options={scheduleFilter.identities}
    clearFilters={scheduleFilter.clearSelectedLecturers}
  />
  <FilterOption
    filterValues={scheduleFilter.selectedRooms}
    handleSelect={scheduleFilter.selectRoom}
    title="Raum"
    options={scheduleFilter.rooms}
    clearFilters={scheduleFilter.clearSelectedRooms}
  />
{/snippet}

{#snippet hiddenHint(id: string, reason: string | undefined)}
  {#if reason}
    <Tooltip.Provider>
      <Tooltip.Root
        disableCloseOnTriggerClick
        bind:open={
          () => openHint === id,
          (open) => (openHint = open ? id : openHint === id ? null : openHint)
        }
      >
        <Tooltip.Trigger
          class={cn(
            buttonVariants({ variant: 'ghost', size: 'icon' }),
            '-ml-1 size-6 text-amber-600 hover:text-amber-700 dark:text-amber-400 dark:hover:text-amber-300'
          )}
          onpointerdown={(e: PointerEvent) => (tapped = e.pointerType === 'touch')}
          onclick={() => {
            if (tapped) openHint = openHint === id ? null : id
            tapped = false
          }}
        >
          <EyeOff aria-hidden="true" />
          <span {id} class="sr-only">{reason}</span>
        </Tooltip.Trigger>
        <Tooltip.Content class="max-w-xs">{reason}</Tooltip.Content>
      </Tooltip.Root>
    </Tooltip.Provider>
  {/if}
{/snippet}

{#snippet sourceOptions()}
  <div class="flex items-center gap-2">
    <Checkbox id="source-semester" bind:checked={scheduleFilter.showSemester} />
    <Label for="source-semester" class="cursor-pointer text-sm font-normal">Semesterplan</Label>
  </div>

  <div class="flex items-center gap-2">
    <Checkbox id="source-schedule" bind:checked={scheduleFilter.showSchedule} />
    <Label for="source-schedule" class="cursor-pointer text-sm font-normal">Veranstaltungen</Label>
  </div>

  <div class="flex items-center gap-2">
    <Checkbox
      id="source-campus"
      bind:checked={scheduleFilter.showCampus}
      aria-describedby={hidden.campus && 'source-campus-hidden'}
    />
    <Label for="source-campus" class="cursor-pointer text-sm font-normal">Campus-Events</Label>
    {@render hiddenHint('source-campus-hidden', hidden.campus)}
  </div>

  {#if canShowFaculty}
    <div class="flex items-center gap-2">
      <Checkbox
        id="source-faculty"
        bind:checked={scheduleFilter.showFaculty}
        aria-describedby={hidden.faculty && 'source-faculty-hidden'}
      />
      <Label for="source-faculty" class="cursor-pointer text-sm font-normal">
        Fakultäts-Events
      </Label>
      {@render hiddenHint('source-faculty-hidden', hidden.faculty)}
    </div>
  {/if}

  {#if canShowExams}
    <div class="flex items-center gap-2">
      <Checkbox
        id="source-exams"
        bind:checked={scheduleFilter.showExams}
        aria-describedby={hidden.exams && 'source-exams-hidden'}
      />
      <Label for="source-exams" class="cursor-pointer text-sm font-normal">Prüfungen</Label>
      {@render hiddenHint('source-exams-hidden', hidden.exams)}
    </div>
  {/if}
{/snippet}

<div class="min-w-0 space-y-4">
  <!-- Search Section -->
  <div class="flex min-w-0 items-center gap-3">
    <div
      class="text-muted-foreground hidden shrink-0 items-center gap-2 text-sm font-medium md:flex md:w-20"
    >
      <Search class="size-4" />
      <span>Suche</span>
    </div>
    <div class="w-full min-w-0 flex-1 md:w-auto">
      <div class="relative w-full md:w-md">
        <Input
          placeholder="Suche nach Titel, Veranstaltung, Modul oder Kürzel…"
          class={cn(
            'border-muted-foreground/20 focus-visible:border-primary focus-visible:ring-primary/20 h-10 w-full border-2 text-sm transition-colors focus-visible:ring-2',
            showSearchShortcut ? 'pr-10' : 'pr-3'
          )}
          type="search"
          bind:value={scheduleFilter.searchString}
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
  </div>

  {#if isMobile.current}
    <div class="space-y-3">
      <div class="grid grid-cols-2 gap-2">
        <!-- Source Button -->
        <Button
          onclick={() => {
            sourcesOpen = !sourcesOpen
            if (sourcesOpen) filtersOpen = false
          }}
          aria-expanded={sourcesOpen}
          aria-controls="schedule-filter-sources-panel"
          aria-label={sourcesOpen ? 'Quellen einklappen' : 'Quellen ausklappen'}
          variant="outline"
          class="border-muted-foreground/25 hover:bg-muted/50 h-11 w-full justify-between gap-2 border-2 border-dashed px-3 font-medium"
          type="button"
        >
          <span class="flex min-w-0 items-center gap-2">
            <Layers class="text-muted-foreground size-4 shrink-0" />
            <span class="truncate">Quellen</span>
            {#if activeSourceDimensions > 0}
              <Badge variant="secondary" class="shrink-0 rounded-sm px-1 tabular-nums">
                {activeSourceDimensions}
              </Badge>
            {/if}
          </span>
          <ChevronDown
            class={cn(
              'text-muted-foreground size-4 shrink-0 transition-transform duration-200',
              sourcesOpen && 'rotate-180'
            )}
          />
        </Button>

        <!-- Filter Button -->
        <Button
          onclick={() => {
            filtersOpen = !filtersOpen
            if (filtersOpen) sourcesOpen = false
          }}
          aria-expanded={filtersOpen}
          aria-controls="schedule-filter-filters-panel"
          aria-label={filtersOpen ? 'Filter einklappen' : 'Filter ausklappen'}
          variant="outline"
          class="border-muted-foreground/25 hover:bg-muted/50 h-11 w-full justify-between gap-2 border-2 border-dashed px-3 font-medium"
          type="button"
        >
          <span class="flex min-w-0 items-center gap-2">
            <Funnel class="text-muted-foreground size-4 shrink-0" />
            <span class="truncate">Filter</span>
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
      </div>

      <!-- Content below the grid, full width -->
      {#if sourcesOpen}
        <div id="schedule-filter-sources-panel" class="flex flex-col gap-2">
          {@render sourceOptions()}
        </div>
      {/if}

      {#if filtersOpen}
        <div id="schedule-filter-filters-panel" class="flex flex-wrap gap-2">
          {@render filterOptions()}
        </div>
      {/if}
    </div>
  {:else}
    <div class="flex min-w-0 items-center gap-3">
      <div
        class="text-muted-foreground flex shrink-0 items-center gap-2 text-sm font-medium md:w-20"
      >
        <Funnel class="size-4" />
        <span>Filter</span>
      </div>

      <div class="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        {@render filterOptions()}
      </div>
    </div>

    <!-- Source Selection -->
    <div class="flex min-w-0 items-center gap-3">
      <div class="text-muted-foreground flex w-20 items-center gap-2 text-sm font-medium">
        <Layers class="size-4" />
        <span>Quellen</span>
      </div>
      <div class="flex min-w-0 flex-1 flex-wrap items-center gap-4">
        {@render sourceOptions()}
      </div>
    </div>
  {/if}

  <!-- Reset Section -->
  {#if showReset || scheduleFilter.shared || shareable}
    <div class="flex flex-wrap items-center gap-3">
      {#if showReset || scheduleFilter.shared}
        <Button
          onclick={() => resetFilter(scheduleFilter)}
          variant="outline"
          size="sm"
          class="border-destructive/20 text-destructive hover:bg-destructive/10 hover:text-destructive h-8"
        >
          <X class="size-4" />
          {scheduleFilter.shared ? 'Geteilte Filter zurücksetzen' : 'Alle Filter zurücksetzen'}
        </Button>
      {/if}
      {#if shareable}
        <FilterShareButton filter={scheduleFilter} />
      {/if}
    </div>
  {/if}
</div>
