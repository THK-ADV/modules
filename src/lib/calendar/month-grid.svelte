<script lang="ts">
  import { untrack } from 'svelte'
  import {
    firstOfMonth,
    fmtWeekday,
    mondayOf,
    monthOf,
    skipWeekend,
    weekdaysFrom
  } from './dates.ts'
  import type { Item } from './layout.ts'
  import WeekRow, { WEEK_HEIGHT } from './week-row.svelte'

  interface Props {
    /** All items, in any order. */
    items: Item[]
    /** Scrolled to on mount and when another month is set from outside. */
    day: number
    /** Month in the title; days of other months are dimmed. */
    month: number
    /** Width of the whole grid in px. */
    width: number
    today: number
    onclick: (item: Item, event: MouseEvent) => void
    onday: (day: number) => void
    /** Another month covers the middle of the view while scrolling. */
    onmonth: (month: number) => void
    /** Scrolling rests with these days, from a Monday to a Friday, in view. */
    onrest: (first: number, last: number) => void
  }

  let { items, day, month, width, today, onclick, onday, onmonth, onrest }: Props = $props()

  // All weeks of this century have the same height, so a week and its scroll position follow from
  // each other, and only the weeks in view exist as elements.
  const FIRST_WEEK = mondayOf(firstOfMonth(30 * 12))
  const WEEKS = 100 * 52
  const OVERSCAN = 1
  const REST_MS = 120
  /** Of the weekdays in rem. */
  const HEADING_HEIGHT = 2.25

  const mondayAt = (row: number) => FIRST_WEEK + row * 7
  const rowOf = (day: number) => Math.floor((day - FIRST_WEEK) / 7)

  let scroller: HTMLElement
  /** In px, as measured: how much a rem is depends on the browser. */
  let scrollerHeight = $state(0)
  let headingHeight = $state(0)
  let weeksHeight = $state(0)
  const weekHeight = $derived(weeksHeight / WEEKS)
  /** Height of the view in weeks. */
  const height = $derived(weekHeight && (scrollerHeight - headingHeight) / weekHeight)

  /** Scroll position in weeks. */
  let position = 0
  /** The topmost week in view, first the one that the effect below scrolls to. */
  let row = $state(untrack(() => rowOf(day)))
  /** Monday of the week with the keyboard focus, which stays rendered out of view. */
  let focused = $state<number>()
  /**
   * Month and position of a jump. It stays the current month until the user scrolls, also if a low view shows more
   * of the next one.
   */
  let target: { month: number; top: number } | undefined
  let timeout: ReturnType<typeof setTimeout> | undefined

  const mondays = $derived.by(() => {
    const first = Math.max(row - OVERSCAN, 0)
    const last = Math.min(row + Math.ceil(height) + OVERSCAN, WEEKS - 1)
    const mondays = Array.from({ length: last - first + 1 }, (_, i) => mondayAt(first + i))
    if (focused === undefined || mondays.includes(focused)) return mondays
    return focused < mondays[0] ? [focused, ...mondays] : [...mondays, focused]
  })

  const NO_ITEMS: Item[] = []
  /** Items by the Mondays of the weeks they touch, so that scrolling searches nothing. */
  const itemsByWeek = $derived.by(() => {
    // eslint-disable-next-line svelte/prefer-svelte-reactivity -- local to the derivation
    const weeks = new Map<number, Item[]>()
    for (const item of items) {
      for (let monday = mondayOf(item.firstDay); monday <= item.lastDay; monday += 7) {
        const week = weeks.get(monday)
        if (week) week.push(item)
        else weeks.set(monday, [item])
      }
    }
    return weeks
  })

  const short = $derived(width / 5 <= 160)

  /** The browser may round the position to pixels. */
  const isAt = (top: number) => Math.abs(position - top) < 0.01

  /** The month in the middle of the view, by the middle of the week there. */
  function currentMonth() {
    // In a very low view the first week of a month must not count for the previous one.
    return monthOf(mondayAt(Math.floor(position + Math.max(height / 2, 1.25))) + 2)
  }

  /** Jumps to the start of the month, or as far as it takes to show the whole week of the day. */
  export function reveal(day: number) {
    const start = rowOf(skipWeekend(firstOfMonth(monthOf(day))))
    // The border takes a pixel of the last week.
    const weeks = Math.max(Math.floor(height + 0.01), 1)
    const top = Math.max(start, rowOf(day) - weeks + 1)
    target = { month: monthOf(day), top }
    scroller.scrollTo({ top: top * weekHeight, behavior: 'instant' })
    position = row = top
    rest()
  }

  function onscroll() {
    // The last event can arrive after leaving the view.
    if (!scroller) return
    position = scroller.scrollTop / weekHeight
    row = Math.floor(position)
    if (target && !isAt(target.top)) target = undefined
    if (!target) onmonth(currentMonth())
    restSoon()
  }

  function restSoon() {
    clearTimeout(timeout)
    timeout = setTimeout(rest, REST_MS)
  }

  function rest() {
    clearTimeout(timeout)
    onmonth(target?.month ?? currentMonth())
    onrest(
      mondayAt(Math.floor(position + 0.01)),
      mondayAt(Math.ceil(position + height - 0.01) - 1) + 4
    )
  }

  // On mount, and when the date changes elsewhere.
  $effect(() => {
    const month = monthOf(day)
    untrack(() => {
      if (month !== (target?.month ?? currentMonth())) reveal(day)
    })
  })

  // Another size of the view or of the text keeps the topmost week.
  $effect(() => {
    if (!height) return
    scroller.scrollTop = position * weekHeight
    restSoon()
    return () => clearTimeout(timeout)
  })
</script>

<!-- Lower than the window, so that the page around it stays in reach for scrolling. -->
<div
  bind:this={scroller}
  bind:clientHeight={scrollerHeight}
  {onscroll}
  onfocusin={({ target }) => {
    const week = (target as Element).closest<HTMLElement>('[data-week]')
    focused = week ? Number(week.dataset.week) : undefined
  }}
  onfocusout={() => (focused = undefined)}
  class="relative h-[70svh] scroll-pt-9 [scrollbar-width:none] overflow-y-auto border-b text-xs font-medium sm:h-[80svh]"
  style:max-height="{HEADING_HEIGHT + 5 * WEEK_HEIGHT}rem"
>
  <div
    bind:clientHeight={headingHeight}
    class="bg-background text-muted-foreground sticky top-0 z-20 flex items-center text-center text-[0.8125rem] shadow-[0_1px_var(--border)]"
    style:height="{HEADING_HEIGHT}rem"
    data-heading
  >
    {#each weekdaysFrom(FIRST_WEEK) as day, i (day)}
      <div class={['min-w-0 flex-1 content-center self-stretch', { 'border-l': i > 0 }]}>
        {fmtWeekday(day)}
      </div>
    {/each}
  </div>
  <div bind:clientHeight={weeksHeight} class="relative" style:height="{WEEKS * WEEK_HEIGHT}rem">
    {#each mondays as monday (monday)}
      <WeekRow
        {monday}
        top={rowOf(monday) * WEEK_HEIGHT}
        items={itemsByWeek.get(monday) ?? NO_ITEMS}
        {month}
        {today}
        {short}
        {onclick}
        {onday}
      />
    {/each}
  </div>
</div>
