<script lang="ts">
  import { buttonVariants } from '#lib/components/ui/button/index.js'
  import * as Command from '#lib/components/ui/command/index.js'
  import * as Form from '#lib/components/ui/form/index.js'
  import * as Popover from '#lib/components/ui/popover/index.js'
  import type { ModificationStatus } from '#lib/components/forms/module-draft-keys.ts'
  import { getFieldHighlightClasses } from '#lib/components/forms/module-draft-keys.ts'
  import { cn } from '#lib/utils.js'
  import { Check, ChevronsUpDown } from '@lucide/svelte'
  import ModificationIndicator from './modification-indicator.svelte'
  import { PagedSearch } from './paged-search.svelte'
  import CommandShowMore from './command-show-more.svelte'

  interface Option {
    id: string
    deLabel: string
  }

  interface Props {
    form: any // eslint-disable-line @typescript-eslint/no-explicit-any
    name: string
    label?: string
    placeholder: string
    description?: string
    options: Option[]
    value: string
    errors?: any // eslint-disable-line @typescript-eslint/no-explicit-any
    width?: string // optional width for popover content
    modificationStatus?: ModificationStatus // optional modification tracking
    disabled?: boolean
  }

  let {
    form,
    name, // name of the field in the form
    label,
    placeholder,
    description,
    options,
    value = $bindable(),
    errors = {},
    width = 'w-[350px]', // Default width
    modificationStatus,
    disabled = false
  }: Props = $props()

  let open = $state(false)
  const query = new PagedSearch()
  // The selection comes first, so it stays visible when the list pages.
  const matches = $derived(
    options
      .filter((o) => query.matches(o.deLabel, o.id))
      .sort((a, b) => +(b.id === value) - +(a.id === value))
  )

  function onSelect(id: string) {
    value = id
    form.validate(name)
    query.text = ''
    open = false
  }
</script>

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
          {#each query.page(matches) as { id, deLabel } (id)}
            <Command.Item value={id} onSelect={() => onSelect(id)} {disabled}>
              <Check class={cn('mr-2 size-4', id === value ? 'opacity-100' : 'opacity-0')} />
              <span>{deLabel}</span>
            </Command.Item>
          {/each}
        </Command.Group>
        <CommandShowMore hidden={matches.length - query.limit} onSelect={() => query.showMore()} />
      </Command.List>
    </Command.Root>
  </Popover.Content>
{/snippet}

{#if modificationStatus}
  <!-- Enhanced version with modification tracking -->
  <div class="space-y-2 {getFieldHighlightClasses(modificationStatus)}">
    <div class="flex items-center justify-between">
      {#if label}
        <span class="text-foreground text-sm font-medium">{label}</span>
      {/if}
      <ModificationIndicator status={modificationStatus} iconOnly={false} inline={true} />
    </div>
    <Form.Field {form} {name}>
      <Popover.Root bind:open onOpenChange={() => (query.text = '')}>
        <Form.Control>
          {#snippet children({ props })}
            <Popover.Trigger
              role="combobox"
              class={cn(
                buttonVariants({ variant: 'outline' }),
                'h-10 w-full justify-between px-3 py-2 text-left font-normal',
                !value && 'text-muted-foreground',
                errors[name] && 'border-destructive',
                disabled && 'cursor-not-allowed opacity-50'
              )}
              {...props}
              {disabled}
            >
              {options.find(({ id }) => id === value)?.deLabel || placeholder}
              <ChevronsUpDown class="ml-2 size-4 shrink-0 opacity-50" />
            </Popover.Trigger>
            <input hidden {value} name={props.name} />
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
          {#if label}
            <Form.Label>{label}</Form.Label>
          {/if}
          <Popover.Trigger
            role="combobox"
            class={cn(
              buttonVariants({ variant: 'outline' }),
              'h-10 w-full justify-between px-3 py-2 text-left font-normal',
              !value && 'text-muted-foreground',
              errors[name] && 'border-destructive',
              disabled && 'cursor-not-allowed opacity-50'
            )}
            {...props}
            {disabled}
          >
            {options.find(({ id }) => id === value)?.deLabel || placeholder}
            <ChevronsUpDown class="ml-2 size-4 shrink-0 opacity-50" />
          </Popover.Trigger>
          <input hidden {value} name={props.name} />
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
