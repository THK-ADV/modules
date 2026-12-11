<script lang="ts">
  import DateRangePicker from '#lib/components/date-range-picker.svelte'
  import { Button } from '#lib/components/ui/button/index.js'
  import * as Dialog from '#lib/components/ui/dialog/index.js'
  import { plural } from '#lib/formats.ts'
  import { LoaderCircle, Save, Settings2, Trash2 } from '@lucide/svelte'
  import FeedbackButton from './feedback-button.svelte'
  import { eachDay, fmtRange, type Halves } from './plan.ts'

  let {
    halves,
    saved,
    onSave,
    onDelete
  }: {
    /** Halves to start from, drafted or saved. */
    halves: Halves
    /** Whether the semester has saved halves. */
    saved: boolean
    /** Persists the halves and resolves to an error message on failure. */
    onSave: (halves: Halves) => Promise<string | undefined>
    onDelete: () => Promise<string | undefined>
  } = $props()

  const rows = [
    ['first', 'Erste Semesterhälfte', 'Beginnt mit dem ersten Vorlesungstag des Semesters.'],
    ['second', 'Zweite Semesterhälfte', 'Beginnt nach dem Ende der ersten Hälfte.']
  ] as const

  let open = $state(false)
  let content = $state<HTMLElement | null>(null)
  let draft = $state<Halves>({})
  let error = $state<string>()
  let deleting = $state(false)

  const weeks = $derived(
    draft.first &&
      draft.second &&
      Math.ceil([...eachDay(draft.first.start, draft.second.end)].length / 7)
  )

  async function save() {
    error = await onSave(draft)
    if (error) return false
    open = false
    return true
  }

  async function remove() {
    if (deleting) return
    deleting = true
    error = await onDelete()
    deleting = false
    if (!error) open = false
  }
</script>

<Dialog.Root
  bind:open
  onOpenChange={(o) => {
    if (!o) return
    draft = { ...halves }
    error = undefined
  }}
>
  <Dialog.Trigger>
    {#snippet child({ props })}
      <Button {...props} variant="outline" class="relative">
        <Settings2 aria-hidden="true" />
        Semesterhälften
        {#if !saved}
          <span class="absolute -top-1 -right-1 size-2.5 rounded-full bg-red-500">
            <span class="sr-only">Semesterhälften fehlen</span>
          </span>
        {/if}
      </Button>
    {/snippet}
  </Dialog.Trigger>
  <Dialog.Content
    class="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-2xl"
    bind:ref={content}
    onOpenAutoFocus={(e) => {
      e.preventDefault()
      content?.focus()
    }}
  >
    <Dialog.Header class="border-b py-4 pr-12 pl-6">
      <Dialog.Title>Semesterhälften festlegen</Dialog.Title>
      <Dialog.Description>
        Die Hälften bestimmen die Vorlesungszeit des Semesters.
      </Dialog.Description>
    </Dialog.Header>
    <div class="space-y-8 overflow-y-auto px-6 py-6">
      <section class="space-y-4">
        <div class="space-y-1">
          <h3 class="text-base font-semibold">Semesterhälften</h3>
          <p class="text-muted-foreground text-sm">
            Vorlesungstage sind die Werktage der Hälften ohne Prüfungszeiträume, Blockwochen,
            Schließtage und Feiertage. Veranstaltungen mit der Phase „erste“ oder „zweite Hälfte“
            werden darin geplant.
          </p>
        </div>
        <div class="divide-y rounded-xl border">
          {#each rows as [half, title, description] (half)}
            <div class="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div class="space-y-1.5">
                <label for="phase-{half}" class="text-sm font-medium">{title}</label>
                <p class="text-muted-foreground text-xs leading-snug">{description}</p>
              </div>
              <DateRangePicker
                id="phase-{half}"
                class="h-9 w-full shrink-0 sm:w-60"
                range={draft[half]}
                invalid={!!error && !draft[half]}
                onchange={(r) => (draft[half] = { start: r.start!, end: r.end! })}
              />
            </div>
          {/each}
        </div>
        {#if draft.first && draft.second && weeks}
          <p class="text-muted-foreground text-sm">
            Ganzes Semester: {fmtRange({ start: draft.first.start, end: draft.second.end })},
            {plural(weeks, 'Woche', 'Wochen')}
          </p>
        {/if}
        {#if error}
          <p class="text-destructive text-sm" role="alert">{error}</p>
        {/if}
      </section>
    </div>
    <Dialog.Footer class="gap-2 border-t px-6 py-4">
      {#if saved}
        <Button
          variant="ghost"
          class="text-red-700 hover:text-red-800 sm:mr-auto dark:text-red-400 dark:hover:text-red-300"
          onclick={remove}
        >
          {#if deleting}
            <LoaderCircle class="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          {:else}
            <Trash2 aria-hidden="true" />
          {/if}
          Semesterhälften entfernen
        </Button>
      {/if}
      <Button variant="outline" onclick={() => (open = false)}>Abbrechen</Button>
      <FeedbackButton label="Speichern" done="Gespeichert" icon={Save} run={save} />
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
