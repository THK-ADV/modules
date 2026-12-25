<script lang="ts">
  import {
    isScheduleLike,
    type DateSelectInfo,
    type EventClickInfo,
    type EventCopyInfo,
    type EventDropInfo,
    type EventResizeInfo
  } from '#lib/calendar/index.ts'
  import BookingKindPicker from '#lib/components/schedule/booking-kind-picker.svelte'
  import ErrorMessage from '#lib/components/error-message.svelte'
  import BookingEditDialog, { type Mode } from '#lib/components/schedule/booking-edit-dialog.svelte'
  import {
    createBookings,
    deleteBooking,
    fetchBookingSeriesOccurrences,
    updateBooking,
    updateBookingSeries
  } from '#lib/components/schedule/booking.remote.ts'
  import ScheduleEntryDetailsDialog from '#lib/components/schedule/schedule-entry-details-dialog.svelte'
  import { liveScheduleEntryEditorApi } from '#lib/components/schedule/schedule-entry-editor-api.ts'
  import ScheduleEntryUpdateScopeDialog from '#lib/components/schedule/schedule-entry-update-scope-dialog.svelte'
  import ScheduleFilter from '#lib/components/schedule/schedule-filter.svelte'
  import { ScheduleSources } from '#lib/components/schedule/schedule-sources.svelte.ts'
  import Schedule from '#lib/components/schedule/schedule.svelte'
  import { Button } from '#lib/components/ui/button/index.js'
  import { getErrorMessage } from '#lib/errors.ts'
  import { schedulePlanningFilter } from '#lib/stores/schedule-filter.svelte.ts'
  import {
    toBookingEdit,
    type BookingCreate,
    type BookingEdit,
    type BookingKind
  } from '#lib/schemas/booking.ts'
  import type { ScheduleEntry, ScheduleEntryUpdateScope } from '#lib/schemas/schedule.ts'
  import { Plus } from '@lucide/svelte'
  import type { PageProps } from './$types'

  const { data }: PageProps = $props()

  const sources = new ScheduleSources(() => ({
    filter: schedulePlanningFilter,
    loadScheduleEntries: liveScheduleEntryEditorApi.load,
    bookingKinds: data.bookingKinds,
    bypassCache: true
  }))
  let errorMessage = $state<string | undefined>(undefined)
  let dialogMode = $state<Mode | null>(null)
  let selectedScheduleEntry = $state<ScheduleEntry | null>(null)
  // Kind picker before creating (`null` = closed); keeps the selected slot until a kind is chosen.
  let pendingCreate = $state<{ slot?: { start: Date; end: Date } } | null>(null)
  // Update by mouse (drop / resize)
  let mouseUpdateScopeDialogOpen = $state(false)
  let mouseUpdateScopeDialog: {
    requestUpdateScope: (entry: BookingEdit) => Promise<void>
  } | null = $state(null)
  /** Takes back the preview of a drop. Set from the drop until it is saved or cancelled. */
  let mouseUpdateRevert: (() => void) | null = null

  const holidays = $derived(data.holidays.map((h) => new Date(h.start as string)))

  // Calendar callbacks

  function onEventClick(info: EventClickInfo) {
    const props = info.event.extendedProps
    if (props.source === 'booking') {
      dialogMode = {
        id: 'edit',
        entry: toBookingEdit(props.raw),
        metadata: props.raw,
        getSeries: fetchBookingSeriesOccurrences,
        onUpdate: updateEntry,
        onDuplicate: duplicateEntry,
        onDelete: deleteEntry
      }
    } else if (isScheduleLike(props)) {
      selectedScheduleEntry = props.raw
    }
  }

  function onDateSelect(info: DateSelectInfo) {
    pendingCreate = { slot: { start: info.start, end: info.end } }
  }

  function openCreateDialog(kind: BookingKind) {
    const prefilled = pendingCreate?.slot
    pendingCreate = null
    dialogMode = { id: 'create', kind, onCreate: createEntries, prefilled }
  }

  // Note(BK7D2E): Calendar drop/resize/copy handling and the optimistic list updates below mirror
  // Note(BK7D2E) in schedule-planning-editor.svelte. Keep both in sync.

  /** Drop and resize only apply to bookings; the calendar reverts every other source. */
  async function onUpdateByMouse(info: EventDropInfo | EventResizeInfo) {
    // One update at a time, also while the series is being looked up.
    if (
      mouseUpdateRevert ||
      info.extendedProps.source !== 'booking' ||
      info.newStart === null ||
      info.newEnd === null ||
      mouseUpdateScopeDialog === null
    ) {
      info.revert()
      return
    }

    mouseUpdateRevert = info.revert
    try {
      await mouseUpdateScopeDialog.requestUpdateScope(
        toBookingEdit(info.extendedProps.raw, info.newStart, info.newEnd)
      )
    } catch (err) {
      finishCalendarUpdate()
      errorMessage = getErrorMessage(err)
    }
  }

  async function updateEntryFromCalendar(entry: BookingEdit, scope: ScheduleEntryUpdateScope) {
    await updateEntry(entry, scope)
    finishCalendarUpdate()
  }

  /** After saving, a failure or cancelling: the calendar shows the bookings as they are again. */
  function finishCalendarUpdate() {
    mouseUpdateRevert?.()
    mouseUpdateRevert = null
  }

  /** Option/Alt + drag copies the booking to the new slot as a single booking. */
  async function onCreateFromCopy(info: EventCopyInfo) {
    if (info.extendedProps.source !== 'booking' || info.newStart === null || info.newEnd === null) {
      return
    }
    // The surplus `id` is stripped by the create schema.
    const entry: BookingCreate = toBookingEdit(info.extendedProps.raw, info.newStart, info.newEnd)
    await createEntries([entry])
  }

  // Remote calls; the saved bookings from the response patch the calendar without a refetch

  async function createEntries(entries: BookingCreate[]) {
    try {
      sources.patchBookings(await createBookings(entries))
    } catch (err) {
      errorMessage = getErrorMessage(err)
    } finally {
      dialogMode = null
    }
  }

  async function updateEntry(entry: BookingEdit, scope: ScheduleEntryUpdateScope) {
    try {
      sources.patchBookings(
        scope === 'series' ? await updateBookingSeries(entry) : await updateBooking(entry)
      )
    } catch (err) {
      errorMessage = getErrorMessage(err)
    } finally {
      dialogMode = null
    }
  }

  async function deleteEntry(id: string) {
    try {
      await deleteBooking(id)
      sources.patchBookings([], [id])
    } catch (err) {
      errorMessage = getErrorMessage(err)
    } finally {
      dialogMode = null
    }
  }

  function duplicateEntry(entry: BookingCreate) {
    dialogMode = null
    setTimeout(() => {
      dialogMode = { id: 'duplicate', entry, onCreate: createEntries }
    }, 100)
  }
</script>

<div class="flex h-full flex-1 flex-col space-y-8">
  <ErrorMessage bind:message={errorMessage} />

  <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
    <div class="space-y-2">
      <h2 class="text-3xl font-bold tracking-tight">Einzelbuchung</h2>
      <p class="text-muted-foreground text-sm">
        Lehrveranstaltungen, Campus-Events und Fakultäts-Events außerhalb der Veranstaltungsplanung
        anlegen und bearbeiten.
      </p>
    </div>
    <Button class="shrink-0" onclick={() => (pendingCreate = {})}>
      <Plus class="size-4" />
      Neue Buchung
    </Button>
  </div>

  <ScheduleFilter scheduleFilter={schedulePlanningFilter} canShowFaculty={data.canSeeFaculty} />

  <Schedule
    {sources}
    editableSource="booking"
    holidays={data.holidays}
    semesterEntries={data.semesterEntries}
    {onEventClick}
    {onDateSelect}
    onEventDrop={onUpdateByMouse}
    onEventResize={onUpdateByMouse}
    onEventCopy={onCreateFromCopy}
    scheduleFilter={schedulePlanningFilter}
  />

  <BookingKindPicker
    open={pendingCreate !== null}
    onSelect={openCreateDialog}
    onClose={() => (pendingCreate = null)}
  />

  {#if dialogMode}
    <BookingEditDialog mode={dialogMode} onClose={() => (dialogMode = null)} {holidays} />
  {/if}

  {#if selectedScheduleEntry}
    <ScheduleEntryDetailsDialog
      entry={selectedScheduleEntry}
      filter={schedulePlanningFilter}
      onClose={() => (selectedScheduleEntry = null)}
    />
  {/if}

  <ScheduleEntryUpdateScopeDialog
    bind:this={mouseUpdateScopeDialog}
    bind:open={mouseUpdateScopeDialogOpen}
    onUpdate={updateEntryFromCalendar}
    onCancel={finishCalendarUpdate}
    getSeries={fetchBookingSeriesOccurrences}
  />
</div>
