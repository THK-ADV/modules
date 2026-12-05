<script lang="ts">
  import { Badge } from '#lib/components/ui/badge/index.ts'
  import { Button, buttonVariants } from '#lib/components/ui/button/index.js'
  import * as Command from '#lib/components/ui/command/index.js'
  import * as Form from '#lib/components/ui/form/index.js'
  import * as Popover from '#lib/components/ui/popover/index.js'
  import { Separator } from '#lib/components/ui/separator/index.ts'
  import type { ModificationStatus } from '#lib/components/forms/module-draft-keys.ts'
  import { getFieldHighlightClasses } from '#lib/components/forms/module-draft-keys.ts'
  import { cn } from '#lib/utils.js'
  import { Check, ChevronsUpDown, CirclePlus } from '@lucide/svelte'
  import ModificationIndicator from './modification-indicator.svelte'
  import { PagedSearch } from './paged-search.svelte'
  import CommandShowMore from './command-show-more.svelte'

  interface Option {
    id: string
    label: string
    abbrev?: string
    /** Secondary text below the label, also searchable. */
    hint?: string
  }

  interface Props {
    /** Superform of the field; without it, the combobox stands alone and `label` names it for screen readers. */
    form?: any // eslint-disable-line @typescript-eslint/no-explicit-any
    name?: string // name of the field in the form
    label: string
    description?: string
    options: Option[]
    value: string[]
    errors?: any // eslint-disable-line @typescript-eslint/no-explicit-any
    maxVisibleBadges?: number
    width?: string // optional width for popover content
    modificationStatus?: ModificationStatus // optional modification tracking
    disabled?: boolean
    /** Id of the trigger without `form`, e.g. for a `<label for>`. */
    id?: string
    onValueChange?: (value: string[]) => void
  }

  let {
    form,
    name = '',
    label,
    description,
    options,
    value = $bindable(),
    errors = {},
    maxVisibleBadges = 4,
    width = 'w-[350px]', // Default width
    modificationStatus,
    disabled = false,
    id,
    onValueChange
  }: Props = $props()

  let open = $state(false)
  const query = new PagedSearch()

  function toggle(id: string) {
    const currentSelection = [...value]
    const index = currentSelection.indexOf(id)

    if (index > -1) {
      currentSelection.splice(index, 1)
    } else {
      currentSelection.push(id)
    }

    value = currentSelection
    query.text = ''
    onValueChange?.(currentSelection)
    form?.validate(name)
  }

  function clear() {
    value = []
    onValueChange?.([])
    form?.validate(name)
    query.text = ''
    open = false
  }

  function getOptionBadgeLabel(id: string): string {
    const option = options.find((option) => option.id === id)
    if (!option) {
      return id
    }
    return option.abbrev ?? option.label
  }

  let displayedSelection = $derived.by(() => {
    if (value.length <= maxVisibleBadges) {
      return { badges: value, overflow: 0 }
    }
    return {
      badges: value.slice(0, maxVisibleBadges),
      overflow: value.length - maxVisibleBadges
    }
  })

  let sortedOptions = $derived.by(() => {
    const selectedSet = new Set(value)
    const selected: Option[] = []
    const unselected: Option[] = []
    for (const o of options) {
      if (selectedSet.has(o.id)) {
        selected.push(o)
      } else {
        unselected.push(o)
      }
    }
    return [...selected, ...unselected]
  })

  const matches = $derived(
    sortedOptions.filter((o) => query.matches(o.label, o.abbrev, o.hint, o.id))
  )
</script>

{#snippet popoverContent(props: Record<string, unknown>)}
  <Popover.Trigger
    role="combobox"
    class={cn(
      buttonVariants({ variant: 'outline' }),
      'h-10 w-full justify-start px-3 py-2 text-left font-normal',
      errors[name] && 'border-destructive'
    )}
    {...props}
    {disabled}
  >
    <CirclePlus class="size-4" />
    {#if value.length > 0}
      <Separator orientation="vertical" class="mx-1 h-4" />

      <!-- Small screens: show count -->
      <Badge variant="secondary" class="rounded-sm px-1 font-normal sm:hidden">
        {value.length} Ausgewählt
      </Badge>

      <!-- Large screens: show individual badges -->
      <div class="hidden min-w-0 flex-1 space-x-1 sm:flex">
        {#each displayedSelection.badges as id (id)}
          <Badge variant="secondary" class="shrink-0 rounded-sm px-1 font-normal">
            {getOptionBadgeLabel(id)}
          </Badge>
        {/each}
        {#if displayedSelection.overflow > 0}
          <Badge variant="secondary" class="shrink-0 rounded-sm px-1 font-normal">
            +{displayedSelection.overflow} weitere
          </Badge>
        {/if}
      </div>
    {/if}
    <ChevronsUpDown class="ml-auto size-4 shrink-0 opacity-50" />
  </Popover.Trigger>
{/snippet}

{#snippet dropdownMenu()}
  <Popover.Content class="{width} p-0" align="start">
    <Command.Root shouldFilter={false}>
      <Command.Input
        bind:value={query.text}
        placeholder="Suchen…"
        class="h-8 border-0 shadow-none focus:ring-0"
      />
      <Command.List>
        {#if !matches.length}
          <p class="text-muted-foreground py-6 text-center text-sm">Keine Ergebnisse</p>
        {/if}
        <Command.Group>
          {#each query.page(matches) as { id, label, hint } (id)}
            <Command.Item value={id} onSelect={() => toggle(id)} {disabled}>
              <div
                class={cn(
                  'border-primary mr-2 flex size-4 shrink-0 items-center justify-center rounded-sm border',
                  value.includes(id)
                    ? 'bg-primary text-primary-foreground'
                    : 'opacity-50 [&_svg]:invisible'
                )}
              >
                <Check class="size-4" />
              </div>
              <span class="min-w-0">
                <span class="block">{label}</span>
                {#if hint}
                  <span class="text-muted-foreground block text-xs">{hint}</span>
                {/if}
              </span>
            </Command.Item>
          {/each}
        </Command.Group>
        <CommandShowMore hidden={matches.length - query.limit} onSelect={() => query.showMore()} />
      </Command.List>
    </Command.Root>
    {#if value.length > 0}
      <div class="border-t p-1">
        <Button variant="ghost" size="sm" class="w-full" onclick={clear}>
          Auswahl zurücksetzen
        </Button>
      </div>
    {/if}
  </Popover.Content>
{/snippet}

{#if !form}
  <Popover.Root bind:open onOpenChange={() => (query.text = '')}>
    {@render popoverContent({ id, 'aria-label': label })}
    {@render dropdownMenu()}
  </Popover.Root>
{:else if modificationStatus}
  <!-- Enhanced version with modification tracking -->
  <div class="space-y-2 {getFieldHighlightClasses(modificationStatus)}">
    <div class="flex items-center justify-between">
      <span class="text-foreground text-sm font-medium">{label}</span>
      <ModificationIndicator status={modificationStatus} iconOnly={false} inline={true} />
    </div>
    <Form.Field {form} {name}>
      <Popover.Root bind:open onOpenChange={() => (query.text = '')}>
        <Form.Control>
          {#snippet children({ props })}
            {@render popoverContent(props)}
            <input hidden value={value.join(',')} name={props.name} />
          {/snippet}
        </Form.Control>
        {@render dropdownMenu()}
      </Popover.Root>
      {#if description}
        <!-- eslint-disable-next-line svelte/no-at-html-tags -->
        <Form.Description>{@html description}</Form.Description>
      {/if}
      <Form.FieldErrors />
    </Form.Field>
  </div>
{:else}
  <!-- Standard version without modification tracking -->
  <Form.Field {form} {name}>
    <Popover.Root bind:open onOpenChange={() => (query.text = '')}>
      <Form.Control>
        {#snippet children({ props })}
          <Form.Label>{label}</Form.Label>
          {@render popoverContent(props)}
          <input hidden value={value.join(',')} name={props.name} />
        {/snippet}
      </Form.Control>
      {@render dropdownMenu()}
    </Popover.Root>
    {#if description}
      <!-- eslint-disable-next-line svelte/no-at-html-tags -->
      <Form.Description>{@html description}</Form.Description>
    {/if}
    <Form.FieldErrors />
  </Form.Field>
{/if}
