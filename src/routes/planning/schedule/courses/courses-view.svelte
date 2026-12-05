<script lang="ts" module>
  import {
    createPaginatedRowModel,
    rowPaginationFeature,
    tableFeatures
  } from '@tanstack/svelte-table'

  const features = tableFeatures({
    rowPaginationFeature,
    paginatedRowModel: createPaginatedRowModel()
  })
</script>

<script lang="ts">
  import { beforeNavigate, goto } from '$app/navigation'
  import ErrorMessage from '#lib/components/error-message.svelte'
  import { ModulePreviewPlaceholder } from '#lib/components/module-detail/index.ts'
  import TablePagination from '#lib/components/table-pagination.svelte'
  import { Badge } from '#lib/components/ui/badge/index.js'
  import { Button } from '#lib/components/ui/button/index.js'
  import * as Card from '#lib/components/ui/card/index.js'
  import { Checkbox } from '#lib/components/ui/checkbox/index.js'
  import * as Dialog from '#lib/components/ui/dialog/index.js'
  import * as Empty from '#lib/components/ui/empty/index.js'
  import { Input } from '#lib/components/ui/input/index.js'
  import * as Sheet from '#lib/components/ui/sheet/index.js'
  import * as Table from '#lib/components/ui/table/index.js'
  import {
    coursePhaseLabels,
    managers,
    type Course,
    type CourseModule,
    type CourseModuleOption,
    type CourseWrite
  } from '#lib/schemas/courses.ts'
  import { getErrorMessage } from '#lib/errors.ts'
  import { cn } from '#lib/utils.ts'
  import {
    Check,
    ChevronRight,
    CircleCheck,
    LoaderCircle,
    Merge,
    Plus,
    Search,
    SquarePen,
    Trash2,
    TriangleAlert
  } from '@lucide/svelte'
  import { createTable } from '@tanstack/svelte-table'
  import { isHttpError } from '@sveltejs/kit'
  import type { Snippet } from 'svelte'
  import { MediaQuery, SvelteSet } from 'svelte/reactivity'
  import OptionPicker from '#lib/components/option-picker.svelte'
  import { plural } from '#lib/formats.ts'
  import { stateBadge } from '#lib/utils.ts'
  import RefreshButton from '#lib/components/refresh-button.svelte'
  import CoursePanel from './course-panel.svelte'
  import MergeCoursesDialog from './merge-courses-dialog.svelte'
  import { addCourseModule, deleteCourse, getCourses } from './courses.remote'

  let { header }: { header: Snippet } = $props()

  const data = $derived(await getCourses())

  const normalize = (text: string) => text.trim().toLocaleLowerCase('de')

  /** Every module of any course and every module without course, with its number of courses. */
  const modules = $derived.by(() => {
    const assigned = Map.groupBy(
      data.courses.flatMap((c) => c.modules),
      (m) => m.id
    )
    return new Map<string, CourseModuleOption>(
      [...data.modulesWithoutCourse, ...[...assigned.values()].map(([m]) => m)]
        .toSorted((a, b) => a.title.localeCompare(b.title, 'de'))
        .map((m) => [m.id, { ...m, courseCount: assigned.get(m.id)?.length ?? 0 }])
    )
  })

  const searchTexts = $derived(
    new Map(
      data.courses.map((e) => [
        e.id,
        normalize(
          `${e.name} ${e.abbrev} ${e.modules.map((m) => `${m.title} ${m.abbrev} ${managers(m)}`).join(' ')}`
        )
      ])
    )
  )
  let search = $state('')
  let pagination = $state({ pageIndex: 0, pageSize: 25 })

  /** Courses matching the search. */
  const visible = $derived.by(() => {
    const query = normalize(search)
    return query ? data.courses.filter((e) => searchTexts.get(e.id)!.includes(query)) : data.courses
  })

  const table = createTable({
    features,
    get data() {
      return visible
    },
    columns: [],
    getRowId: (row) => row.id,
    // the page is kept when commands refresh the courses and reset on search and filter changes
    autoResetPageIndex: false,
    onPaginationChange: (update) =>
      (pagination = typeof update === 'function' ? update(pagination) : update),
    state: {
      get pagination() {
        return pagination
      }
    }
  })
  const resetPage = () => (pagination = { ...pagination, pageIndex: 0 })

  const managersOf = (course: Course) =>
    [
      ...new Map(
        course.modules.flatMap((m) => m.moduleManagement.map((p) => [p.id, p.label]))
      ).values()
    ].join(', ')
  const courseOptions = $derived(
    data.courses.map((e) => ({
      id: e.id,
      label: e.name,
      hint: `${e.abbrev} · ${e.modules.map((m) => m.abbrev).join(', ') || 'ohne Module'}`,
      keywords: e.modules.map((m) => m.title)
    }))
  )

  let errorMessage = $state<string>()
  let showWithout = $state(false)

  // side panel

  const desktop = new MediaQuery('(min-width: 64rem)')
  /** Course or preset of a new one opened in the side panel. */
  let opened = $state.raw<Course | CourseWrite | null>(null)
  const editedId = $derived(opened && 'id' in opened ? opened.id : null)
  /** The opened course as currently listed, or as opened until the list contains it. */
  const shown = $derived(data.courses.find((c) => c.id === editedId) ?? opened)
  /** Remounts the panel for another course, so its fields start fresh. */
  let panelKey = $state(0)
  let editor = $state<ReturnType<typeof CoursePanel>>()
  let pendingAction = $state<(() => void) | undefined>()

  /** Module shown in the side panel instead of a course. */
  let previewId = $state<string | null>(null)

  const dirty = () => !!shown && !!editor?.isDirty()

  function openPanel(next: Course | CourseWrite | null) {
    afterDiscard(() => {
      opened = next
      previewId = null
      panelKey++
    })
  }

  function openPreview(id: string) {
    afterDiscard(() => {
      opened = null
      previewId = id
    })
  }

  beforeNavigate((navigation) => {
    if (!dirty()) return
    navigation.cancel()
    const url = navigation.type !== 'leave' && navigation.to?.url
    if (url) pendingAction = () => goto(url)
  })

  function afterDiscard(action: () => void) {
    if (dirty()) pendingAction = action
    else action()
  }

  /** Closes the panel, dropping its changes, and runs the pending action. */
  function discardAndContinue() {
    opened = null
    pendingAction?.()
    pendingAction = undefined
  }

  const preset = (m?: CourseModule): CourseWrite => ({
    name: m?.title ?? '',
    abbrev: m?.abbrev ?? '',
    phase: 'full',
    modules: m ? [m.id] : []
  })

  // modules without course

  let adding = $state<string>()

  /** Adds the module to an existing course, which removes it from the modules without course. */
  async function addTo(module: CourseModule, courseId: string) {
    if (adding) return
    adding = module.id
    try {
      await addCourseModule({ courseId, moduleId: module.id })
    } catch (e) {
      errorMessage = getErrorMessage(e)
    } finally {
      adding = undefined
    }
  }

  // selection and merge

  const selected = new SvelteSet<string>()
  const selectedCourses = $derived(data.courses.filter((e) => selected.has(e.id)))
  const setSelected = (id: string, value: boolean) =>
    value ? selected.add(id) : selected.delete(id)

  let mergeOpen = $state(false)
  /** Selection when the merge dialog opened, kept while it closes. */
  let mergeSelection = $state.raw<Course[]>([])
  let merged = $state(false)

  function openMerge() {
    if (selectedCourses.length < 2) return
    afterDiscard(() => {
      mergeSelection = selectedCourses
      mergeOpen = true
    })
  }

  function onMerged(target: Course) {
    selected.clear()
    // the panel shows the merged course if it showed one of the merged ones
    if (editedId && mergeSelection.some((c) => c.id === editedId)) openPanel(target)
    merged = true
    setTimeout(() => (merged = false), 2000)
  }

  // deletion

  let deleting = $state<Course | null>(null)
  let deleteError = $state<string>()
  let referenced = $state(false)
  let deletingBusy = $state(false)

  function confirmDelete(course: Course) {
    deleteError = undefined
    referenced = false
    deleting = course
  }

  async function remove() {
    const course = deleting
    if (!course || deletingBusy) return
    deletingBusy = true
    try {
      await deleteCourse(course.id)
      selected.delete(course.id)
      if (editedId === course.id) opened = null
      deleting = null
    } catch (e) {
      deleteError = getErrorMessage(e)
      referenced = isHttpError(e) && e.status === 409
    } finally {
      deletingBusy = false
    }
  }

  /** Selects the referenced course for merging instead of deleting it. */
  function selectForMerge() {
    if (deleting) selected.add(deleting.id)
    deleting = null
  }
</script>

{#snippet moduleLine(m: CourseModule)}
  <span class="text-muted-foreground font-mono text-xs">{m.abbrev}</span>
  <button
    type="button"
    class="text-left wrap-anywhere hover:underline"
    aria-expanded={previewId === m.id}
    onclick={() => openPreview(m.id)}
  >
    {m.title}
  </button>
  <span class="text-muted-foreground text-xs whitespace-nowrap">· {m.ects} ECTS</span>
  {#if m.status !== 'active'}
    <Badge variant="outline" class={cn('font-normal', stateBadge.warning)}>Inaktiv</Badge>
  {/if}
{/snippet}

{#snippet panel(closable: boolean)}
  {#if shown}
    {#key panelKey}
      <CoursePanel
        bind:this={editor}
        value={shown}
        {modules}
        {closable}
        onClose={() => openPanel(null)}
        onCreated={(course) => (opened = course)}
        onDelete={confirmDelete}
      />
    {/key}
  {/if}
{/snippet}

<div class="flex min-h-0 flex-1 gap-6">
  <div class="mx-auto w-full max-w-6xl min-w-0 flex-1 space-y-8">
    {@render header()}

    <ErrorMessage bind:message={errorMessage} />

    <section class="bg-muted/25 rounded-xl border" aria-label="Stand der Veranstaltungen">
      <div class="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div class="flex items-start gap-3" role="status" aria-live="polite">
          <div
            class="bg-background flex size-10 shrink-0 items-center justify-center rounded-lg border"
          >
            {#if data.modulesWithoutCourse.length}
              <TriangleAlert class="size-5 text-amber-700 dark:text-amber-400" aria-hidden="true" />
            {:else}
              <CircleCheck
                class="size-5 text-emerald-700 dark:text-emerald-400"
                aria-hidden="true"
              />
            {/if}
          </div>
          <div class="space-y-1">
            <h2 class="text-lg font-semibold tracking-tight">
              {plural(data.courses.length, 'Veranstaltung', 'Veranstaltungen')}
            </h2>
            {#if data.modulesWithoutCourse.length}
              <button
                type="button"
                class="flex items-center gap-1 text-sm text-amber-800 underline-offset-4 hover:underline dark:text-amber-300"
                aria-expanded={showWithout}
                aria-controls="modules-without-course"
                onclick={() => (showWithout = !showWithout)}
              >
                <ChevronRight
                  class={cn(
                    'size-4 transition-transform motion-reduce:transition-none',
                    showWithout && 'rotate-90'
                  )}
                  aria-hidden="true"
                />
                {plural(data.modulesWithoutCourse.length, 'Modul', 'Module')} ohne Veranstaltung
              </button>
            {:else}
              <p class="text-muted-foreground text-sm">
                Alle Module mit eigenen Veranstaltungen sind zugeordnet
              </p>
            {/if}
          </div>
        </div>
        <div class="flex shrink-0 flex-wrap gap-2">
          <RefreshButton
            refresh={() => getCourses().refresh()}
            onError={(message) => (errorMessage = message)}
          />
          <Button onclick={() => openPanel(preset())}>
            <Plus aria-hidden="true" />
            Veranstaltung anlegen
          </Button>
        </div>
      </div>

      {#if showWithout && data.modulesWithoutCourse.length}
        <ul
          id="modules-without-course"
          class="divide-y border-t"
          aria-label="Module ohne Veranstaltung"
        >
          {#each data.modulesWithoutCourse as m (m.id)}
            <li class="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 sm:px-6">
              <div class="min-w-0 flex-1 text-sm">
                <p class="flex flex-wrap items-baseline gap-x-1.5">{@render moduleLine(m)}</p>
                <p class="text-muted-foreground text-xs">{managers(m)}</p>
              </div>
              <div class="flex items-center gap-2">
                <Button variant="ghost" size="sm" onclick={() => openPanel(preset(m))}>
                  <Plus aria-hidden="true" />
                  <span class="hidden lg:inline">Veranstaltung anlegen</span>
                  <span class="sr-only lg:hidden">Veranstaltung für {m.title} anlegen</span>
                </Button>
                <OptionPicker
                  class="w-52"
                  options={courseOptions}
                  onSelect={(courseId) => addTo(m, courseId)}
                  disabled={!courseOptions.length}
                  label={adding === m.id ? 'Wird hinzugefügt …' : 'Zu Veranstaltung hinzufügen'}
                />
              </div>
            </li>
          {/each}
        </ul>
      {/if}
    </section>

    <Card.Root class="@container gap-0 overflow-hidden shadow-none">
      <Card.Header class="pb-5">
        <div class="relative w-full sm:max-w-md">
          <Search
            class="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <Input
            type="search"
            placeholder="Veranstaltung, Modul oder Modulverantwortliche suchen …"
            class="h-9 pl-9"
            bind:value={search}
            oninput={resetPage}
            aria-label="Veranstaltungen durchsuchen"
          />
        </div>
      </Card.Header>
      {#if visible.length}
        <Table.Root class="table-fixed" aria-label="Veranstaltungen">
          <Table.Header>
            <Table.Row class="bg-muted/40 hover:bg-muted/40">
              <Table.Head scope="col" class="w-12 pl-4 lg:pl-6">
                <span class="sr-only">Auswahl</span>
              </Table.Head>
              <Table.Head scope="col" class="@4xl:w-1/4">Veranstaltung</Table.Head>
              <Table.Head scope="col" class="hidden @4xl:table-cell">Module</Table.Head>
              <Table.Head scope="col" class="hidden w-48 @4xl:table-cell">
                Modulverantwortliche
              </Table.Head>
              <Table.Head scope="col" class="hidden w-40 @4xl:table-cell">Phase</Table.Head>
              <Table.Head scope="col" class="w-24 pr-4 lg:pr-6">
                <span class="sr-only">Aktionen</span>
              </Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {#each table.getRowModel().rows as { original: course } (course.id)}
              <Table.Row
                data-state={selected.has(course.id) ? 'selected' : undefined}
                class={editedId === course.id ? 'bg-muted' : ''}
              >
                <Table.Cell class="py-4 pl-4 align-top lg:pl-6">
                  <Checkbox
                    class="mt-0.5"
                    checked={selected.has(course.id)}
                    onCheckedChange={(checked) => setSelected(course.id, checked)}
                    aria-label="{course.name} auswählen"
                  />
                </Table.Cell>
                <Table.Cell class="py-4 align-top whitespace-normal">
                  <p class="font-medium wrap-anywhere">{course.name}</p>
                  <p class="text-muted-foreground text-xs">
                    {course.abbrev}<span class="@4xl:hidden">
                      {` · ${coursePhaseLabels[course.phase]}`}
                    </span>
                  </p>
                  {#if !course.modules.length}
                    <Badge variant="outline" class={cn('mt-1 font-normal', stateBadge.warning)}>
                      Ohne Module
                    </Badge>
                  {/if}
                  <div class="text-muted-foreground mt-1 space-y-0.5 text-xs @4xl:hidden">
                    {#each course.modules as m (m.id)}
                      <p>
                        {m.abbrev} · {m.title}{m.status !== 'active' ? ' (inaktiv)' : ''}
                      </p>
                    {/each}
                    {#if course.modules.length}<p>{managersOf(course)}</p>{/if}
                  </div>
                </Table.Cell>
                <Table.Cell class="hidden py-4 align-top whitespace-normal @4xl:table-cell">
                  <ul class="space-y-1 text-sm">
                    {#each course.modules as m (m.id)}
                      <li class="flex flex-wrap items-baseline gap-x-1.5">
                        {@render moduleLine(m)}
                      </li>
                    {/each}
                  </ul>
                </Table.Cell>
                <Table.Cell class="hidden py-4 align-top text-sm whitespace-normal @4xl:table-cell">
                  {managersOf(course)}
                </Table.Cell>
                <Table.Cell class="hidden py-4 align-top text-sm whitespace-normal @4xl:table-cell">
                  {coursePhaseLabels[course.phase]}
                </Table.Cell>
                <Table.Cell class="py-2.5 pr-4 text-right align-top whitespace-nowrap lg:pr-6">
                  <Button
                    variant="ghost"
                    size="icon"
                    class="size-8"
                    title="Bearbeiten"
                    onclick={() => openPanel(course)}
                    aria-label="{course.name} bearbeiten"
                    aria-expanded={editedId === course.id}
                  >
                    <SquarePen aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    class="size-8 text-red-700 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300"
                    title="Löschen"
                    onclick={() => confirmDelete(course)}
                    aria-label="{course.name} löschen"
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </Table.Cell>
              </Table.Row>
            {/each}
          </Table.Body>
        </Table.Root>
        <div class="border-t px-4 py-3 lg:px-6">
          <TablePagination {table} pages={['25', '50', '100', 'Alle']} />
        </div>
      {:else}
        <Empty.Root class="border-t py-8 md:py-10">
          <Empty.Header>
            <CircleCheck class="text-muted-foreground mx-auto size-5" aria-hidden="true" />
            <Empty.Title class="text-sm">
              {data.courses.length ? 'Keine Treffer' : 'Keine Veranstaltungen'}
            </Empty.Title>
            <Empty.Description>
              {data.courses.length
                ? 'Keine Veranstaltung passt zu Suche und Filter.'
                : 'Es wurde noch keine Veranstaltung angelegt.'}
            </Empty.Description>
          </Empty.Header>
        </Empty.Root>
      {/if}
    </Card.Root>

    {#if data.courses.length}
      <div
        class="bg-background/95 supports-backdrop-filter:bg-background/80 sticky bottom-4 z-10 flex flex-wrap items-center gap-3 rounded-xl border p-3 pl-5 shadow-lg backdrop-blur"
      >
        <p class="text-sm" aria-live="polite">
          <span class="font-semibold tabular-nums">{selectedCourses.length}</span>
          <span class="text-muted-foreground">
            {selectedCourses.length === 1 ? 'Veranstaltung' : 'Veranstaltungen'} ausgewählt
          </span>
        </p>
        {#if selected.size}
          <Button variant="ghost" size="sm" onclick={() => selected.clear()}>
            Auswahl aufheben
          </Button>
        {/if}
        <Button
          class="ml-auto"
          disabled={selectedCourses.length < 2 && !merged}
          onclick={openMerge}
        >
          {#if merged}
            <Check aria-hidden="true" />
          {:else}
            <Merge aria-hidden="true" />
          {/if}
          <span class="grid justify-items-start" aria-live="polite">
            <span class={cn('col-start-1 row-start-1', merged && 'invisible')}>Zusammenführen</span>
            <span class={cn('col-start-1 row-start-1', !merged && 'invisible')}>
              Zusammengeführt
            </span>
          </span>
        </Button>
      </div>
    {/if}
  </div>

  {#if desktop.current && previewId}
    <aside
      aria-label="Modulvorschau"
      class="sticky top-6 h-[calc(100vh-7rem)] w-[min(42vw,48rem)] shrink-0 overflow-hidden border-l"
    >
      <ModulePreviewPlaceholder id={previewId} onClose={() => (previewId = null)} />
    </aside>
  {:else if desktop.current && shown}
    <aside
      aria-label="Veranstaltung"
      class="bg-background sticky top-6 flex h-[calc(100vh-7rem)] w-[26rem] shrink-0 flex-col overflow-hidden rounded-xl border"
    >
      {@render panel(true)}
    </aside>
  {/if}
</div>

{#if !desktop.current}
  <!-- closing goes through the view, which keeps the sheet open while changes await discarding -->
  <Sheet.Root
    bind:open={
      () => !!shown || previewId !== null,
      (open) => !open && (previewId ? (previewId = null) : openPanel(null))
    }
  >
    <Sheet.Content side="right" class="flex w-full flex-col gap-0 p-0 sm:max-w-none">
      {#if previewId}
        <Sheet.Title class="sr-only">Modulvorschau</Sheet.Title>
        <Sheet.Description class="sr-only">Aktueller Stand des Moduls</Sheet.Description>
        <ModulePreviewPlaceholder id={previewId} />
      {:else}
        <Sheet.Title class="sr-only">Veranstaltung</Sheet.Title>
        <Sheet.Description class="sr-only">
          Name, Kürzel, Phase und Module der Veranstaltung
        </Sheet.Description>
        {@render panel(false)}
      {/if}
    </Sheet.Content>
  </Sheet.Root>
{/if}

{#key mergeSelection}
  <MergeCoursesDialog bind:open={mergeOpen} courses={mergeSelection} {onMerged} />
{/key}

<Dialog.Root
  open={pendingAction !== undefined}
  onOpenChange={(open) => !open && (pendingAction = undefined)}
>
  <Dialog.Content class="sm:max-w-md">
    <Dialog.Header>
      <Dialog.Title>Änderungen verwerfen</Dialog.Title>
      <Dialog.Description>
        Die geöffnete Veranstaltung hat nicht gespeicherte Änderungen an Name, Kürzel, Phase oder
        Modulen.
      </Dialog.Description>
    </Dialog.Header>
    <Dialog.Footer class="gap-2">
      <Button variant="outline" onclick={() => (pendingAction = undefined)}>
        Weiter bearbeiten
      </Button>
      <Button variant="destructive" onclick={discardAndContinue}>Verwerfen</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>

<Dialog.Root open={deleting !== null} onOpenChange={(open) => !open && (deleting = null)}>
  <Dialog.Content class="sm:max-w-md">
    <Dialog.Header>
      <Dialog.Title>Veranstaltung löschen</Dialog.Title>
      <Dialog.Description>
        Die Veranstaltung {deleting?.name} wird gelöscht; ihre Module bleiben unverändert. Veranstaltungen
        mit Terminen oder Buchungen können nicht gelöscht werden.
      </Dialog.Description>
    </Dialog.Header>
    {#if deleteError}
      <div class="space-y-1 text-sm" role="alert">
        <p class="text-destructive">{deleteError}</p>
        {#if referenced}
          <p class="text-muted-foreground">
            Führen Sie die Veranstaltung stattdessen mit einer anderen zusammen, damit alle Verweise
            erhalten bleiben.
          </p>
        {/if}
      </div>
    {/if}
    <Dialog.Footer class="gap-2">
      <Button variant="outline" onclick={() => (deleting = null)}>Abbrechen</Button>
      {#if referenced}
        <Button onclick={selectForMerge}>
          <Merge aria-hidden="true" />
          Zum Zusammenführen auswählen
        </Button>
      {:else}
        <Button variant="destructive" onclick={remove}>
          {#if deletingBusy}
            <LoaderCircle class="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          {:else}
            <Trash2 aria-hidden="true" />
          {/if}
          Löschen
        </Button>
      {/if}
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
