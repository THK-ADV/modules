<script lang="ts" module>
  export interface FilterData {
    label: string
    id: string
    badge: string
  }
</script>

<script lang="ts">
  import { Badge } from '#lib/components/ui/badge/index.ts'
  import { Button, buttonVariants } from '#lib/components/ui/button/index.ts'
  import * as Command from '#lib/components/ui/command/index.ts'
  import * as Popover from '#lib/components/ui/popover/index.ts'
  import { Separator } from '#lib/components/ui/separator/index.ts'
  import { cn } from '#lib/utils.js'
  import { Check, CirclePlus } from '@lucide/svelte'
  import { PagedSearch } from './paged-search.svelte'
  import CommandShowMore from './command-show-more.svelte'

  let {
    options,
    title,
    filterValues,
    handleSelect,
    clearFilters
  }: {
    options: FilterData[]
    title: string
    filterValues: string[]
    handleSelect: (id: string) => void
    clearFilters: () => void
  } = $props()

  let open = $state(false)
  const query = new PagedSearch()

  let sortedOptions = $derived.by(() => {
    const selectedSet = new Set(filterValues)
    const selected: FilterData[] = []
    const unselected: FilterData[] = []
    for (const o of options) {
      if (selectedSet.has(o.id)) {
        selected.push(o)
      } else {
        unselected.push(o)
      }
    }
    return [...selected, ...unselected]
  })

  const matches = $derived(sortedOptions.filter((o) => query.matches(o.label, o.id)))

  function fmtBadge(option: string): string {
    return options.find((o) => o.id === option)?.badge ?? ''
  }

  const hasActiveFilters = $derived(filterValues.length > 0)

  const triggerButtonClass = $derived(
    cn(
      'h-8 border-2 transition-[color,box-shadow,background-color,border-color] duration-200',
      !hasActiveFilters && 'border-dashed',
      hasActiveFilters && [
        'border-solid border-primary/28 hover:border-primary/35 dark:border-primary/55',
        'bg-primary/5 hover:bg-primary/10 dark:bg-primary/15 dark:hover:bg-primary/22'
      ]
    )
  )
</script>

<Popover.Root bind:open onOpenChange={() => (query.text = '')}>
  <Popover.Trigger
    type="button"
    class={cn(buttonVariants({ variant: 'outline', size: 'sm' }), triggerButtonClass)}
  >
    <CirclePlus class="size-4" />
    {title}
    {#if filterValues.length > 0}
      <Separator orientation="vertical" class="mx-1 h-4" />
      <Badge variant="secondary" class="rounded-sm px-1 font-normal lg:hidden">
        {filterValues.length}
      </Badge>
      <div class="hidden space-x-1 lg:flex">
        {#if filterValues.length > 2}
          <Badge variant="secondary" class="rounded-sm px-1 font-normal">
            {filterValues.length} Ausgewählt
          </Badge>
        {:else}
          {#each filterValues as option (option)}
            <Badge variant="secondary" class="rounded-sm px-1 font-normal">
              {fmtBadge(option)}
            </Badge>
          {/each}
        {/if}
      </div>
    {/if}
  </Popover.Trigger>
  <Popover.Content class="max-w-md p-0" align="start">
    <Command.Root shouldFilter={false}>
      <Command.Input
        bind:value={query.text}
        placeholder={title}
        class="h-8 border-0 shadow-none focus:ring-0"
      />
      <Command.List>
        {#if !matches.length}
          <p class="text-muted-foreground py-6 text-center text-sm">Keine Ergebnisse</p>
        {/if}
        <Command.Group>
          {#each query.page(matches) as option (option.id)}
            <Command.Item
              value={option.id}
              onSelect={() => {
                handleSelect(option.id)
                query.text = ''
              }}
            >
              <div
                class={cn(
                  'border-primary mr-2 flex size-4 items-center justify-center rounded-sm border',
                  filterValues.includes(option.id)
                    ? 'bg-primary text-primary-foreground'
                    : 'opacity-50 [&_svg]:invisible'
                )}
              >
                <Check class="size-4" />
              </div>
              <span>{option.label}</span>
            </Command.Item>
          {/each}
        </Command.Group>
        <CommandShowMore hidden={matches.length - query.limit} onSelect={() => query.showMore()} />
      </Command.List>
    </Command.Root>
    {#if filterValues.length > 0}
      <div class="border-t p-1">
        <Button variant="ghost" size="sm" class="w-full" onclick={clearFilters}>
          Filter zurücksetzen
        </Button>
      </div>
    {/if}
  </Popover.Content>
</Popover.Root>
