<script lang="ts">
  import { fmtMinute } from './dates.ts'
  import { eventText } from './event-text.ts'
  import { getInteraction } from './interaction.svelte.ts'
  import { placeRow } from './layout.ts'

  /** Shows in a row of days where the dragged event would be, `top` rem below its top. */
  let { days, top }: { days: number[]; top: number } = $props()

  const interaction = getInteraction()
  const item = $derived(interaction.preview?.item)
</script>

{#if item}
  {@const { title, color } = eventText(item.event)}
  {#each placeRow([item], days, 1).bars as { col, span } (col)}
    <div
      class="pointer-events-none absolute z-10 flex h-[1.375rem] items-center gap-1 rounded-sm px-1.5 text-white shadow-md"
      style="top:{top}rem;left:calc({(col / days.length) * 100}% + 2px);width:calc({(span /
        days.length) *
        100}% - 4px);background-color:{color}"
      aria-hidden="true"
    >
      {#if !item.allDay}<span class="tabular-nums">{fmtMinute(item.from)}</span>{/if}
      <span class="truncate">{title}</span>
    </div>
  {/each}
{/if}
