<script lang="ts">
  import { cn } from '#lib/utils.ts'
  import {
    fmtDayLong,
    fmtDayMonth,
    fmtDayMonthPadded,
    fmtMinute,
    fmtWeekday,
    fmtWeekdayLong,
    isoWeek
  } from './dates.ts'
  import DayPopover from './day-popover.svelte'
  import EventContent from './event-content.svelte'
  import { eventLabel, eventText, timeText } from './event-text.ts'
  import { getInteraction } from './interaction.svelte.ts'
  import {
    DAY_END,
    DAY_START,
    HOUR_HEIGHT,
    itemsBetween,
    placeDay,
    placeRow,
    topOf,
    type Item
  } from './layout.ts'
  import RowEvent, { LANE_HEIGHT } from './row-event.svelte'
  import RowPreview from './row-preview.svelte'

  interface Props {
    /** Day numbers of consecutive days, one per column. */
    days: number[]
    /** Items touching these days in display order. */
    items: Item[]
    /** Width of the whole grid in px. */
    width: number
    today: number
    /** Minute of the day for the now line. */
    minute: number
    onclick: (item: Item, event: MouseEvent) => void
    /** The header of a day was clicked. */
    onday: (day: number) => void
  }

  let { days, items, width, today, minute, onclick, onday }: Props = $props()

  const interaction = getInteraction()

  const AXIS_WIDTH = 48
  const hours = Array.from({ length: (DAY_END - DAY_START) / 60 }, (_, i) => DAY_START + i * 60)

  /** Width available to the events of a day, without the gutters of `.events`. */
  const columnWidth = $derived(((width - AXIS_WIDTH) / days.length - 1) * 0.975 - 2)

  // By the width of an event without padding. In a stripe not even an upright line of text has space.
  function variantOf(width: number) {
    const content = width - 14
    return content > 150 ? 'full' : content > 80 ? 'compact' : content > 2 ? 'upright' : 'stripe'
  }

  const holidays = $derived(items.filter((item) => item.background))
  /** All-day events: five rows, the last one counts the others if there are more. */
  const allDay = $derived(
    placeRow(
      items.filter((item) => item.allDay),
      days,
      5
    )
  )
  const allDayRows = $derived(
    Math.max(1, ...allDay.bars.map((bar) => bar.lane + 1), allDay.hidden.some(Boolean) ? 5 : 0)
  )

  const nowVisible = $derived(minute >= DAY_START && minute < DAY_END)
</script>

<div style:--axis="{AXIS_WIDTH}px" class="text-xs font-medium">
  <div class="bg-background sticky top-0 z-20 flex border-b" data-heading>
    <div class="text-muted-foreground w-(--axis) shrink-0 py-2.5 text-center">
      KW {isoWeek(days[0])}
    </div>
    {#each days as day (day)}
      <div
        class={cn(
          'text-muted-foreground flex min-w-0 flex-1 border-l text-center text-[0.8125rem]',
          day === today && 'font-semibold text-blue-500'
        )}
      >
        {#if days.length === 1}
          <span class="flex-1 truncate py-2">
            {fmtWeekdayLong(day)}<span class="sm:hidden">, {fmtDayMonthPadded(day)}</span>
          </span>
        {:else}
          <button
            type="button"
            class="hover:bg-accent focus-visible:outline-ring min-w-0 flex-1 truncate py-2 focus-visible:outline-2 focus-visible:-outline-offset-2"
            aria-label="{fmtWeekdayLong(day)}, {fmtDayLong(day)} öffnen"
            onclick={() => onday(day)}
          >
            {fmtWeekday(day)}. {fmtDayMonth(day)}
          </button>
        {/if}
      </div>
    {/each}
  </div>

  <div class="relative flex" style:height="{allDayRows * LANE_HEIGHT + 0.5625}rem">
    <div class="text-muted-foreground w-(--axis) shrink-0 self-center text-center">Tag</div>
    <div class="relative flex flex-1">
      {#each days as day, i (day)}
        <div
          data-day={day}
          class={['flex min-w-0 flex-1 flex-col justify-end border-l', { today: day === today }]}
        >
          {#if allDay.hidden[i]}
            <DayPopover {day} {items} count={allDay.hidden[i]} {onclick} />
          {/if}
        </div>
      {/each}
      {#each allDay.bars as bar (`${bar.item.key} ${bar.col}`)}
        <RowEvent {bar} columns={days.length} top={0.25} {onclick} />
      {/each}
      {#if interaction.preview?.item.allDay}<RowPreview {days} top={0.25} />{/if}
    </div>
  </div>

  <div class="lines relative flex" style:height="{topOf(DAY_END)}px" style:--hour="{HOUR_HEIGHT}px">
    <div class="text-muted-foreground w-(--axis) shrink-0">
      {#each hours as hour (hour)}
        <div class="pt-1.5 pr-3 text-right" style:height="{HOUR_HEIGHT}px">{fmtMinute(hour)}</div>
      {/each}
    </div>

    {#each days as day (day)}
      <div
        data-day={day}
        data-slots
        class={['relative min-w-0 flex-1 border-l', { today: day === today }]}
        role="group"
        aria-label="{fmtWeekdayLong(day)}, {fmtDayLong(day)}"
      >
        {#each itemsBetween(holidays, day, day) as item (item.key)}
          <div class="holiday">
            <span>Feiertag</span>
            <span>{item.event.title}</span>
          </div>
        {/each}
        <div class="events">
          {#each placeDay(items, day) as placement (placement.item.key)}
            {@const { top, height, left, width, continuesBefore, continuesAfter } = placement}
            <!-- Keeps text and variant when only another event of the day has changed. -->
            {@const item = placement.item}
            {@const text = eventText(item.event)}
            {@const available = columnWidth * width}
            {@const variant = variantOf(available)}
            <button
              type="button"
              data-key={item.key}
              data-state={interaction.stateOf(item.key)}
              data-movable={interaction.isMovable(item) || undefined}
              data-resize={interaction.isResizable(item)
                ? `${continuesBefore ? '' : 'start'} ${continuesAfter ? '' : 'end'}`
                : undefined}
              class={[
                'event',
                variant,
                {
                  slim: height < 40,
                  'continues-before': continuesBefore,
                  'continues-after': continuesAfter
                }
              ]}
              style="top:{top}px;height:{height - 1}px;left:{left * 100}%;width:calc({width *
                100}% - {Math.min(Math.floor(available / 3), 2)}px);background-color:{item.event
                .backgroundColor};border-color:{text.color}"
              aria-label={eventLabel(item)}
              onclick={(event) => onclick(item, event)}
            >
              {#if variant === 'upright'}
                <span class="max-h-full overflow-hidden">{text.short}</span>
              {:else if variant !== 'stripe'}
                <EventContent {item} {text} compact={variant === 'compact'} />
              {/if}
            </button>
          {/each}
          {#if interaction.preview}
            {@const { item, mode } = interaction.preview}
            {#each placeDay([item], day) as placement (placement.item.key)}
              {@const { top, height, continuesBefore, continuesAfter } = placement}
              <div
                class={[
                  'preview',
                  {
                    selection: mode === 'select',
                    slim: height < 40,
                    'continues-before': continuesBefore,
                    'continues-after': continuesAfter
                  }
                ]}
                style="top:{top}px;height:{height - 1}px;--color:{eventText(item.event).color}"
                aria-hidden="true"
              >
                <span class="tabular-nums">{timeText(item)}</span>
                <span class="min-h-0 overflow-hidden font-semibold">{item.event.title}</span>
              </div>
            {/each}
          {/if}
        </div>
        {#if day === today && nowVisible}
          <div class="now" style:top="{topOf(minute)}px"></div>
        {/if}
      </div>
    {/each}
  </div>
</div>

<style>
  /* Solid lines at full hours, dashed ones at half hours. */
  .lines {
    --half: hsl(240 5.9% 90% / 0.6);
    background-image:
      linear-gradient(var(--border) 1px, transparent 1px),
      conic-gradient(from 270deg at 3px 1px, var(--half) 90deg, transparent 0);
    background-position:
      0 0,
      0 calc(var(--hour) / 2);
    background-size:
      100% var(--hour),
      6px var(--hour);
  }

  :global(.dark) .lines {
    --half: hsl(240 3.7% 25%);
  }

  .today {
    background-color: hsl(217 91% 60% / 0.08);
  }

  :global(.dark) .today {
    background-color: hsl(217 91% 60% / 0.12);
  }

  .events {
    position: absolute;
    inset: 0 2.5% 0 2px;
  }

  .event {
    position: absolute;
    display: flex;
    min-width: 2px;
    flex-direction: column;
    align-items: stretch;
    contain: strict;
    border-left: 8px solid;
    border-radius: calc(var(--radius) - 2px);
    padding: 0.625rem 0.75rem;
    color: white;
    text-align: left;
    box-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05);
    transition:
      box-shadow 0.15s ease,
      transform 0.15s ease;
  }

  .event:hover {
    transform: translateY(-1px);
    box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1);
  }

  .event:focus-visible {
    z-index: 1;
    outline: none;
    box-shadow:
      0 0 0 2px var(--background),
      0 0 0 4px var(--ring);
  }

  /* The ends of an event that resize it. Pressing long shows them on touch screens. */
  [data-resize~='start']::before,
  [data-resize~='end']::after {
    position: absolute;
    inset-inline: 0;
    height: min(8px, 33%);
    cursor: ns-resize;
    content: '';
  }

  [data-resize~='start']::before {
    top: 0;
  }

  [data-resize~='end']::after {
    bottom: 0;
  }

  [data-state='active']::before,
  [data-state='active']::after {
    background: radial-gradient(circle, white 3px, transparent 3.5px);
  }

  .event[data-state='active'] {
    z-index: 2;
    box-shadow: 0 0 0 2px var(--ring);
  }

  .preview {
    position: absolute;
    inset-inline: 0 2px;
    z-index: 3;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border-radius: calc(var(--radius) - 2px);
    padding: 0.25rem 0.5rem;
    background-color: var(--color);
    color: white;
    font-size: 0.75rem;
    line-height: 1.25;
    box-shadow: 0 4px 12px rgb(0 0 0 / 0.25);
    pointer-events: none;
  }

  .preview.slim {
    flex-direction: row;
    gap: 0.375rem;
    padding-block: 0.125rem;
    white-space: nowrap;
  }

  .selection {
    background-color: hsl(217 91% 60% / 0.25);
    color: var(--foreground);
    box-shadow: inset 0 0 0 1px hsl(217 91% 60%);
  }

  /* Too narrow for lines: only the title, written downwards. */
  .upright,
  .stripe {
    align-items: center;
    border-left: 0;
    padding: 0.375rem 0;
  }

  .upright span {
    font-weight: 700;
    line-height: 1;
    white-space: nowrap;
    writing-mode: vertical-lr;
  }

  /* Up to half an hour: one line of the title and what fits below. */
  .slim {
    padding-block: 0.0625rem;
    --title-lines: 1;
    --title-margin: 0;
  }

  .continues-before {
    border-top-left-radius: 0;
    border-top-right-radius: 0;
  }

  .continues-after {
    border-bottom-left-radius: 0;
    border-bottom-right-radius: 0;
  }

  .now {
    position: absolute;
    inset-inline: 0;
    z-index: 10;
    border-top: 2px solid hsl(0 84% 60%);
    pointer-events: none;
  }

  .now::before {
    position: absolute;
    top: -6px;
    left: -5px;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background-color: hsl(0 84% 60%);
    content: '';
  }

  /* Warm, to differ from today. */
  .holiday {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    padding: 0.5rem 0.875rem;
    background-color: hsl(32 42% 48% / 0.13);
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.25;
  }

  :global(.dark) .holiday {
    background-color: hsl(30 36% 52% / 0.22);
  }

  .holiday span:first-child {
    font-size: 0.75rem;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    opacity: 0.88;
  }

  @media (width < 40rem) {
    .holiday {
      align-items: center;
      padding: 0.375rem 0;
    }

    .holiday span {
      writing-mode: vertical-lr;
      white-space: nowrap;
    }
  }
</style>
