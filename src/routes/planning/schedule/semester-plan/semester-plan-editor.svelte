<script lang="ts">
  import { beforeNavigate, goto } from '$app/navigation'
  import { SEMESTER_PLAN_KIND_CLASSES } from '#lib/calendar/types.ts'
  import ErrorMessage from '#lib/components/error-message.svelte'
  import RefreshButton from '#lib/components/refresh-button.svelte'
  import { Button } from '#lib/components/ui/button/index.js'
  import * as Dialog from '#lib/components/ui/dialog/index.js'
  import * as Popover from '#lib/components/ui/popover/index.js'
  import * as Resizable from '#lib/components/ui/resizable/index.js'
  import * as Sheet from '#lib/components/ui/sheet/index.js'
  import * as ButtonGroup from '#lib/components/ui/button-group/index.js'
  import { Separator } from '#lib/components/ui/separator/index.js'
  import { getErrorMessage } from '#lib/errors.ts'
  import { fmtDateFull, plural } from '#lib/formats.ts'
  import { semesterPlanKindLabels, type SemesterPlanEntry } from '#lib/schemas/schedule.ts'
  import type { Semester } from '#lib/schemas/semester.ts'
  import { cn } from '#lib/utils.ts'
  import { getDayOfWeek, parseDate } from '@internationalized/date'
  import { CircleCheck, MousePointer2, Plus, Save, TriangleAlert } from '@lucide/svelte'
  import type { Snippet } from 'svelte'
  import { MediaQuery } from 'svelte/reactivity'
  import {
    deleteSemesterPhases,
    getHolidays,
    getSemesterPhases,
    getSemesterPlan,
    saveSemesterPhases
  } from './semester-plan.remote'
  import EntryPanel, { type Preset } from './entry-panel.svelte'
  import FeedbackButton from './feedback-button.svelte'
  import PhasesDialog from './phases-dialog.svelte'
  import {
    eachDay,
    fmtRange,
    HALF_CLASSES,
    halvesError,
    halvesOf,
    kindMeta,
    kinds,
    type Halves,
    type Mode,
    type Range
  } from './plan.ts'
  import SemesterCalendar from './semester-calendar.svelte'

  let { semester, header }: { semester: Semester; header: Snippet } = $props()

  const [entries, allPhases, holidayList] = $derived(
    await Promise.all([getSemesterPlan(semester.id), getSemesterPhases(), getHolidays()])
  )
  const saved = $derived(allPhases.find((p) => p.semester === semester.id))
  const savedHalves = $derived(halvesOf(saved))
  const holidays = $derived(new Map(holidayList.map((h) => [h.date, h.label])))
  const entriesByDay = $derived(
    new Map(
      [...new Set(entries.flatMap((e) => [...eachDay(e.start, e.end)]))].map((d) => [
        d,
        entries.filter((e) => e.start <= d && d <= e.end)
      ])
    )
  )

  /** Weekdays of a half that are neither holiday nor covered by an entry. */
  const lectureDays = (r: Range | undefined) =>
    r
      ? [...eachDay(r.start, r.end)].filter(
          (d) => getDayOfWeek(parseDate(d), 'de-DE') < 5 && !holidays.has(d) && !entriesByDay.has(d)
        ).length
      : 0
  const lecture = $derived([lectureDays(savedHalves.first), lectureDays(savedHalves.second)])

  let errorMessage = $state<string>()

  // paint modes and drafted halves
  const hasHalves = $derived(!!saved)
  let mode = $derived<Mode>(hasHalves ? 'select' : 'first')
  let draft = $state<Halves | null>(null)
  let draftError = $state<string>()
  let halvesSaved = $state(false)
  const halves = $derived(draft ?? savedHalves)

  const modeHints: Record<Mode, string> = {
    select: 'Tag mit Eintrag anklicken, um ihn zu bearbeiten.',
    first: 'Beginn und Ende der ersten Semesterhälfte im Kalender wählen.',
    second:
      'Beginn und Ende der zweiten Semesterhälfte wählen. Tage bis zum Ende der ersten Hälfte sind gesperrt.',
    exam: 'Beginn und Ende wählen. Bereits als Prüfungszeitraum belegte Tage sind gesperrt.',
    block: 'Beginn und Ende wählen. Bereits als Blockwoche belegte Tage sind gesperrt.',
    closed_building:
      'Beginn und Ende wählen. Bereits als „Gebäude geschlossen“ belegte Tage sind gesperrt.'
  }
  const calendarLabel = $derived(
    mode === 'select'
      ? 'Tag auswählen'
      : mode === 'first' || mode === 'second'
        ? `${mode === 'first' ? 'Erste' : 'Zweite'} Semesterhälfte wählen`
        : `${semesterPlanKindLabels[mode]} wählen`
  )

  function paint(range: Range) {
    if (mode === 'first') {
      // a second half that no longer follows the first one has to be chosen again
      const second = halves.second && halves.second.start > range.end ? halves.second : undefined
      draft = { first: range, second }
      if (!second) mode = 'second'
    } else if (mode === 'second') {
      draft = { ...halves, second: range }
    } else if (mode !== 'select') {
      openPanel({ kind: mode, ...range })
    }
  }

  /** Persists the halves and resolves to an error message on failure. */
  async function persist(h: Halves) {
    const problem = halvesError(h, semester)
    if (problem) return problem
    try {
      await saveSemesterPhases({
        semester: semester.id,
        firstHalfStart: h.first!.start,
        firstHalfEnd: h.first!.end,
        secondHalfStart: h.second!.start,
        secondHalfEnd: h.second!.end
      })
      draft = null
    } catch (e) {
      return getErrorMessage(e)
    }
  }

  async function saveDraft() {
    if (!draft) return false
    draftError = await persist(draft)
    if (draftError) return false
    halvesSaved = true
    setTimeout(() => (halvesSaved = false), 2000)
    return true
  }

  /** Page to leave for once the drafted halves are discarded. */
  let pendingUrl = $state<URL>()

  beforeNavigate((navigation) => {
    if (!draft) return
    navigation.cancel()
    if (navigation.type !== 'leave' && navigation.to) pendingUrl = navigation.to.url
  })

  /** Drops the drafted halves and the paint mode, and leaves for the pending page if any. */
  function discard() {
    draft = null
    draftError = undefined
    mode = hasHalves ? 'select' : 'first'
    if (pendingUrl) void goto(pendingUrl)
    pendingUrl = undefined
  }

  let calendar: ReturnType<typeof SemesterCalendar> | undefined

  /** Escape drops a half-selected range first, then leaves the paint mode. */
  function onkeydown(e: KeyboardEvent) {
    if (e.key !== 'Escape' || e.defaultPrevented) return
    if ((e.target as Element).closest('[role=dialog], aside')) return
    if (!calendar?.cancel()) mode = 'select'
  }

  async function deleteHalves() {
    try {
      await deleteSemesterPhases(semester.id)
      draft = null
    } catch (e) {
      return getErrorMessage(e)
    }
  }

  // entries of a day in the select mode
  let inspected = $state.raw<{ date: string; entries: SemesterPlanEntry[] }>()

  /** Day of the last inspection, which gets the focus back when the popover closes. */
  let anchor = $state<HTMLElement>()

  function inspect(date: string, day: HTMLElement) {
    anchor = day
    const dayEntries = entriesByDay.get(date) ?? []
    if (dayEntries.length === 1) openPanel(dayEntries[0], day)
    else if (dayEntries.length) inspected = { date, entries: dayEntries }
  }

  // side panel
  const desktop = new MediaQuery('(min-width: 64rem)')
  /** Width of the editor, to keep the side panel at least 22rem wide. */
  let width = $state(0)
  const SIDE_SIZE_KEY = 'semester-plan-side-size'
  /** Share of the side panel in percent, as last resized by the user. */
  let sideSize = $state(
    (() => {
      try {
        return Number(localStorage.getItem(SIDE_SIZE_KEY)) || 32
      } catch {
        return 32
      }
    })()
  )
  let latestSideSize = 0
  /** Stores the width once a resize ends rather than on every move. */
  function storeSideSize() {
    if (!latestSideSize) return
    sideSize = latestSideSize
    try {
      localStorage.setItem(SIDE_SIZE_KEY, String(sideSize))
    } catch {
      // Keeps the width for this visit only.
    }
  }
  /** Entry or preset of a new one opened in the side panel. */
  let opened = $state.raw<SemesterPlanEntry | Preset | null>(null)
  const openedId = $derived(opened && 'id' in opened ? opened.id : null)
  /** The opened entry as currently listed, or as opened until the list contains it. */
  const shown = $derived(entries.find((e) => e.id === openedId) ?? opened)
  /** Remounts the panel for another entry, so its fields start fresh. */
  let panelKey = $state(0)
  /** Element that gets the focus back when the panel closes. */
  let returnFocus: HTMLElement | null = null

  function openPanel(next: SemesterPlanEntry | Preset, anchor?: HTMLElement) {
    returnFocus = anchor ?? (document.activeElement as HTMLElement | null)
    inspected = undefined
    opened = next
    panelKey++
  }

  function closePanel() {
    opened = null
    if (returnFocus?.isConnected) returnFocus.focus()
  }
</script>

{#snippet panel(closable: boolean)}
  {#if shown}
    {#key panelKey}
      <EntryPanel
        value={shown}
        semester={semester.id}
        {entries}
        {closable}
        onClose={closePanel}
        onSaved={(entry) => (opened = entry)}
        onOpen={(entry) => openPanel(entry)}
        onDeleted={closePanel}
      />
    {/key}
  {/if}
{/snippet}

<!-- Clicking the active mode again leaves it. -->
{#snippet modeButton(value: Mode, label: string, background?: string)}
  <Button
    variant="outline"
    size="sm"
    aria-pressed={mode === value}
    class="aria-pressed:bg-accent aria-pressed:text-accent-foreground px-3 whitespace-nowrap"
    onclick={() => (mode = mode === value ? 'select' : value)}
  >
    {#if background}
      {@render swatch(background)}
    {:else}
      <MousePointer2 aria-hidden="true" />
    {/if}
    {label}
  </Button>
{/snippet}

{#snippet swatch(background: string)}
  <span
    class={cn(
      'ring-foreground/15 dark:ring-foreground/40 size-3 shrink-0 rounded-[3px] ring-1 ring-inset',
      background
    )}
  ></span>
{/snippet}

<svelte:window {onkeydown} />

<div class="mx-auto w-full max-w-[88rem]" bind:clientWidth={width}>
  <Resizable.PaneGroup
    direction="horizontal"
    onLayoutChange={(layout: number[]) => {
      latestSideSize = layout[1] ?? latestSideSize
    }}
    class="h-auto! overflow-visible!"
  >
    <Resizable.Pane id="semester-plan-main" order={1} class="min-w-0 space-y-6 overflow-visible!">
      {@render header()}

      <ErrorMessage bind:message={errorMessage} />

      <section class="bg-muted/25 rounded-xl border" aria-label="Stand des Semesterplans">
        <div class="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div class="flex items-start gap-3" role="status" aria-live="polite">
            <div
              class="bg-background flex size-10 shrink-0 items-center justify-center rounded-lg border"
            >
              {#if saved}
                <CircleCheck
                  class="size-5 text-emerald-700 dark:text-emerald-400"
                  aria-hidden="true"
                />
              {:else}
                <TriangleAlert
                  class="size-5 text-amber-700 dark:text-amber-400"
                  aria-hidden="true"
                />
              {/if}
            </div>
            <div class="space-y-1">
              <h2 class="text-lg font-semibold tracking-tight">
                {saved
                  ? plural(lecture[0] + lecture[1], 'Vorlesungstag', 'Vorlesungstage')
                  : 'Semesterhälften fehlen'}
              </h2>
              <p class="text-muted-foreground text-sm">
                {saved
                  ? `${lecture[0]} in der ersten, ${lecture[1]} in der zweiten Semesterhälfte`
                  : 'Ohne Semesterhälften ist keine Vorlesungszeit festgelegt'}
              </p>
            </div>
          </div>
          <div class="flex shrink-0 flex-wrap gap-2">
            <RefreshButton
              refresh={() =>
                Promise.all([
                  getSemesterPlan(semester.id).refresh(),
                  getSemesterPhases().refresh(),
                  getHolidays().refresh()
                ])}
              onError={(message) => (errorMessage = message)}
            />
            <PhasesDialog {halves} saved={!!saved} onSave={persist} onDelete={deleteHalves} />
            <Button
              onclick={() =>
                openPanel({
                  kind: mode === 'select' || mode === 'first' || mode === 'second' ? 'exam' : mode
                })}
            >
              <Plus aria-hidden="true" />
              Eintrag anlegen
            </Button>
          </div>
        </div>
      </section>

      <div class="space-y-4">
        <div class="bg-background sticky top-0 z-20 -mx-2 space-y-2 px-2 py-2">
          <div class="flex flex-wrap items-center gap-2">
            {@render modeButton('select', 'Auswählen')}
            <Separator orientation="vertical" class="h-6 min-h-0 max-sm:hidden" />
            <ButtonGroup.Root aria-label="Semesterhälften markieren">
              {@render modeButton('first', 'Erste Hälfte', HALF_CLASSES.first)}
              {@render modeButton('second', 'Zweite Hälfte', HALF_CLASSES.second)}
            </ButtonGroup.Root>
            <Separator orientation="vertical" class="h-6 min-h-0 max-sm:hidden" />
            <ButtonGroup.Root aria-label="Einträge markieren">
              {#each kinds as kind (kind)}
                {@render modeButton(kind, kindMeta[kind].short, SEMESTER_PLAN_KIND_CLASSES[kind])}
              {/each}
            </ButtonGroup.Root>
          </div>
          <p class="text-muted-foreground text-sm" aria-live="polite">
            {mode === 'select' ? modeHints.select : `${modeHints[mode]} Esc bricht ab.`}
          </p>
        </div>

        <SemesterCalendar
          bind:this={calendar}
          {semester}
          {mode}
          {halves}
          {entriesByDay}
          {holidays}
          label={calendarLabel}
          onRange={paint}
          onDay={inspect}
        />
      </div>

      {#if draft || halvesSaved}
        <div
          class="bg-background sticky bottom-4 z-20 flex flex-wrap items-center gap-3 rounded-xl border p-3 pl-4 shadow-lg"
          role="region"
          aria-label="Geänderte Semesterhälften"
        >
          <div class="min-w-48 flex-1 text-sm">
            {#if draft}
              <p class="font-medium">Semesterhälften geändert</p>
              <p class="text-muted-foreground">
                Erste {draft.first ? fmtRange(draft.first) : 'fehlt'}, zweite {draft.second
                  ? fmtRange(draft.second)
                  : 'fehlt'}
              </p>
              {#if draftError}<p class="text-destructive" role="alert">{draftError}</p>{/if}
            {:else}
              <p class="font-medium">Semesterhälften gespeichert</p>
            {/if}
          </div>
          {#if draft}
            <Button variant="outline" onclick={discard}>Verwerfen</Button>
          {/if}
          <FeedbackButton label="Speichern" done="Gespeichert" icon={Save} run={saveDraft} />
        </div>
      {/if}
    </Resizable.Pane>

    {#if desktop.current && shown}
      <!-- An invisible 12px strip over the panel's left border, which it highlights via --edge. -->
      <Resizable.Handle
        aria-label="Breite des Seitenbereichs ändern"
        onDraggingChange={(dragging: boolean) => !dragging && storeSideSize()}
        onkeyup={storeSideSize}
        class="peer z-10 -mr-1.5 ml-4.5 w-3 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0"
      />
      <Resizable.Pane
        id="semester-plan-side"
        order={2}
        defaultSize={sideSize}
        minSize={width ? Math.min(50, (100 * 352) / width) : 25}
        maxSize={50}
        class="overflow-visible! peer-hover:[--edge:var(--color-muted-foreground)] peer-data-active:[--edge:var(--color-muted-foreground)]"
      >
        <aside
          aria-label="Eintrag"
          class="bg-background sticky top-6 flex h-[calc(100vh-7rem)] flex-col overflow-hidden rounded-xl border border-l-[var(--edge,var(--color-border))] shadow-[inset_1px_0_0_var(--edge,transparent)] transition-[border-color,box-shadow]"
        >
          {@render panel(true)}
        </aside>
      </Resizable.Pane>
    {/if}
  </Resizable.PaneGroup>
</div>

{#if !desktop.current}
  <Sheet.Root bind:open={() => !!shown, (open) => !open && closePanel()}>
    <Sheet.Content side="right" class="flex w-full flex-col gap-0 p-0 sm:max-w-none">
      <Sheet.Title class="sr-only">Eintrag</Sheet.Title>
      <Sheet.Description class="sr-only">
        Art, Zeitraum und Bezeichnung des Eintrags
      </Sheet.Description>
      {@render panel(false)}
    </Sheet.Content>
  </Sheet.Root>
{/if}

<Popover.Root bind:open={() => !!inspected, (open) => !open && (inspected = undefined)}>
  <Popover.Content
    customAnchor={anchor}
    align="start"
    class="w-72 p-1"
    onCloseAutoFocus={(e) => {
      // keeps the focus in the panel when an entry was chosen
      e.preventDefault()
      if (document.activeElement === document.body) anchor?.focus()
    }}
  >
    {#if inspected}
      <p class="text-muted-foreground px-2 py-1.5 text-xs">{fmtDateFull(inspected.date)}</p>
      {#each inspected.entries as e (e.id)}
        <button
          type="button"
          class="hover:bg-accent focus-visible:bg-accent flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm outline-none"
          onclick={() => openPanel(e, anchor)}
        >
          {@render swatch(SEMESTER_PLAN_KIND_CLASSES[e.kind])}
          <span class="min-w-0 flex-1">
            {semesterPlanKindLabels[e.kind]}
            {#if e.label}<span class="text-muted-foreground">{e.label}</span>{/if}
          </span>
          <span class="text-muted-foreground text-xs tabular-nums">{fmtRange(e)}</span>
        </button>
      {/each}
    {/if}
  </Popover.Content>
</Popover.Root>

<Dialog.Root
  open={pendingUrl !== undefined}
  onOpenChange={(open) => !open && (pendingUrl = undefined)}
>
  <Dialog.Content class="sm:max-w-md">
    <Dialog.Header>
      <Dialog.Title>Änderungen verwerfen</Dialog.Title>
      <Dialog.Description>
        Die geänderten Semesterhälften sind noch nicht gespeichert.
      </Dialog.Description>
    </Dialog.Header>
    <Dialog.Footer class="gap-2">
      <Button variant="outline" onclick={() => (pendingUrl = undefined)}>Weiter bearbeiten</Button>
      <Button variant="destructive" onclick={discard}>Verwerfen</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
