<script lang="ts">
  import * as Popover from '#lib/components/ui/popover/index.ts'
  import { flushSync } from 'svelte'
  import { fmtDayLong, fmtWeekdayLong } from './dates.ts'
  import { getInteraction } from './interaction.svelte.ts'
  import { itemsBetween, type Item } from './layout.ts'
  import RowEvent, { LANE_HEIGHT } from './row-event.svelte'

  interface Props {
    day: number
    /** Items in display order, also of other days. */
    items: Item[]
    /** Number of events without space in the grid. */
    count: number
    onclick: (item: Item, event: MouseEvent) => void
  }

  let { day, items, count, onclick }: Props = $props()

  let button = $state.raw<HTMLButtonElement>()
  let open = $state(false)

  const interaction = getInteraction()
  // Makes way for an event that is dragged from here to another day.
  $effect(() => {
    if (interaction.dragging) open = false
  })

  const title = $derived(`${fmtWeekdayLong(day)}, ${fmtDayLong(day)}`)

  function close() {
    open = false
    // The popover holds the focus until it is gone.
    flushSync()
    button?.focus({ preventScroll: true })
  }
</script>

<button
  bind:this={button}
  type="button"
  class="text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-ring mx-0.5 mb-0.5 truncate rounded-sm px-1 py-0.5 text-left focus-visible:outline-2"
  aria-label="{count} weitere, alle Termine am {title}"
  aria-haspopup="dialog"
  aria-expanded={open}
  onclick={() => (open ? close() : (open = true))}
>
  +{count}<span class="max-sm:hidden">&nbsp;weitere</span>
</button>

<!-- Created on opening: a month has up to 25 of these buttons. -->
{#if open}
  {@const events = itemsBetween(items, day, day).filter((item) => !item.background)}
  <Popover.Root bind:open={() => open, close}>
    <Popover.Content
      customAnchor={button ?? null}
      aria-label={title}
      class="flex max-h-[min(28rem,var(--bits-popover-content-available-height))] w-80 max-w-[calc(100vw-1rem)] flex-col p-0"
      collisionPadding={8}
      onInteractOutside={(event) => {
        // The button closes it by itself.
        if (button?.contains(event.target as Node)) event.preventDefault()
      }}
      onCloseAutoFocus={(event) => event.preventDefault()}
    >
      <h4 class="border-b px-3 py-2 text-sm font-semibold">{title}</h4>
      <div
        data-day={day}
        {@attach interaction.source}
        class="min-h-0 overflow-y-auto p-1.5 select-none"
      >
        <div class="relative" style:height="{events.length * LANE_HEIGHT}rem">
          {#each events as item, lane (item.key)}
            <RowEvent
              bar={{
                item,
                col: 0,
                span: 1,
                lane,
                continuesBefore: item.firstDay < day,
                continuesAfter: item.lastDay > day
              }}
              columns={1}
              top={0}
              onclick={(item, event) => {
                // First, so that the focus returns here from a dialog that the click opens.
                close()
                onclick(item, event)
              }}
            />
          {/each}
        </div>
      </div>
    </Popover.Content>
  </Popover.Root>
{/if}
