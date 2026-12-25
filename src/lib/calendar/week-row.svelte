<script lang="ts" module>
  import { LANE_HEIGHT } from './row-event.svelte'

  /** Lines per day; if there are more events, the last one counts the others. */
  const LANES = 7
  const HEADER_HEIGHT = 2
  /** In rem. Every week has the same height, so that nothing moves when events arrive. */
  export const WEEK_HEIGHT = HEADER_HEIGHT + LANES * LANE_HEIGHT
</script>

<script lang="ts">
  import { cn } from '#lib/utils.ts'
  import DayPopover from './day-popover.svelte'
  import {
    dayOfMonth,
    fmtDayLong,
    fmtMonthName,
    fmtMonthShort,
    fmtWeekdayLong,
    isoWeek,
    monthOf,
    weekdaysFrom
  } from './dates.ts'
  import { compareItems, itemsBetween, placeRow, type Item } from './layout.ts'
  import RowEvent from './row-event.svelte'
  import RowPreview from './row-preview.svelte'

  interface Props {
    monday: number
    /** Distance from the top of the scrolled weeks in rem. */
    top: number
    /** Items touching this week. */
    items: Item[]
    /** Days of other months are dimmed. */
    month: number
    today: number
    /** Narrow days: short titles. */
    short: boolean
    onclick: (item: Item, event: MouseEvent) => void
    onday: (day: number) => void
  }

  let { monday, top, items: unsorted, month, today, short, onclick, onday }: Props = $props()

  const days = $derived(weekdaysFrom(monday))
  const items = $derived(unsorted.toSorted(compareItems))
  const row = $derived(placeRow(items, days, LANES))
</script>

<div
  class="absolute inset-x-0 flex border-b contain-strict"
  style:top="{top}rem"
  style:height="{WEEK_HEIGHT}rem"
  data-week={monday}
>
  {#each days as day, i (day)}
    {@const startsMonth = monthOf(day) !== monthOf(day - (i > 0 ? 1 : 3))}
    {@const holiday = itemsBetween(items, day, day).find((item) => item.background)}
    <div
      data-day={day}
      class={cn('flex min-w-0 flex-1 flex-col justify-between', i > 0 && 'border-l', {
        today: day === today,
        holiday
      })}
    >
      <div class="flex items-center gap-1.5 px-1.5 pt-1 max-sm:gap-0.5 max-sm:px-1">
        {#if i === 0}
          <!-- A fifth of a phone has no space for both the week and the month. -->
          <span
            class={['text-muted-foreground shrink-0 opacity-70', { 'max-sm:hidden': startsMonth }]}
          >
            KW {isoWeek(day)}
          </span>
        {/if}
        {#if holiday}
          <span class="min-w-0 truncate" title={holiday.event.title}>
            {#if !short}<span class="text-muted-foreground">Feiertag:</span>{/if}
            <span class="font-semibold">{holiday.event.title}</span>
          </span>
        {/if}
        <button
          type="button"
          class={cn(
            'hover:bg-accent focus-visible:outline-ring -mr-1 ml-auto h-6 min-w-6 shrink-0 rounded-sm px-1 text-right text-base leading-6 focus-visible:outline-2',
            startsMonth && 'font-semibold',
            monthOf(day) !== month && 'opacity-30',
            day === today && 'font-semibold text-blue-500'
          )}
          aria-label="{fmtWeekdayLong(day)}, {fmtDayLong(day)} als Tag anzeigen"
          onclick={() => onday(day)}
        >
          {#if startsMonth}
            {dayOfMonth(day)}. {short ? fmtMonthShort(day) : fmtMonthName(day)}
          {:else}
            {dayOfMonth(day)}
          {/if}
        </button>
      </div>
      {#if row.hidden[i]}
        <DayPopover {day} {items} count={row.hidden[i]} {onclick} />
      {/if}
    </div>
  {/each}
  {#each row.bars as bar (`${bar.item.key} ${bar.col}`)}
    <RowEvent {bar} columns={days.length} top={HEADER_HEIGHT} {short} {onclick} />
  {/each}
  <RowPreview {days} top={HEADER_HEIGHT} />
</div>

<style>
  .today {
    background-color: hsl(217 91% 60% / 0.08);
  }

  :global(.dark) .today {
    background-color: hsl(217 91% 60% / 0.12);
  }

  .holiday {
    background-color: hsl(32 38% 48% / 0.07);
  }

  :global(.dark) .holiday {
    background-color: hsl(30 32% 55% / 0.14);
  }
</style>
