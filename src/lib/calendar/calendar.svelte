<script lang="ts">
  import { browser } from '$app/env'
  import { Button } from '#lib/components/ui/button/index.ts'
  import * as ToggleGroup from '#lib/components/ui/toggle-group/index.ts'
  import { uiStore } from '#lib/stores/ui.svelte.js'
  import { ChevronLeft, ChevronRight } from '@lucide/svelte'
  import { untrack } from 'svelte'
  import {
    dateOf,
    dayOf,
    firstOfMonth,
    fmtDayLong,
    fmtDayRange,
    fmtMonth,
    fmtYear,
    mondayOf,
    monthOf,
    skipWeekend,
    weekdaysFrom
  } from './dates.ts'
  import { eventText } from './event-text.ts'
  import { Interaction, setInteraction } from './interaction.svelte.ts'
  import { compareItems, itemsBetween, toItems, type Item } from './layout.ts'
  import MonthGrid from './month-grid.svelte'
  import TimeGrid from './time-grid.svelte'
  import YearGrid from './year-grid.svelte'
  import type {
    CalendarEvent,
    CalendarView,
    DateRangeInfo,
    DateSelectInfo,
    EventClickInfo,
    EventCopyInfo,
    EventDropInfo,
    EventResizeInfo,
    EventSource
  } from './types.ts'

  interface Props {
    /** The parent filters them. Unchanged event objects keep their rendered elements. */
    events?: CalendarEvent[]
    onEventClick?: (info: EventClickInfo) => void
    /** Reports the visible days on mount and whenever they change. */
    onDateRangeSet?: (info: DateRangeInfo) => void
    /** Date shown on mount instead of the last viewed one. */
    initialDate?: string | Date
    class?: string
    /** Selecting, moving, copying and resizing are possible only with their callback. */
    onDateSelect?: (info: DateSelectInfo) => void
    onEventDrop?: (info: EventDropInfo) => void
    /** Moving with Alt, or with Ctrl except on Apple devices. */
    onEventCopy?: (info: EventCopyInfo) => void
    onEventResize?: (info: EventResizeInfo) => void
    /**
     * An element made `draggable` was dropped. `dateStr` is the day without time for all-day drops. Nothing is
     * added to the calendar by itself.
     */
    onExternalDrop?: (info: {
      date: Date
      dateStr: string
      allDay: boolean
      draggedEl: HTMLElement
    }) => void
    /** Sources whose events can be moved, copied and resized. */
    editableSource?: EventSource | EventSource[]
  }

  let {
    events = [],
    onEventClick,
    onDateRangeSet,
    initialDate,
    class: className,
    onDateSelect,
    onEventDrop,
    onEventCopy,
    onEventResize,
    onExternalDrop,
    editableSource = 'schedule'
  }: Props = $props()

  const VIEWS: { value: CalendarView; label: string }[] = [
    { value: 'timeGridDay', label: 'Tag' },
    { value: 'timeGridWeek', label: 'Woche' },
    { value: 'dayGridMonth', label: 'Monat' },
    { value: 'year', label: 'Jahr' }
  ]

  // The store holds the shown view and date, so shared links and other pages stay in sync by themselves.
  const view = $derived(uiStore.selectedCalendarView)
  const date = $derived(dayOf(uiStore.selectedCalendarDate))
  /** Month of the title. While scrolling it runs ahead of the date, which changes when that rests. */
  let month = $derived(monthOf(date))
  /** First month of the shown year. */
  const january = $derived(Math.floor(month / 12) * 12)

  let monthGrid = $state<ReturnType<typeof MonthGrid>>()

  function show(day: number) {
    uiStore.selectedCalendarDate = dateOf(day).toISOString()
    month = monthOf(day)
    if (view === 'dayGridMonth') monthGrid?.reveal(day)
  }

  /** Shows the given date in the current view. */
  export function gotoDate(date: string | Date) {
    show(dayOf(date))
  }

  // The store of the server is shared by all requests.
  if (browser) {
    untrack(() => {
      if (initialDate) gotoDate(initialDate)
    })
  }

  /** First and last day in the month view, as reported by its grid. */
  let weeksInView = $derived.by<[number, number] | undefined>(() => {
    void view
    return undefined
  })
  const range = $derived.by<[number, number] | undefined>(() => {
    if (view === 'dayGridMonth') return weeksInView
    if (view === 'year') return [firstOfMonth(january), firstOfMonth(january + 12) - 1]
    // The day view shows the Monday after a weekend, the week view the week before it.
    if (view === 'timeGridDay') return [skipWeekend(date), skipWeekend(date)]
    return [mondayOf(date), mondayOf(date) + 4]
  })
  const [first, last] = $derived(range ?? [date, date])
  const days = $derived(view === 'timeGridDay' ? [first] : weekdaysFrom(first))
  const title = $derived(
    view === 'timeGridDay'
      ? fmtDayLong(first)
      : view === 'dayGridMonth'
        ? fmtMonth(firstOfMonth(month))
        : view === 'year'
          ? fmtYear(first)
          : fmtDayRange(first, last)
  )

  // Before rendering, so that the new range and its events, if already loaded, appear in one step.
  $effect.pre(() => {
    if (!range) return
    const start = dateOf(first)
    const end = dateOf(last + 1)
    untrack(() => onDateRangeSet?.({ start, end }))
  })

  const interaction = setInteraction(
    new Interaction({
      get items() {
        return allItems
      },
      get editableSource() {
        return editableSource
      },
      get onDateSelect() {
        return onDateSelect
      },
      get onEventDrop() {
        return onEventDrop
      },
      get onEventCopy() {
        return onEventCopy
      },
      get onEventResize() {
        return onEventResize
      },
      get onExternalDrop() {
        return onExternalDrop
      }
    })
  )

  const loadedItems = $derived(toItems(events))
  const allItems = $derived(interaction.apply(loadedItems))
  const items = $derived(itemsBetween(allItems, first, last).sort(compareItems))

  /** Scrolling the month rests. */
  function onrest(first: number, last: number) {
    if (month !== monthOf(date)) {
      uiStore.selectedCalendarDate = dateOf(firstOfMonth(month)).toISOString()
    }
    if (weeksInView?.[0] !== first || weeksInView[1] !== last) weeksInView = [first, last]
  }

  function page(direction: 1 | -1) {
    if (view === 'dayGridMonth') show(firstOfMonth(month + direction))
    else if (view === 'year') show(firstOfMonth(month + direction * 12))
    else if (view === 'timeGridWeek') show(first + direction * 7)
    else show(skipWeekend(first + direction, direction))
  }

  function changeView(value: string) {
    if (!value) return
    // Another view starts from the day that was visible, not from a weekend before it.
    if (view === 'timeGridDay') show(first)
    uiStore.selectedCalendarView = value
  }

  /** Shows a day or month chosen in another view. */
  function open(day: number, view: CalendarView) {
    uiStore.selectedCalendarView = view
    show(day)
  }

  function onclick({ event: { id, extendedProps } }: Item, jsEvent: MouseEvent) {
    onEventClick?.({ event: { id, extendedProps }, jsEvent })
  }

  // Moves the now line every full minute, and today at midnight.
  let now = $state.raw(new Date())
  const tick = () => (now = new Date())
  $effect(() => {
    const timeout = setTimeout(tick, 60_000 - (now.getTime() % 60_000))
    return () => clearTimeout(timeout)
  })
  const today = $derived(dayOf(now))

  /** Of the grid in px, 0 until it is measured: only the browser knows the stored view and date. */
  let width = $state(0)

  // A horizontal swipe pages.
  const SWIPE_DISTANCE = 50
  let touchStart: Touch | undefined

  function ontouchend(event: TouchEvent) {
    if (!touchStart || interaction.consumed) return
    const x = event.changedTouches[0].clientX - touchStart.clientX
    const y = event.changedTouches[0].clientY - touchStart.clientY
    if (Math.abs(x) >= SWIPE_DISTANCE && Math.abs(x) >= Math.abs(y)) page(x > 0 ? -1 : 1)
  }
</script>

<svelte:document onvisibilitychange={tick} />

<div class={['flex flex-col', className]}>
  <div class="flex flex-wrap items-center justify-between gap-3 border-b py-3">
    <h3
      class="min-w-0 flex-1 truncate font-semibold sm:order-2 sm:text-center sm:text-lg"
      aria-live="polite"
    >
      {title}
    </h3>

    <div class="bg-muted order-1 flex items-center rounded-lg p-1">
      <Button
        variant="ghost"
        size="sm"
        onclick={() => page(-1)}
        aria-label="Zurück"
        class="h-8 w-8 p-0"
      >
        <ChevronLeft class="size-4" />
      </Button>
      <div class="bg-border mx-0.5 h-5 w-px"></div>
      <Button
        variant="ghost"
        size="sm"
        onclick={() => show(dayOf(new Date()))}
        class="h-8 px-3 text-sm font-medium"
      >
        Heute
      </Button>
      <div class="bg-border mx-0.5 h-5 w-px"></div>
      <Button
        variant="ghost"
        size="sm"
        onclick={() => page(1)}
        aria-label="Weiter"
        class="h-8 w-8 p-0"
      >
        <ChevronRight class="size-4" />
      </Button>
    </div>

    <ToggleGroup.Root
      type="single"
      value={view}
      onValueChange={changeView}
      class="bg-muted order-3 rounded-lg p-1 max-sm:w-full"
    >
      {#each VIEWS as { value, label } (value)}
        <ToggleGroup.Item
          {value}
          class="text-muted-foreground data-[state=on]:bg-background data-[state=on]:text-foreground h-8 rounded-md px-3 text-sm font-medium transition-all data-[state=on]:shadow-sm max-sm:flex-1"
        >
          {label}
        </ToggleGroup.Item>
      {/each}
    </ToggleGroup.Root>
  </div>

  <div
    bind:clientWidth={width}
    {@attach interaction.root}
    class="w-full select-none"
    style:cursor={interaction.cursor}
    role="group"
    aria-label={title}
    ontouchstart={(event) => (touchStart = event.touches[0])}
    {ontouchend}
  >
    {#if width && view === 'dayGridMonth'}
      <MonthGrid
        bind:this={monthGrid}
        items={allItems}
        day={date}
        {month}
        {width}
        {today}
        {onclick}
        onday={(day) => open(day, 'timeGridDay')}
        onmonth={(shown) => (month = shown)}
        {onrest}
      />
    {:else if width && view === 'year'}
      <YearGrid items={allItems} {january} {date} {today} onopen={open} />
    {:else if width}
      <TimeGrid
        {days}
        {items}
        {width}
        {today}
        minute={now.getHours() * 60 + now.getMinutes()}
        {onclick}
        onday={(day) => open(day, 'timeGridDay')}
      />
    {/if}
  </div>
</div>

{#if interaction.ghost}
  {@const { x, y, event } = interaction.ghost}
  <div
    class="pointer-events-none fixed top-0 left-0 z-50 max-w-60 truncate rounded-md px-2 py-1 text-xs font-medium text-white opacity-90 shadow-lg"
    style="transform:translate({x + 12}px, {y + 12}px);background-color:{eventText(event).color}"
    aria-hidden="true"
  >
    {event.title}
  </div>
{/if}

<style>
  /* Events in all views and in the popover, which lies outside of this component. */
  :global([data-key][data-movable]) {
    cursor: grab;
  }

  :global([data-key][data-state='replaced']) {
    visibility: hidden;
  }

  :global([data-key][data-state='faded']) {
    opacity: 0.5;
  }

  /* So that a finger moves or resizes it at once instead of scrolling. */
  :global([data-key][data-state='active']) {
    touch-action: none;
  }
</style>
