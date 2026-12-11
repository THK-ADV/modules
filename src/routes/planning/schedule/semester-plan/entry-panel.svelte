<script lang="ts" module>
  import type { SemesterPlanEntry, SemesterPlanKind } from '#lib/schemas/schedule.ts'

  /** Preset of a new entry; the range is missing when it is created without painting. */
  export type Preset = { kind: SemesterPlanKind; start?: string; end?: string; label?: null }
</script>

<script lang="ts">
  import { SEMESTER_PLAN_KIND_CLASSES } from '#lib/calendar/types.ts'
  import DateRangePicker from '#lib/components/date-range-picker.svelte'
  import { Button } from '#lib/components/ui/button/index.js'
  import * as Dialog from '#lib/components/ui/dialog/index.js'
  import { Input } from '#lib/components/ui/input/index.js'
  import * as RadioGroup from '#lib/components/ui/radio-group/index.js'
  import { getErrorMessage } from '#lib/errors.ts'
  import { plural } from '#lib/formats.ts'
  import { semesterPlanKindLabels } from '#lib/schemas/schedule.ts'
  import { cn } from '#lib/utils.ts'
  import { LoaderCircle, Plus, Save, Trash2, X } from '@lucide/svelte'
  import { untrack } from 'svelte'
  import {
    createSemesterPlanEntry,
    deleteSemesterPlanEntry,
    updateSemesterPlanEntry
  } from './semester-plan.remote'
  import FeedbackButton from './feedback-button.svelte'
  import { eachDay, entryName, fmtRange, isoWeek, kindMeta, kinds, type Range } from './plan.ts'

  let {
    value,
    semester,
    entries,
    closable,
    onClose,
    onSaved,
    onOpen,
    onDeleted
  }: {
    value: SemesterPlanEntry | Preset
    semester: string
    /** All entries of the semester, to check overlaps. */
    entries: SemesterPlanEntry[]
    /** Shows an own close button; a sheet brings its own. */
    closable: boolean
    onClose: () => void
    onSaved: (entry: SemesterPlanEntry) => void
    onOpen: (entry: SemesterPlanEntry) => void
    onDeleted: () => void
  } = $props()

  const entry = $derived('id' in value ? value : null)
  /** A painted range opens the panel for its label, everything else for the whole entry. */
  const focusLabel = untrack(() => !('id' in value) && !!value.start)
  // fields derive from primitives, so a refresh of other entries keeps unsaved changes
  const savedKind = $derived(value.kind)
  const savedStart = $derived(value.start)
  const savedEnd = $derived(value.end)
  const savedLabel = $derived(value.label ?? '')
  let kind = $derived(savedKind)
  let range = $derived<Range | undefined>(
    savedStart && savedEnd ? { start: savedStart, end: savedEnd } : undefined
  )
  let label = $derived(savedLabel)
  let error = $state<string>()

  const overlap = $derived(
    range &&
      entries.find(
        (e) =>
          e.kind === kind && e.id !== entry?.id && e.start <= range!.end && range!.start <= e.end
      )
  )
  const weeks = $derived(range && [isoWeek(range.start), isoWeek(range.end)])

  async function save() {
    if (!range) {
      error = 'Wähle einen Zeitraum'
      return false
    }
    if (overlap) return false
    error = undefined
    const write = { kind, ...range, label: label.trim() || null, semester }
    try {
      onSaved(
        entry
          ? await updateSemesterPlanEntry({ ...write, id: entry.id })
          : await createSemesterPlanEntry(write)
      )
      return entry ? 'Gespeichert' : 'Angelegt'
    } catch (e) {
      error = getErrorMessage(e)
      return false
    }
  }

  let confirming = $state(false)
  let deleting = $state(false)
  let deleteError = $state<string>()

  async function remove() {
    if (!entry || deleting) return
    deleting = true
    try {
      await deleteSemesterPlanEntry({ id: entry.id, semester })
      confirming = false
      onDeleted()
    } catch (e) {
      deleteError = getErrorMessage(e)
    } finally {
      deleting = false
    }
  }
</script>

{#snippet section(title: string, id: string, description?: string)}
  <div class="space-y-1">
    <h3 {id} class="text-base font-semibold">{title}</h3>
    {#if description}<p class="text-muted-foreground text-sm">{description}</p>{/if}
  </div>
{/snippet}

<div class="flex h-full min-h-0 flex-col">
  <div
    class={[
      'flex items-start justify-between gap-4 border-b py-4 pl-6',
      closable ? 'pr-4' : 'pr-12'
    ]}
  >
    <div class="min-w-0 space-y-1">
      <h2
        class="text-lg font-semibold tracking-tight wrap-anywhere outline-none"
        tabindex="-1"
        {@attach (node) => {
          if (!focusLabel) node.focus()
        }}
      >
        {entry ? entryName(entry) : 'Neuer Eintrag'}
      </h2>
      {#if entry}
        <p class="text-muted-foreground text-sm">{fmtRange(entry)}</p>
      {/if}
    </div>
    {#if closable}
      <Button variant="ghost" size="icon" class="size-9 shrink-0" onclick={onClose}>
        <X aria-hidden="true" />
        <span class="sr-only">Schließen</span>
      </Button>
    {/if}
  </div>

  <div class="min-h-0 flex-1 space-y-8 overflow-y-auto px-6 py-6">
    <section class="space-y-4">
      {@render section('Art', 'entry-kind')}
      <RadioGroup.Root
        bind:value={kind}
        aria-labelledby="entry-kind"
        class="gap-0 divide-y rounded-xl border"
      >
        {#each kinds as k (k)}
          {@const Icon = kindMeta[k].icon}
          <label class="has-focus-visible:bg-accent/50 flex cursor-pointer items-start gap-3 p-4">
            <RadioGroup.Item value={k} class="mt-0.5" />
            <span class="min-w-0 flex-1 space-y-1.5">
              <span class="flex items-center gap-2 text-sm font-medium">
                <Icon class="text-muted-foreground size-4" aria-hidden="true" />
                {semesterPlanKindLabels[k]}
              </span>
              <span class="text-muted-foreground block text-xs leading-snug">
                {kindMeta[k].effect}
              </span>
            </span>
            <span
              class={cn(
                'ring-foreground/15 mt-0.5 size-3 shrink-0 rounded-[3px] ring-1 ring-inset',
                SEMESTER_PLAN_KIND_CLASSES[k]
              )}
              aria-hidden="true"
            ></span>
          </label>
        {/each}
      </RadioGroup.Root>
    </section>

    <section class="space-y-4">
      {@render section(
        'Zeitraum',
        'entry-range-title',
        'Erster und letzter Tag, beide einschließlich.'
      )}
      <div class="space-y-2">
        <DateRangePicker
          id="entry-range"
          class="w-60"
          {range}
          invalid={!!overlap}
          onchange={(r) => (range = { start: r.start!, end: r.end! })}
        />
        {#if range && weeks}
          <p class="text-muted-foreground text-xs">
            {plural([...eachDay(range.start, range.end)].length, 'Tag', 'Tage')}, KW {weeks[0]}{#if weeks[1] !== weeks[0]}–{weeks[1]}{/if}
          </p>
        {/if}
        {#if overlap}
          <p class="text-destructive flex flex-wrap items-baseline gap-x-2 text-sm" role="alert">
            Überschneidet sich mit {semesterPlanKindLabels[overlap.kind]}
            {fmtRange(overlap)}{overlap.label ? ` (${overlap.label})` : ''}
            <button
              type="button"
              class="font-medium underline underline-offset-4"
              onclick={() => onOpen(overlap)}
            >
              Eintrag öffnen
            </button>
          </p>
        {/if}
      </div>
    </section>

    <section class="space-y-4">
      {@render section(
        'Bezeichnung',
        'entry-label-title',
        'Optional, z. B. für welche Semester der Zeitraum gilt.'
      )}
      <Input
        id="entry-label"
        aria-labelledby="entry-label-title"
        class="h-9"
        placeholder="z. B. fix, 3. + 5. Semester"
        bind:value={label}
        {@attach (node) => {
          if (focusLabel) node.focus()
        }}
      />
    </section>

    {#if error}
      <p class="text-destructive text-sm" role="alert">{error}</p>
    {/if}
  </div>

  <div class="flex items-center gap-2 border-t px-6 py-4">
    {#if entry}
      <Button
        variant="ghost"
        size="icon"
        class="text-red-700 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300"
        title="Eintrag löschen"
        aria-label="Eintrag löschen"
        onclick={() => {
          deleteError = undefined
          confirming = true
        }}
      >
        <Trash2 aria-hidden="true" />
      </Button>
    {/if}
    <Button variant="outline" class="ml-auto" onclick={onClose}>Abbrechen</Button>
    <FeedbackButton
      label={entry ? 'Speichern' : 'Anlegen'}
      done={entry ? 'Gespeichert' : 'Angelegt'}
      icon={entry ? Save : Plus}
      run={save}
    />
  </div>
</div>

<Dialog.Root bind:open={confirming}>
  <Dialog.Content class="sm:max-w-md">
    <Dialog.Header>
      <Dialog.Title>Eintrag löschen</Dialog.Title>
      <Dialog.Description>
        {#if entry}{entryName(entry)} {fmtRange(entry)} wird aus dem Semesterplan entfernt.{/if}
      </Dialog.Description>
    </Dialog.Header>
    {#if deleteError}
      <p class="text-destructive text-sm" role="alert">{deleteError}</p>
    {/if}
    <Dialog.Footer class="gap-2">
      <Button variant="outline" onclick={() => (confirming = false)}>Abbrechen</Button>
      <Button variant="destructive" onclick={remove}>
        {#if deleting}
          <LoaderCircle class="animate-spin motion-reduce:animate-none" aria-hidden="true" />
        {:else}
          <Trash2 aria-hidden="true" />
        {/if}
        Löschen
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
