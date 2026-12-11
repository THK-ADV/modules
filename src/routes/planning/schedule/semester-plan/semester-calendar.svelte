<script lang="ts">
  import { SEMESTER_PLAN_KIND_CLASSES, SEMESTER_PLAN_KIND_COLORS } from '#lib/calendar/types.ts'
  import { fmtDateFull } from '#lib/formats.ts'
  import type { SemesterPlanEntry } from '#lib/schemas/schedule.ts'
  import type { Semester } from '#lib/schemas/semester.ts'
  import { cn } from '#lib/utils.ts'
  import { getDayOfWeek, parseDate, type DateValue } from '@internationalized/date'
  import { RangeCalendar, type DateRange } from 'bits-ui'
  import {
    entryName,
    HALF_CLASSES,
    HATCH,
    isoWeek,
    kinds,
    type Halves,
    type Mode,
    type Range
  } from './plan.ts'

  let {
    semester,
    mode,
    halves,
    entriesByDay,
    holidays,
    label,
    onRange,
    onDay
  }: {
    semester: Semester
    mode: Mode
    /** Halves to show, saved or drafted. */
    halves: Halves
    entriesByDay: Map<string, SemesterPlanEntry[]>
    /** Holiday names by ISO date. */
    holidays: Map<string, string>
    /** Names what selecting a range does. */
    label: string
    /** A range was selected in a paint mode. */
    onRange: (range: Range) => void
    /** A day was chosen in the select mode. */
    onDay: (date: string, anchor: HTMLElement) => void
  } = $props()

  const min = $derived(parseDate(semester.start))
  const max = $derived(parseDate(semester.end).subtract({ days: 1 }))
  const monthCount = $derived((max.year - min.year) * 12 + max.month - min.month + 1)
  const monthFormat = new Intl.DateTimeFormat('de-DE', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  })

  let ref = $state<HTMLElement | null>(null)
  /** Selected range, which starts over in another mode. */
  let value = $derived.by<DateRange>(() => {
    void mode
    return { start: undefined, end: undefined }
  })
  /** Whether a range has a start but no end yet. */
  let started = false
  /** Ends the selection; a new object makes bits-ui reset its pending start. */
  const clear = () => (value = { start: undefined, end: undefined })

  /** Drops a half-selected range and returns whether there was one. */
  export function cancel() {
    if (!started) return false
    started = false
    clear()
    return true
  }

  /** Days a range of the mode must not contain: the first half or entries of the same kind. */
  const isDisabled = $derived.by((): ((d: DateValue) => boolean) => {
    const first = halves.first
    if (mode === 'second' && first) return (d) => d.toString() <= first.end
    if (mode === 'select' || mode === 'first' || mode === 'second') return () => false
    return (d) => !!entriesByDay.get(d.toString())?.some((e) => e.kind === mode)
  })

  const brush = $derived(
    mode === 'select' || mode === 'first' || mode === 'second'
      ? 'var(--primary)'
      : SEMESTER_PLAN_KIND_COLORS[mode]
  )

  const halfOf = (iso: string) =>
    (['first', 'second'] as const).find((h) => {
      const r = halves[h]
      return r && r.start <= iso && iso <= r.end
    })
</script>

<RangeCalendar.Root
  bind:ref
  bind:value
  locale="de-DE"
  weekStartsOn={1}
  weekdayFormat="short"
  placeholder={min}
  numberOfMonths={monthCount}
  minValue={min}
  maxValue={max}
  isDateDisabled={isDisabled}
  excludeDisabled
  disableDaysOutsideMonth
  calendarLabel={label}
  class="@container antialiased"
  style="--brush: {brush}"
  onValueChange={({ start, end }) => {
    if (!start || !end) return
    started = false
    onRange({ start: start.toString(), end: end.toString() })
    clear()
  }}
  onStartValueChange={(start) => {
    started = !!start
    if (mode !== 'select' || !start) return
    started = false
    const iso = start.toString()
    onDay(iso, ref!.querySelector<HTMLElement>(`[data-bits-day][data-value="${iso}"]`)!)
    clear()
  }}
>
  {#snippet children({ months, weekdays })}
    <div class="grid gap-x-8 gap-y-6 @2xl:grid-cols-2 @[58rem]:grid-cols-3">
      {#each months as month (month.value.toString())}
        <div>
          <h3 class="mb-1 px-1 text-sm font-semibold">
            {monthFormat.format(month.value.toDate('UTC'))}
          </h3>
          <RangeCalendar.Grid
            class="w-full table-fixed border-separate border-spacing-x-0 border-spacing-y-1"
          >
            <RangeCalendar.GridHead>
              <RangeCalendar.GridRow>
                <th scope="col" class="text-muted-foreground w-8 text-xs font-normal">
                  <abbr title="Kalenderwoche" class="no-underline">KW</abbr>
                </th>
                {#each weekdays as weekday, i (i)}
                  <RangeCalendar.HeadCell class="text-muted-foreground h-7 text-xs font-normal">
                    {weekday.slice(0, 2)}
                  </RangeCalendar.HeadCell>
                {/each}
              </RangeCalendar.GridRow>
            </RangeCalendar.GridHead>
            <RangeCalendar.GridBody>
              {#each month.weeks as week (week[0].toString())}
                <RangeCalendar.GridRow>
                  <th
                    scope="row"
                    class="text-muted-foreground border-r pr-1.5 text-right text-xs font-normal tabular-nums"
                  >
                    {isoWeek(week[0].toString())}
                  </th>
                  {#each week as date (date.toString())}
                    <RangeCalendar.Cell {date} month={month.value} class="h-9 p-0">
                      {#if date.month === month.value.month}
                        {@render day(date)}
                      {/if}
                    </RangeCalendar.Cell>
                  {/each}
                </RangeCalendar.GridRow>
              {/each}
            </RangeCalendar.GridBody>
          </RangeCalendar.Grid>
        </div>
      {/each}
    </div>
  {/snippet}
</RangeCalendar.Root>

{#snippet day(date: DateValue)}
  {@const iso = date.toString()}
  {@const dayEntries = entriesByDay.get(iso) ?? []}
  {@const lanes = kinds.flatMap((k) => dayEntries.filter((e) => e.kind === k))}
  {@const holiday = holidays.get(iso)}
  {@const half = halfOf(iso)}
  {@const names = [...lanes.map(entryName), holiday && `Feiertag ${holiday}`].filter(Boolean)}
  <RangeCalendar.Day>
    {#snippet child({ props })}
      <!-- Entries lie as bands on the background of their half, split into lanes where they overlap;
        hover, highlight and selection start lie on top as an ::after overlay. -->
      <div
        {...props}
        title={names.join('\n') || undefined}
        aria-label={[
          fmtDateFull(iso),
          ...names,
          half && `${half === 'first' ? 'erste' : 'zweite'} Semesterhälfte`
        ]
          .filter(Boolean)
          .join(', ')}
        class={cn(
          'relative flex size-full items-center justify-center text-sm tabular-nums outline-none select-none after:absolute after:inset-0 after:ring-inset',
          'focus-visible:ring-ring/60 focus-visible:z-10 focus-visible:ring-[3px]',
          mode === 'select' && !lanes.length
            ? 'cursor-default'
            : 'hover:after:bg-foreground/10 cursor-pointer',
          half && HALF_CLASSES[half],
          getDayOfWeek(date, 'de-DE') > 4 && 'text-muted-foreground',
          'data-today:text-primary data-today:font-bold',
          'data-highlighted:after:bg-[color-mix(in_oklab,var(--brush)_30%,transparent)]',
          'data-selection-start:z-10 data-selection-start:after:ring-2 data-selection-start:after:ring-(--brush)',
          'data-disabled:text-muted-foreground/50 data-disabled:cursor-not-allowed data-disabled:after:hidden'
        )}
      >
        {#each lanes as entry, lane (entry.id)}
          <span
            class={cn(
              'absolute inset-x-0',
              SEMESTER_PLAN_KIND_CLASSES[entry.kind],
              entry.start === iso && 'left-1 rounded-l-md',
              entry.end === iso && 'right-1 rounded-r-md'
            )}
            style:top="calc(3px + {lane} * (100% - 6px) / {lanes.length})"
            style:height="calc((100% - 6px) / {lanes.length})"
            aria-hidden="true"
          ></span>
        {/each}
        {#if holiday}<span class={cn('absolute inset-0', HATCH)} aria-hidden="true"></span>{/if}
        <span class="relative">{date.day}</span>
      </div>
    {/snippet}
  </RangeCalendar.Day>
{/snippet}
