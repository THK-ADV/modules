<script lang="ts">
  import OptionPicker from '#lib/components/option-picker.svelte'
  import { Badge } from '#lib/components/ui/badge/index.js'
  import { Button } from '#lib/components/ui/button/index.js'
  import { Input } from '#lib/components/ui/input/index.js'
  import {
    courseWriteSchema,
    managers,
    type Course,
    type CourseModuleOption,
    type CourseWrite
  } from '#lib/schemas/courses.ts'
  import { getErrorMessage } from '#lib/errors.ts'
  import { cn, stateBadge } from '#lib/utils.ts'
  import { Check, LoaderCircle, Plus, Save, Trash2, X } from '@lucide/svelte'
  import PhaseSelect from './phase-select.svelte'
  import { createCourse, updateCourse } from './courses.remote'

  let {
    value,
    modules,
    closable = true,
    onClose,
    onCreated,
    onDelete
  }: {
    /** The course to edit or the preset of a new one. */
    value: Course | CourseWrite
    /** All assignable modules by id. */
    modules: Map<string, CourseModuleOption>
    /** Shows an own close button; a sheet brings its own. */
    closable?: boolean
    onClose: () => void
    onCreated: (course: Course) => void
    onDelete: (course: Course) => void
  } = $props()

  const course = $derived('id' in value ? value : null)

  // The fields derive from primitive saved values, so that a refreshed course, e.g. after saving or
  // adding a module from the list, only resets the fields whose saved value changed.
  const savedName = $derived(value.name)
  const savedAbbrev = $derived(value.abbrev)
  const savedPhase = $derived(value.phase)
  const savedModules = $derived(
    ('id' in value ? value.modules.map((m) => m.id) : value.modules).join()
  )
  const savedIds = $derived(savedModules ? savedModules.split(',') : [])
  let name = $derived(savedName)
  let abbrev = $derived(savedAbbrev)
  let phase = $derived(savedPhase)
  let selected = $derived(savedIds)
  const dirty = $derived(
    name !== savedName ||
      abbrev !== savedAbbrev ||
      phase !== savedPhase ||
      selected.length !== savedIds.length ||
      selected.some((id) => !savedIds.includes(id))
  )

  /** Whether the panel has unsaved changes. */
  export const isDirty = () => dirty

  let busy = $state(false)
  /** Past participle of the action that just succeeded. */
  let done = $state<string>()
  let error = $state<string>()

  async function save() {
    if (busy) return
    const parsed = courseWriteSchema.safeParse({ name, abbrev, phase, modules: selected })
    if (!parsed.success) return (error = parsed.error.issues[0].message)
    // the trimmed texts are saved
    name = parsed.data.name
    abbrev = parsed.data.abbrev
    busy = true
    error = undefined
    const label = course ? 'Gespeichert' : 'Angelegt'
    try {
      if (course) await updateCourse({ id: course.id, ...parsed.data })
      else onCreated(await createCourse(parsed.data))
      done = label
      setTimeout(() => done === label && (done = undefined), 2000)
    } catch (e) {
      error = getErrorMessage(e)
    } finally {
      busy = false
    }
  }

  const options = $derived(
    [...modules.values()].map((m) => ({
      id: m.id,
      label: m.title,
      hint:
        m.abbrev +
        (m.courseCount === 0
          ? ' · ohne Veranstaltung'
          : m.courseCount > 1
            ? ` · ${m.courseCount} Veranstaltungen`
            : ''),
      keywords: m.moduleManagement.map((p) => p.label)
    }))
  )
  const toggle = (id: string) =>
    (selected = selected.includes(id) ? selected.filter((m) => m !== id) : [...selected, id])
</script>

<div class="flex h-full min-h-0 flex-col">
  <div class="flex items-start justify-between gap-4 border-b py-4 pr-4 pl-6">
    <h2
      class="text-lg font-semibold tracking-tight wrap-anywhere outline-none"
      tabindex="-1"
      {@attach (node) => node.focus()}
    >
      {course ? course.name : 'Neue Veranstaltung'}
    </h2>
    {#if closable}
      <Button variant="ghost" size="icon" class="size-9 shrink-0" onclick={onClose}>
        <X aria-hidden="true" />
        <span class="sr-only">Schließen</span>
      </Button>
    {/if}
  </div>

  <div class="min-h-0 flex-1 space-y-8 overflow-y-auto px-6 py-6">
    <section class="space-y-4">
      <div class="space-y-1">
        <h3 class="text-base font-semibold">Name und Kürzel</h3>
        <p class="text-muted-foreground text-sm">
          Erscheinen im Veranstaltungsplan; müssen nicht eindeutig sein.
        </p>
      </div>
      <div class="grid gap-4 sm:grid-cols-[1fr_8rem]">
        <div class="space-y-1.5">
          <label for="course-name" class="text-sm font-medium">Name</label>
          <Input id="course-name" class="h-9" bind:value={name} />
        </div>
        <div class="space-y-1.5">
          <label for="course-abbrev" class="text-sm font-medium">Kürzel</label>
          <Input id="course-abbrev" class="h-9" bind:value={abbrev} />
        </div>
      </div>
    </section>

    <section class="space-y-4">
      <div class="space-y-1">
        <h3 class="text-base font-semibold"><label for="course-phase">Phase</label></h3>
        <p class="text-muted-foreground text-sm">
          Teil des Semesters, in dem die Veranstaltung stattfindet.
        </p>
      </div>
      <PhaseSelect id="course-phase" bind:value={phase} />
    </section>

    <section class="space-y-4">
      <div class="space-y-1">
        <h3 id="course-modules" class="text-base font-semibold">Module</h3>
        <p class="text-muted-foreground text-sm">
          Die Veranstaltung wird für diese Module angeboten.
        </p>
      </div>
      {#if selected.length}
        <ul class="divide-y rounded-xl border" aria-labelledby="course-modules">
          {#each selected as id (id)}
            {@const module = modules.get(id)}
            {@const title = module?.title ?? 'Unbekanntes Modul'}
            <li class="flex items-center gap-2 py-3 pr-3 pl-4">
              <div class="min-w-0 flex-1 space-y-1.5 py-1 text-sm">
                <p class="font-medium wrap-anywhere">
                  {title}
                  {#if module && module.status !== 'active'}
                    <Badge variant="outline" class={cn('ml-1 font-normal', stateBadge.warning)}>
                      Inaktiv
                    </Badge>
                  {/if}
                </p>
                {#if module}
                  <p class="text-muted-foreground text-xs">
                    {module.abbrev} · {module.ects} ECTS · {managers(module)}
                  </p>
                {/if}
              </div>
              <Button
                variant="ghost"
                size="icon"
                class="size-8 shrink-0"
                aria-label="{title} entfernen"
                onclick={() => toggle(id)}
              >
                <X aria-hidden="true" />
              </Button>
            </li>
          {/each}
        </ul>
      {/if}
      <OptionPicker
        class="w-full"
        multiple
        {options}
        {selected}
        onSelect={toggle}
        label="Module auswählen"
      />
    </section>

    {#if error}
      <p class="text-destructive text-sm" role="alert">{error}</p>
    {/if}
    <Button onclick={save}>
      {#if busy}
        <LoaderCircle class="animate-spin motion-reduce:animate-none" aria-hidden="true" />
      {:else if done}
        <Check class="text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
      {:else if course}
        <Save aria-hidden="true" />
      {:else}
        <Plus aria-hidden="true" />
      {/if}
      <span class="grid justify-items-start" aria-live="polite">
        <span class={cn('col-start-1 row-start-1', done && 'invisible')}>
          {course ? 'Speichern' : 'Anlegen'}
        </span>
        <span class={cn('col-start-1 row-start-1', !done && 'invisible')}>{done}</span>
      </span>
    </Button>
  </div>

  {#if course}
    <div class="flex border-t px-6 py-4">
      <Button
        variant="ghost"
        size="sm"
        class="ml-auto text-red-700 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300"
        onclick={() => onDelete(course)}
      >
        <Trash2 aria-hidden="true" />
        Veranstaltung löschen
      </Button>
    </div>
  {/if}
</div>
