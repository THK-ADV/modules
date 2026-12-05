<script lang="ts">
  import {
    Calendar,
    type CalendarEvent,
    type CalendarEventProps,
    type DateRangeInfo
  } from '#lib/calendar/index.ts'
  import type { ScheduleProps } from '#lib/components/schedule/types.ts'
  import { Button } from '#lib/components/ui/button/index.js'
  import { getErrorMessage } from '#lib/errors.ts'
  import type { PublishedExamEntry } from '#lib/schemas/exam-planning.ts'
  import { uiStore } from '#lib/stores/ui.svelte.js'
  import type { PO, ScheduleEntry } from '#lib/schemas/schedule.ts'
  import { isTeachingKind, type CampusBooking } from '#lib/schemas/booking.ts'
  import { RefreshCw, TriangleAlert } from '@lucide/svelte'
  import { untrack } from 'svelte'

  const {
    holidays,
    holidaysMonth,
    semesterEntries,
    sources,
    onEventClick,
    onDateSelect,
    onEventDrop,
    onEventCopy,
    onEventResize,
    scheduleFilter,
    editableSource
  }: ScheduleProps = $props()

  const holidayEventsForView = $derived(
    uiStore.selectedCalendarView === 'dayGridMonth' ? holidaysMonth : holidays
  )

  // The calendar re-renders the visible events on every change, which costs far more than the
  // filter itself. Typing therefore applies the search once it pauses.
  let search = $state(untrack(() => scheduleFilter.searchString.trim().toLowerCase()))
  $effect(() => {
    const next = scheduleFilter.searchString.trim().toLowerCase()
    const timeout = setTimeout(() => (search = next), 150)
    return () => clearTimeout(timeout)
  })

  // Every source applies each active filter to its own fields. A source without a field for an
  // active filter is hidden instead of shown unfiltered. The semester plan is context and only
  // follows teaching unit and semester; holidays always show.
  const filteredEvents = $derived.by(() => {
    const {
      showSemester,
      showSchedule,
      showCampus,
      showFaculty,
      showExams,
      selectedTeachingUnits,
      selectedCourseTypes,
      selectedModules,
      selectedCourses,
      selectedStudyPrograms,
      selectedSemesters,
      selectedLecturers,
      selectedModuleManagers,
      showModuleManagementFilter,
      selectedRooms,
      selectedModuleTypes,
      examsFilterable,
      eventsFilterable,
      courseIndex
    } = scheduleFilter
    const allEvents: CalendarEvent<CalendarEventProps>[] = [...holidayEventsForView]
    // A set per filter, `null` while the filter is off. Checks allocate nothing per entry.
    const set = <T,>(ids: T[]) => (ids.length > 0 ? new Set(ids) : null)
    const teachingUnits = set(selectedTeachingUnits)
    const courseTypes = set(selectedCourseTypes)
    const modules = set(selectedModules)
    const courses = set(selectedCourses)
    const studyPrograms = set(selectedStudyPrograms)
    const semesters = set(selectedSemesters.map((s) => parseInt(s, 10)))
    const moduleTypes = set(selectedModuleTypes)
    const moduleManagers = showModuleManagementFilter ? set(selectedModuleManagers) : null
    const lecturers = set(selectedLecturers)
    const rooms = set(selectedRooms)

    const has = <T,>(ids: Set<T> | null, value: T | null | undefined) =>
      !ids || (value != null && ids.has(value))
    const hasAny = <T, I>(
      ids: Set<T> | null,
      items: readonly I[],
      key: (item: I) => T | undefined
    ) => !ids || items.some((item) => has(ids, key(item)))
    const self = <T,>(value: T) => value
    const id = (item: { id: string } | null) => item?.id
    const hit = (text: string | null) => text !== null && text.toLowerCase().includes(search)
    // Course, module, module management and teaching unit are course facts: they fold into one set
    // of course ids per run, so an entry only checks its course.
    const courseIds =
      courses || modules || moduleManagers || teachingUnits
        ? new Set(
            Array.from(courseIndex.values())
              .filter(
                (c) =>
                  has(courses, c.id) &&
                  hasAny(modules, c.modules, self) &&
                  hasAny(moduleManagers, c.moduleManagement, self) &&
                  hasAny(teachingUnits, c.teachingUnits, self)
              )
              .map((c) => c.id)
          )
        : null
    // Study program, semester and module type must match on the same PO entry.
    const matchesPo = (pos: Pick<PO, 'po' | 'recommendedSemester' | 'mandatory'>[]) =>
      (!studyPrograms && !semesters && !moduleTypes) ||
      pos.some(
        (po) =>
          has(studyPrograms, po.po) &&
          hasAny(semesters, po.recommendedSemester, self) &&
          has(moduleTypes, po.mandatory ? 'pm' : 'wm')
      )

    if (showSemester) {
      for (const entry of semesterEntries) {
        const { teachingUnit, semesterIndex } = entry.extendedProps
        // Entries without teaching unit or semester apply to all and stay.
        if (teachingUnit !== null && !has(teachingUnits, teachingUnit)) continue
        if (semesterIndex !== null && !hasAny(semesters, semesterIndex, self)) continue
        allEvents.push(entry)
      }
    }

    // Schedule entries and teaching bookings; `title` is the booking title for bookings. The search
    // also matches the course name and abbreviation and the titles and abbreviations of its modules.
    const matchesScheduleEntry = (title: string, raw: ScheduleEntry) =>
      (!search || hit(title) || courseIndex.get(raw.course)?.text.includes(search)) &&
      has(courseIds, raw.course) &&
      has(courseTypes, raw.courseType) &&
      hasAny(lecturers, raw.lecturer, id) &&
      hasAny(rooms, raw.rooms, id) &&
      matchesPo(raw.po)

    // Lecturers match the first examiners of the exam's modules.
    const matchesExam = (raw: PublishedExamEntry) =>
      (!search || hit(raw.examName) || raw.modules.some((m) => hit(m.title) || hit(m.abbrev))) &&
      hasAny(teachingUnits, raw.teachingUnits, self) &&
      hasAny(modules, raw.modules, id) &&
      hasAny(lecturers, raw.modules, (m) => m.firstExaminer?.id) &&
      hasAny(rooms, raw.rooms, id) &&
      matchesPo(raw.po)

    // Campus and faculty events only have title, note, contact persons and rooms.
    const matchesEvent = (raw: CampusBooking) =>
      (!search || hit(raw.title) || hit(raw.note)) &&
      hasAny(lecturers, raw.lecturer, id) &&
      hasAny(rooms, raw.rooms, id)

    if (showSchedule) {
      for (const entry of sources.scheduleEntries?.current ?? []) {
        if (matchesScheduleEntry(entry.title, entry.extendedProps.raw)) allEvents.push(entry)
      }
    }

    if (showExams && examsFilterable) {
      for (const entry of sources.examEntries?.current ?? []) {
        if (matchesExam(entry.extendedProps.raw)) allEvents.push(entry)
      }
    }

    const visible = {
      teaching: showSchedule,
      campus: showCampus && eventsFilterable,
      faculty: showFaculty && eventsFilterable
    }
    for (const query of sources.bookings) {
      for (const entry of query.current ?? []) {
        const props = entry.extendedProps
        if (!visible[props.kind]) continue
        const matches = isTeachingKind(props)
          ? matchesScheduleEntry(props.raw.title, props.raw)
          : matchesEvent(props.raw)
        if (matches) allEvents.push(entry)
      }
    }

    return allEvents
  })

  function onDateRangeSet({ start, end }: DateRangeInfo) {
    const range = sources.range
    if (range?.start !== start.getTime() || range.end !== end.getTime()) {
      sources.range = { start: start.getTime(), end: end.getTime() }
    }
  }
</script>

{#if sources.failed.length}
  <div
    class="border-destructive/30 bg-destructive/10 mb-2 flex flex-wrap items-center gap-2 rounded-md border p-2 pl-3 text-sm"
    role="alert"
  >
    <TriangleAlert class="text-destructive size-4 shrink-0" aria-hidden="true" />
    <p class="text-destructive flex-1">
      Einträge fehlen im Kalender: {getErrorMessage(sources.failed[0]?.error)}
    </p>
    <Button variant="outline" size="sm" onclick={() => sources.retry()}>
      <RefreshCw aria-hidden="true" />
      Erneut laden
    </Button>
  </div>
{/if}

<!-- Calendar -->
<div class="min-h-[60vh]">
  <Calendar
    events={filteredEvents}
    {onEventClick}
    {onDateRangeSet}
    {onDateSelect}
    {onEventDrop}
    {onEventCopy}
    {onEventResize}
    {editableSource}
  />
</div>
