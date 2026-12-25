<script lang="ts" module>
  /** Distance between two lanes of a row in rem, so that it grows with the text. */
  export const LANE_HEIGHT = 1.4375
</script>

<script lang="ts">
  import { fmtMinute } from './dates.ts'
  import { eventLabel, eventText } from './event-text.ts'
  import { getInteraction } from './interaction.svelte.ts'
  import type { Bar, Item } from './layout.ts'

  interface Props {
    bar: Bar
    /** Number of days in the row. */
    columns: number
    /** Distance of the first lane from the top of the row in rem. */
    top: number
    /** Shows the short title. */
    short?: boolean
    onclick: (item: Item, event: MouseEvent) => void
  }

  let { bar, columns, top, short = false, onclick }: Props = $props()

  const interaction = getInteraction()
  const item = $derived(bar.item)
  const text = $derived(eventText(item.event))
  const left = $derived(bar.continuesBefore ? 0 : 2)
  const right = $derived(bar.continuesAfter ? 0 : 2)
</script>

<!-- Events over several days are solid bars, the others rows with a dot. -->
<button
  type="button"
  data-key={item.key}
  data-state={interaction.stateOf(item.key)}
  data-movable={interaction.isMovable(item) || undefined}
  class={{
    narrow: columns > 1,
    solid: item.allDay || item.firstDay < item.lastDay,
    'continues-before': bar.continuesBefore,
    'continues-after': bar.continuesAfter
  }}
  style="--lane:{LANE_HEIGHT}rem;top:{top + bar.lane * LANE_HEIGHT}rem;left:calc({(bar.col /
    columns) *
    100}% + {left}px);width:calc({(bar.span / columns) * 100}% - {left +
    right}px);--color:{text.color}"
  aria-label={eventLabel(item)}
  onclick={(event) => onclick(item, event)}
>
  {#if !item.allDay}<span class="time">{fmtMinute(item.from)}</span>{/if}
  <span class="title">{short ? text.short : text.title}</span>
  {#if text.badge}<span class="badge">{text.badge}</span>{/if}
</button>

<style>
  button {
    position: absolute;
    display: flex;
    height: calc(var(--lane) - 1px);
    align-items: center;
    gap: 0.25rem;
    border-radius: calc(var(--radius) - 4px);
    padding-inline: 0.375rem;
    font-size: 0.75rem;
    font-weight: 500;
    text-align: left;
  }

  /* A fifth of a phone holds just the dot, the time and the badge. */
  @media (width < 40rem) {
    .narrow:not(.solid) {
      gap: 0.125rem;
      overflow: hidden;
      padding-inline: 0.125rem;
    }

    .narrow:not(.solid) .title {
      visibility: hidden;
    }
  }

  button:hover {
    background-color: var(--accent);
  }

  button:focus-visible {
    z-index: 1;
    outline: 2px solid var(--ring);
  }

  .solid,
  .solid:hover {
    background-color: var(--color);
    color: white;
  }

  .continues-before {
    border-top-left-radius: 0;
    border-bottom-left-radius: 0;
  }

  .continues-after {
    border-top-right-radius: 0;
    border-bottom-right-radius: 0;
  }

  .time {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 0.25rem;
    color: color-mix(in srgb, currentColor 80%, transparent);
    font-variant-numeric: tabular-nums;
  }

  .time::before {
    width: 0.375rem;
    height: 0.375rem;
    border-radius: 50%;
    background-color: var(--color);
    content: '';
  }

  .title {
    min-width: 0;
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .badge {
    flex-shrink: 0;
    border-radius: calc(var(--radius) - 2px);
    background-color: var(--color);
    padding: 0.1875rem 0.375rem;
    color: white;
    font-size: 0.65rem;
    font-weight: 700;
    line-height: 1;
  }
</style>
