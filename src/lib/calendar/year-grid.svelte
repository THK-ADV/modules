<script lang="ts">
  import { semesterPlanKindLabels, type SemesterPlanKind } from '#lib/schemas/schedule.ts'
  import {
    dayOfMonth,
    firstOfMonth,
    fmtDayLong,
    fmtMonthName,
    fmtYear,
    fmtWeekday,
    fmtWeekdayLong,
    isoWeek,
    mondayOf,
    monthOf,
    skipWeekend,
    weekdayOf,
    weekdaysFrom
  } from './dates.ts'
  import type { Item } from './layout.ts'
  import { SEMESTER_PLAN_KIND_COLORS, type CalendarView } from './types.ts'

  interface Props {
    /** All items, in any order. */
    items: Item[]
    /** First month of the year. */
    january: number
    /** Reached first by keyboard. */
    date: number
    today: number
    onopen: (day: number, view: CalendarView) => void
  }

  let { items, january, date, today, onopen }: Props = $props()

  const LEVELS = 5

  const first = $derived(firstOfMonth(january))
  const last = $derived(firstOfMonth(january + 12) - 1)

  const months = $derived(
    Array.from({ length: 12 }, (_, i) => {
      const month = january + i
      const start = mondayOf(skipWeekend(firstOfMonth(month)))
      const weeks = Math.ceil((firstOfMonth(month + 1) - start) / 7)
      return { month, mondays: Array.from({ length: weeks }, (_, week) => start + week * 7) }
    })
  )

  /** The days of the year. The semester plan and holidays do not count as events. */
  const days = $derived.by(() => {
    const days = Array.from({ length: last - first + 1 }, () => ({
      count: 0,
      holiday: false,
      kinds: [] as SemesterPlanKind[],
      notes: [] as string[]
    }))
    for (const { event, background, firstDay, lastDay } of items) {
      const props = event.extendedProps
      for (let i = Math.max(firstDay - first, 0); i <= lastDay - first && i < days.length; i++) {
        const day = days[i]
        if (background) {
          day.holiday = true
          day.notes.push(`Feiertag: ${event.title}`)
        } else if (props.source === 'semesterPlan') {
          day.kinds.push(props.kind)
          day.notes.push(event.title)
        } else day.count++
      }
    }
    return days
  })
  /** Without the weekends, which are not shown. */
  const max = $derived(
    days.reduce((max, { count }, i) => (weekdayOf(first + i) < 5 ? Math.max(max, count) : max), 0)
  )
  const kinds = $derived(
    (Object.keys(semesterPlanKindLabels) as SemesterPlanKind[]).filter((kind) =>
      days.some((day) => day.kinds.includes(kind))
    )
  )

  // Equal steps up to the busiest day, so that a filter that leaves few events still tells them apart.
  const step = $derived(Math.max(Math.ceil(max / LEVELS), 1))
  const levels = $derived(Math.ceil(max / step))
  /** The colour from 1 to 5. The busiest days always have the strongest one. */
  const colorOf = (level: number) => Math.round((level * LEVELS) / levels)

  const fmtCount = (count: number) => `${count || 'Keine'} ${count === 1 ? 'Termin' : 'Termine'}`
  const fmtDay = (day: number) => `${fmtWeekdayLong(day)}, ${fmtDayLong(day)}`

  let root: HTMLElement
  /** Day that Tab reaches, the arrow keys lead on from there. */
  let active = $derived(
    skipWeekend(Math.min(Math.max(date, first), last), date > last - 3 ? -1 : 1)
  )
  let tip = $state.raw<{ day: number; left: number; top: number }>()

  function showTip(day: number, cell: Element) {
    const box = root.getBoundingClientRect()
    const { left, width, top } = cell.getBoundingClientRect()
    // Half of the widest tooltip from the edges.
    const center = Math.min(Math.max(left + width / 2 - box.left, 112), box.width - 112)
    tip = { day, left: center, top: top - box.top - 6 }
  }
  const hideTip = () => (tip = undefined)

  const KEYS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }

  function onkeydown(day: number, event: KeyboardEvent) {
    if (event.key === 'Escape') hideTip()
    const distance = KEYS[event.key]
    if (!distance) return
    event.preventDefault()
    const next = skipWeekend(day + distance, distance > 0 ? 1 : -1)
    root.querySelector<HTMLElement>(`[data-day="${next}"]`)?.focus()
  }
</script>

<div
  bind:this={root}
  role="group"
  aria-label={fmtYear(first)}
  class="year @container relative py-4 text-xs"
>
  <div class="text-muted-foreground mb-5 flex flex-wrap items-center gap-x-5 gap-y-2">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span>Termine pro Tag</span>
      {#each { length: levels }, i (i)}
        {@const from = i * step + 1}
        {@const to = Math.min((i + 1) * step, max)}
        <span class="flex items-center gap-1.5 tabular-nums">
          <span class="level-{colorOf(i + 1)} size-3 rounded-[3px]"></span>
          {from === to ? from : `${from}–${to}`}
        </span>
      {:else}
        <span>keine</span>
      {/each}
    </div>
    {#if days.some((day) => day.holiday)}
      <span class="flex items-center gap-1.5">
        <span class="holiday size-3 rounded-[3px]"></span> Feiertag
      </span>
    {/if}
    {#each kinds as kind (kind)}
      <span class="flex items-center gap-1.5">
        <span class="h-1 w-4" style:background-color={SEMESTER_PLAN_KIND_COLORS[kind]}></span>
        {semesterPlanKindLabels[kind]}
      </span>
    {/each}
  </div>

  <div class="grid grid-cols-2 gap-x-4 gap-y-6 @2xl:grid-cols-3 @2xl:gap-x-8 @5xl:grid-cols-4">
    {#each months as { month, mondays } (month)}
      {@const name = fmtMonthName(firstOfMonth(month))}
      <section>
        <h4 class="mb-1">
          <button
            type="button"
            class="hover:bg-accent focus-visible:outline-ring -ml-1 rounded-sm px-1 py-0.5 text-sm font-semibold focus-visible:outline-2 @2xl:ml-7"
            aria-label="{name} als Monat anzeigen"
            onclick={() => onopen(firstOfMonth(month), 'dayGridMonth')}
          >
            {name}
          </button>
        </h4>
        <table class="w-full table-fixed border-separate border-spacing-0" aria-label={name}>
          <thead class="text-muted-foreground">
            <tr>
              <th class="w-6 font-normal @2xl:w-8">
                <abbr title="Kalenderwoche" class="no-underline">KW</abbr>
              </th>
              {#each weekdaysFrom(mondays[0]) as day (day)}
                <th class="h-6 font-normal">{fmtWeekday(day)}</th>
              {/each}
            </tr>
          </thead>
          <tbody>
            {#each mondays as monday (monday)}
              <tr>
                <th class="text-muted-foreground pb-1 font-normal tabular-nums opacity-70">
                  {isoWeek(monday)}
                </th>
                {#each weekdaysFrom(monday) as day (day)}
                  <td class="p-0">
                    {#if monthOf(day) === month}
                      {@const { count, holiday, kinds, notes } = days[day - first]}
                      <button
                        type="button"
                        data-day={day}
                        tabindex={day === active ? 0 : -1}
                        class={[
                          'day',
                          count > 0 && `level-${colorOf(Math.ceil(count / step))}`,
                          { holiday, today: day === today }
                        ]}
                        aria-label={[fmtDay(day), fmtCount(count), ...notes].join(', ')}
                        aria-current={day === today ? 'date' : undefined}
                        onclick={() => onopen(day, 'timeGridDay')}
                        onkeydown={(event) => onkeydown(day, event)}
                        onpointerover={(event) => showTip(day, event.currentTarget)}
                        onpointerout={hideTip}
                        onfocusin={(event) => {
                          active = day
                          showTip(day, event.currentTarget)
                        }}
                        onfocusout={hideTip}
                      >
                        {dayOfMonth(day)}
                      </button>
                      <!-- Below the day, so that it does not change how its colour reads. -->
                      <div class="mb-0.5 flex h-1 flex-col">
                        {#each kinds as kind, i (i)}
                          <div
                            class="flex-1"
                            style:background-color={SEMESTER_PLAN_KIND_COLORS[kind]}
                          ></div>
                        {/each}
                      </div>
                    {/if}
                  </td>
                {/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </section>
    {/each}
  </div>

  <!-- Its day can still be one of the previous year after paging. -->
  {#if tip && days[tip.day - first]}
    <!-- The label of the day says the same. -->
    <div
      class="bg-popover text-popover-foreground pointer-events-none absolute z-20 w-max max-w-56 -translate-x-1/2 -translate-y-full rounded-md border px-3 py-1.5 shadow-md"
      style:left="{tip.left}px"
      style:top="{tip.top}px"
      aria-hidden="true"
    >
      <div class="text-sm font-semibold">{fmtCount(days[tip.day - first].count)}</div>
      <div class="text-muted-foreground">{fmtDay(tip.day)}</div>
      {#each days[tip.day - first].notes as text, i (i)}<div>{text}</div>{/each}
    </div>
  {/if}
</div>

<style>
  /* One hue, stronger with the count: darker on light, lighter on dark ground. */
  .year {
    --1: #84b9f3;
    --2: #519ced;
    --3: #2370cd;
    --4: #1757ac;
    --5: #0e3d7e;
    --ink-2: #09090b;
    --ink-3: white;
    --hatch: hsl(32 42% 40% / 0.35);
  }

  :global(.dark) .year {
    --1: #1757ac;
    --2: #2370cd;
    --3: #519ced;
    --4: #84b9f3;
    --5: #cce3fd;
    --ink-2: white;
    --ink-3: #09090b;
    --hatch: hsl(30 45% 65% / 0.4);
  }

  .day {
    display: block;
    width: calc(100% - 2px);
    height: 1.5rem;
    margin: 1px;
    border-radius: 3px;
    color: var(--muted-foreground);
    font-variant-numeric: tabular-nums;
  }

  .level-1 {
    background-color: var(--1);
    color: var(--ink-2);
  }

  .level-2 {
    background-color: var(--2);
    color: var(--ink-2);
  }

  .level-3 {
    background-color: var(--3);
    color: var(--ink-3);
  }

  .level-4 {
    background-color: var(--4);
    color: var(--ink-3);
  }

  .level-5 {
    background-color: var(--5);
    color: var(--ink-3);
  }

  .holiday {
    background-image: repeating-linear-gradient(135deg, var(--hatch) 0 1px, transparent 1px 4px);
  }

  .day:hover {
    box-shadow: 0 0 0 1px var(--foreground);
  }

  .today {
    box-shadow:
      0 0 0 1px var(--background),
      0 0 0 3px var(--foreground);
    font-weight: 700;
  }

  .day:focus-visible {
    outline: 2px solid var(--ring);
    outline-offset: 1px;
  }
</style>
