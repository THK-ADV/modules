<script lang="ts">
  import { Badge } from '#lib/components/ui/badge/index.js'
  import { Button } from '#lib/components/ui/button/index.js'
  import * as Dialog from '#lib/components/ui/dialog/index.js'
  import { Input } from '#lib/components/ui/input/index.js'
  import { courseMergeSchema, managers, type Course } from '#lib/schemas/courses.ts'
  import { getErrorMessage } from '#lib/errors.ts'
  import { plural } from '#lib/formats.ts'
  import { cn, stateBadge } from '#lib/utils.ts'
  import { LoaderCircle, Merge } from '@lucide/svelte'
  import PhaseSelect from './phase-select.svelte'
  import { mergeCourses } from './courses.remote'

  let {
    open = $bindable(false),
    courses,
    onMerged
  }: {
    open: boolean
    /** Courses to merge, at least two; the dialog is recreated for each selection. */
    courses: Course[]
    onMerged: (target: Course) => void
  } = $props()

  // svelte-ignore state_referenced_locally
  const first = courses[0]
  let name = $state(first?.name ?? '')
  let abbrev = $state(first?.abbrev ?? '')
  let phase = $state(first?.phase ?? 'full')
  let error = $state<string>()
  let merging = $state(false)

  const trimmed = $derived(name.trim())
  /** The course whose name is taken keeps its id; a custom name goes to the first one. */
  const named = $derived(courses.find((c) => c.name === trimmed))
  const target = $derived(named ?? first)
  /** One course per distinct name. */
  const names = $derived([...new Map(courses.map((c) => [c.name, c])).values()])
  const modules = $derived(
    [...new Map(courses.flatMap((c) => c.modules.map((m) => [m.id, m]))).values()].toSorted(
      (a, b) => a.title.localeCompare(b.title, 'de')
    )
  )

  /** Takes over name, abbreviation and phase of the course. */
  function adopt(course: Course) {
    name = course.name
    abbrev = course.abbrev
    phase = course.phase
  }

  async function merge() {
    if (merging || !target) return
    const parsed = courseMergeSchema.safeParse({
      target: target.id,
      sources: courses.filter((c) => c !== target).map((c) => c.id),
      name,
      abbrev,
      phase
    })
    if (!parsed.success) return (error = parsed.error.issues[0].message)
    merging = true
    error = undefined
    try {
      await mergeCourses(parsed.data)
      open = false
      onMerged(target)
    } catch (e) {
      error = getErrorMessage(e)
    } finally {
      merging = false
    }
  }
</script>

<Dialog.Root bind:open>
  <Dialog.Content class="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-2xl">
    <Dialog.Header class="border-b py-4 pr-12 pl-6">
      <Dialog.Title>
        {plural(courses.length, 'Veranstaltung', 'Veranstaltungen')} zusammenführen
      </Dialog.Title>
      <Dialog.Description>
        Alle Module werden in einer gemeinsamen Veranstaltung gebündelt; die übrigen Veranstaltungen
        werden gelöscht.
      </Dialog.Description>
    </Dialog.Header>
    <div class="space-y-4 overflow-y-auto px-6 py-6">
      <!-- The merged course is the only object; the former names are suggestions. -->
      <section class="rounded-xl border" aria-labelledby="merge-result">
        <div class="bg-muted/25 space-y-4 rounded-t-xl border-b p-4">
          <label id="merge-result" for="merge-name" class="block text-sm font-medium">
            Name der gemeinsamen Veranstaltung
          </label>
          <Input id="merge-name" class="bg-background h-10 font-semibold" bind:value={name} />
          {#if names.length > 1}
            <div
              class="flex flex-wrap gap-2"
              role="group"
              aria-label="Name, Kürzel und Phase übernehmen"
            >
              {#each names as course (course.id)}
                <Button
                  variant="outline"
                  size="sm"
                  aria-pressed={course === named}
                  class="aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground h-7 max-w-full rounded-full font-normal"
                  onclick={() => adopt(course)}
                >
                  <span class="truncate">{course.name}</span>
                </Button>
              {/each}
            </div>
          {/if}
          <div class="grid gap-4 sm:grid-cols-[8rem_1fr]">
            <div class="space-y-1.5">
              <label for="merge-abbrev" class="text-sm font-medium">Kürzel</label>
              <Input id="merge-abbrev" class="bg-background h-9" bind:value={abbrev} />
            </div>
            <div class="space-y-1.5">
              <label for="merge-phase" class="text-sm font-medium">Phase</label>
              <PhaseSelect id="merge-phase" class="bg-background" bind:value={phase} />
            </div>
          </div>
        </div>
        <h3 id="merge-modules" class="px-4 pt-4 text-sm font-medium">
          Für {plural(modules.length, 'Modul', 'Module')}
        </h3>
        <ul class="divide-y" aria-labelledby="merge-modules">
          {#each modules as m (m.id)}
            <li class="flex items-baseline gap-3 p-4 text-sm">
              <span class="text-muted-foreground w-14 shrink-0 truncate font-mono text-xs">
                {m.abbrev}
              </span>
              <span class="min-w-0 flex-1 wrap-anywhere">
                {m.title}
                {#if m.status !== 'active'}
                  <Badge variant="outline" class={cn('font-normal', stateBadge.warning)}>
                    Inaktiv
                  </Badge>
                {/if}
                <span class="text-muted-foreground block text-xs">{managers(m)}</span>
              </span>
              <span class="text-muted-foreground text-xs whitespace-nowrap tabular-nums">
                {m.ects.toLocaleString('de')} ECTS
              </span>
            </li>
          {:else}
            <li class="text-muted-foreground p-4 text-sm">Keine Module</li>
          {/each}
        </ul>
      </section>
      {#if error}
        <p class="text-destructive text-sm" role="alert">{error}</p>
      {/if}
    </div>
    <Dialog.Footer class="gap-2 border-t px-6 py-4">
      <Button variant="outline" onclick={() => (open = false)}>Abbrechen</Button>
      <Button onclick={merge}>
        {#if merging}
          <LoaderCircle class="animate-spin motion-reduce:animate-none" aria-hidden="true" />
        {:else}
          <Merge aria-hidden="true" />
        {/if}
        Zusammenführen
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
