<script lang="ts">
  import { Badge } from '#lib/components/ui/badge/index.ts'
  import { Button, buttonVariants } from '#lib/components/ui/button/index.ts'
  import * as Command from '#lib/components/ui/command/index.ts'
  import * as Form from '#lib/components/ui/form/index.ts'
  import * as Popover from '#lib/components/ui/popover/index.ts'
  import { Separator } from '#lib/components/ui/separator/index.ts'
  import type { ModificationStatus } from '#lib/components/forms/module-draft-keys.ts'
  import { getFieldHighlightClasses } from '#lib/components/forms/module-draft-keys.ts'
  import { cn } from '#lib/utils.js'
  import { Check, CirclePlus } from '@lucide/svelte'
  import ModificationIndicator from '../modification-indicator.svelte'
  import { PagedSearch } from '../paged-search.svelte'
  import CommandShowMore from '../command-show-more.svelte'
  import type { ModuleFilterOption } from './types'
  import OptionDetail from './option-detail.svelte'

  interface CommonProps {
    label: string
    description?: string
    options: ModuleFilterOption[]
    value: string[]
    maxVisibleBadges?: number
    width?: string
    disabled?: boolean
    searchPlaceholder?: string
  }

  type FormProps = CommonProps & {
    form: any // eslint-disable-line @typescript-eslint/no-explicit-any
    name: string
    errors?: any // eslint-disable-line @typescript-eslint/no-explicit-any
    modificationStatus?: ModificationStatus
    handleSelect?: never
    clearFilters?: never
  }

  type FilterProps = CommonProps & {
    form?: never
    name?: never
    errors?: never
    modificationStatus?: never
    handleSelect: (id: string) => void
    clearFilters: () => void
  }

  type Props = FormProps | FilterProps

  let {
    form,
    name,
    label,
    description,
    options,
    value = $bindable(),
    errors = {},
    maxVisibleBadges = 4,
    width = 'w-[min(100vw-1.5rem,560px)]',
    modificationStatus,
    disabled = false,
    searchPlaceholder = 'Modul suchen…',
    handleSelect,
    clearFilters
  }: Props = $props()

  let open = $state(false)
  const query = new PagedSearch()

  const mode = $derived.by(() => {
    assertValidMode({ form, name, handleSelect, clearFilters })
    return form !== undefined && form !== null ? 'form' : 'filter'
  })
  const hasFormField = $derived(mode === 'form')
  const fieldName = $derived(name ?? '')
  const hasActiveSelection = $derived(value.length > 0)

  const optionById = $derived.by(() => new Map(options.map((option) => [option.id, option])))
  const selectedSet = $derived(new Set(value))

  // Manual filtering keeps Command from scoring/sorting every module on each keystroke.
  const filteredOptions = $derived.by(() => {
    const matched = options.filter((option) => query.matches(option.searchText))

    if (selectedSet.size === 0) {
      return matched
    }

    const selected: ModuleFilterOption[] = []
    const unselected: ModuleFilterOption[] = []
    for (const option of matched) {
      if (selectedSet.has(option.id)) {
        selected.push(option)
      } else {
        unselected.push(option)
      }
    }
    return [...selected, ...unselected]
  })

  const displayedSelection = $derived.by(() => {
    if (value.length <= maxVisibleBadges) {
      return { ids: value, overflow: 0 }
    }
    return {
      ids: value.slice(0, maxVisibleBadges),
      overflow: value.length - maxVisibleBadges
    }
  })

  const triggerButtonClass = $derived(
    cn(
      'h-8 border-2 transition-[color,box-shadow,background-color,border-color] duration-200',
      !hasActiveSelection && 'border-dashed',
      hasActiveSelection && [
        'border-solid border-primary/28 hover:border-primary/35 dark:border-primary/55',
        'bg-primary/5 hover:bg-primary/10 dark:bg-primary/15 dark:hover:bg-primary/22'
      ]
    )
  )

  function validate() {
    if (hasFormField) {
      form.validate(fieldName)
    }
  }

  function setValue(nextValue: string[]) {
    value = nextValue
    validate()
  }

  function toggle(id: string) {
    if (disabled) return

    if (handleSelect) {
      handleSelect(id)
      query.text = ''
      validate()
      return
    }

    const currentSelection = [...value]
    const index = currentSelection.indexOf(id)

    if (index > -1) {
      currentSelection.splice(index, 1)
    } else {
      currentSelection.push(id)
    }

    setValue(currentSelection)
    query.text = ''
  }

  function clear() {
    if (disabled) return

    if (clearFilters) {
      clearFilters()
      validate()
    } else {
      setValue([])
    }
    query.text = ''
    open = false
  }

  function handleOpenChange(nextOpen: boolean) {
    open = nextOpen
    if (!nextOpen) {
      query.text = ''
    }
  }

  function getOptionBadgeLabel(id: string): string {
    return optionById.get(id)?.abbreviation ?? id
  }

  function assertValidMode({
    form,
    name,
    handleSelect,
    clearFilters
  }: {
    form: unknown
    name: unknown
    handleSelect: unknown
    clearFilters: unknown
  }) {
    if (form === null || name === null) {
      throw new Error('ModuleMultiSelect: form and name must not be null.')
    }

    const hasForm = form !== undefined && form !== null
    const hasName = name !== undefined && name !== null
    const hasHandleSelect = handleSelect !== undefined
    const hasClearFilters = clearFilters !== undefined

    if (hasForm !== hasName) {
      throw new Error('ModuleMultiSelect: form and name must be provided together.')
    }

    if (hasName && (typeof name !== 'string' || name.length === 0)) {
      throw new Error('ModuleMultiSelect: name must be a non-empty string.')
    }

    if (hasForm && (hasHandleSelect || hasClearFilters)) {
      throw new Error('ModuleMultiSelect: form mode cannot use filter callbacks.')
    }

    if (!hasForm && (!hasHandleSelect || !hasClearFilters)) {
      throw new Error(
        'ModuleMultiSelect: filter mode requires handleSelect and clearFilters callbacks.'
      )
    }
  }
</script>

{#snippet triggerContent()}
  <CirclePlus class="size-4" />
  {label}
  {#if value.length > 0}
    <Separator orientation="vertical" class="mx-1 h-4" />
    <Badge variant="secondary" class="rounded-sm px-1 font-normal sm:hidden">
      {value.length} Ausgewählt
    </Badge>
    <div class="hidden min-w-0 flex-1 space-x-1 sm:flex">
      {#each displayedSelection.ids as id (id)}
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
{/snippet}

{#snippet dropdownMenu()}
  <Popover.Content class="{width} p-0" align="start">
    <!-- shouldFilter=false is the switch into manual mode: Svelte controls filtering and
      the amount of mounted items; Command still handles focus/selection semantics. -->
    <Command.Root shouldFilter={false}>
      <Command.Input
        bind:value={query.text}
        placeholder={searchPlaceholder}
        class="h-8 border-0 shadow-none focus:ring-0"
      />
      <Command.List class="max-h-[360px]">
        {#if filteredOptions.length === 0}
          <div class="text-muted-foreground py-6 text-center text-sm">Keine Ergebnisse</div>
        {:else}
          <Command.Group>
            {#each query.page(filteredOptions) as option (option.id)}
              <Command.Item
                value={option.id}
                class="items-start gap-2 py-2 pr-2"
                onSelect={() => toggle(option.id)}
                {disabled}
              >
                <div
                  class={cn(
                    'border-primary mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-sm border',
                    selectedSet.has(option.id)
                      ? 'bg-primary text-primary-foreground'
                      : 'opacity-50 [&_svg]:invisible'
                  )}
                >
                  <Check class="size-4" />
                </div>

                <div class="flex min-w-0 flex-1 flex-col gap-1">
                  <div
                    class="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                  >
                    <span class="min-w-0 text-sm leading-snug font-medium wrap-break-word">
                      {option.label}
                    </span>

                    <div class="flex shrink-0 flex-wrap items-center gap-1 sm:justify-end sm:pl-1">
                      <Badge
                        variant="outline"
                        class="text-muted-foreground h-5 shrink-0 rounded-sm px-1.5 text-[0.6875rem] font-medium"
                      >
                        {option.abbreviation}
                      </Badge>
                      {#if option.ectsLabel}
                        <Badge
                          variant="outline"
                          class="text-muted-foreground h-5 shrink-0 rounded-sm px-1.5 text-[0.6875rem] font-normal"
                        >
                          {option.ectsLabel}
                        </Badge>
                      {/if}
                    </div>
                  </div>

                  <OptionDetail {option} />
                </div>
              </Command.Item>
            {/each}
          </Command.Group>
          <CommandShowMore
            hidden={filteredOptions.length - query.limit}
            onSelect={() => query.showMore()}
          />
        {/if}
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

{#if hasFormField}
  {#if modificationStatus}
    <div class="space-y-2 {getFieldHighlightClasses(modificationStatus)}">
      <div class="flex items-center justify-between">
        <span class="text-foreground text-sm font-medium">{label}</span>
        <ModificationIndicator status={modificationStatus} iconOnly={false} inline={true} />
      </div>
      <Form.Field {form} name={fieldName}>
        <Popover.Root bind:open onOpenChange={handleOpenChange}>
          <Form.Control>
            {#snippet children({ props })}
              <Popover.Trigger
                {...props}
                role="combobox"
                {disabled}
                class={cn(
                  buttonVariants({ variant: 'outline' }),
                  'h-10 w-full justify-start px-3 py-2 text-left font-normal',
                  errors[fieldName] && 'border-destructive',
                  disabled && 'cursor-not-allowed opacity-50'
                )}
              >
                {@render triggerContent()}
              </Popover.Trigger>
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
    <Form.Field {form} name={fieldName}>
      <Popover.Root bind:open onOpenChange={handleOpenChange}>
        <Form.Control>
          {#snippet children({ props })}
            <Form.Label>{label}</Form.Label>
            <Popover.Trigger
              {...props}
              role="combobox"
              {disabled}
              class={cn(
                buttonVariants({ variant: 'outline' }),
                'h-10 w-full justify-start px-3 py-2 text-left font-normal',
                errors[fieldName] && 'border-destructive',
                disabled && 'cursor-not-allowed opacity-50'
              )}
            >
              {@render triggerContent()}
            </Popover.Trigger>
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
{:else}
  <Popover.Root bind:open onOpenChange={handleOpenChange}>
    <Popover.Trigger
      type="button"
      class={cn(buttonVariants({ variant: 'outline', size: 'sm' }), triggerButtonClass)}
      {disabled}
    >
      {@render triggerContent()}
    </Popover.Trigger>
    {@render dropdownMenu()}
  </Popover.Root>
{/if}
