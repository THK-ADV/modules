<script lang="ts">
  // Note(BK6E1C): Structural and semantic twin of Note(BK6E1C) in
  // booking-details-dialog.svelte. Keep dialog chrome, date/time banner,
  // rooms/contacts grid, optional note, and footer in sync. Domain-specific
  // differences (course modules, study programs, teaching-booking title/metadata) are expected.
  import { resolve } from '$app/paths'
  import { buttonVariants } from '#lib/components/ui/button/index.js'
  import * as Dialog from '#lib/components/ui/dialog/index.js'
  import { isTeachingBooking, type TeachingBooking } from '#lib/schemas/booking.ts'
  import type { ScheduleEntry } from '#lib/schemas/schedule.ts'
  import type { ScheduleFilter } from '#lib/stores/schedule-filter.svelte.ts'
  import { fmtCourseType, fmtWeekdayDate, fmtTime } from '#lib/formats.ts'
  import { BookOpen, CalendarDays, Clock, MapPin, StickyNote, Users } from '@lucide/svelte'
  import BookingMetadata from './booking-metadata.svelte'
  import StudyProgramFacts, { fmtDegrees } from './study-program-facts.svelte'

  interface Props {
    onClose: () => void
    entry: ScheduleEntry | TeachingBooking
    /** Resolves the modules of the course and the study programs. */
    filter: ScheduleFilter
    showBookingMetadata?: boolean
  }

  let { onClose, entry, filter, showBookingMetadata = true }: Props = $props()

  // Teaching bookings show their booking title; the course name moves to the description.
  const booking = $derived(isTeachingBooking(entry) ? entry : null)
  // Focused on open, so Tab starts at the module links instead of outside the dialog.
  let content = $state<HTMLElement | null>(null)

  const start = $derived(new Date(entry.start))
  const end = $derived(new Date(entry.end))

  const startLabel = $derived(fmtTime(start))
  const endLabel = $derived(fmtTime(end))
  const dateLabel = $derived(fmtWeekdayDate(start))
  const roomLabel = $derived(
    entry.rooms
      .map((room) => room.abbrev)
      .sort()
      .join(', ')
  )
  const lecturerLabel = $derived(
    entry.lecturer
      .map(({ label }) => label)
      .sort()
      .join(', ')
  )
  const studyPrograms = $derived(filter.studyProgramsWithSpecialization)
  const modules = $derived(filter.courseIndex.get(entry.course)?.moduleOptions ?? [])
</script>

<Dialog.Root
  open={true}
  onOpenChange={(open) => {
    if (!open) {
      onClose()
    }
  }}
>
  <Dialog.Content
    class="max-w-xl gap-0 p-0"
    showClose={false}
    bind:ref={content}
    onOpenAutoFocus={(e) => {
      e.preventDefault()
      content?.focus()
    }}
  >
    <div class="flex flex-col gap-5 p-6">
      <!-- Header -->
      <Dialog.Header>
        <div class="flex flex-col gap-2">
          <Dialog.Title>{booking?.title ?? entry.courseName}</Dialog.Title>
          <Dialog.Description>
            {[
              fmtCourseType(entry.courseType),
              booking ? entry.courseName : entry.courseAbbrev,
              fmtDegrees(entry.po, studyPrograms)
            ]
              .filter(Boolean)
              .join(' · ')}
          </Dialog.Description>
        </div>
      </Dialog.Header>

      <!-- Date & Time -->
      <div class="bg-muted/50 flex items-center gap-4 rounded-lg px-4 py-2.5 text-sm">
        <div class="flex items-center gap-2">
          <CalendarDays class="text-muted-foreground size-4" />
          <span class="font-medium">{dateLabel}</span>
        </div>
        <span class="text-muted-foreground/40">·</span>
        <div class="flex items-center gap-2">
          <Clock class="text-muted-foreground size-4" />
          <span class="font-medium">{startLabel} – {endLabel}</span>
        </div>
      </div>

      <!-- Details Grid -->
      <div class="grid grid-cols-2 gap-4">
        <div class="flex flex-col gap-1">
          <span
            class="text-muted-foreground flex items-center gap-2 text-xs font-medium tracking-wide uppercase"
          >
            <MapPin class="size-4" />
            Räume
          </span>
          <span class="text-sm">{roomLabel}</span>
        </div>
        <div class="flex flex-col gap-1">
          <span
            class="text-muted-foreground flex items-center gap-2 text-xs font-medium tracking-wide uppercase"
          >
            <Users class="size-4" />
            Dozierende
          </span>
          <span class="text-sm">{lecturerLabel}</span>
        </div>
      </div>

      <div class="flex flex-col gap-2">
        <span
          class="text-muted-foreground flex items-center gap-2 text-xs font-medium tracking-wide uppercase"
        >
          <BookOpen class="size-4" />
          {modules.length === 1 ? 'Modul' : 'Module'}
        </span>
        {#if modules.length}
          <ul class="space-y-1 text-sm">
            {#each modules as module (module.id)}
              <li>
                <a
                  href={resolve('/modules/[id=uuid]', { id: module.id })}
                  class="decoration-muted-foreground/50 hover:decoration-foreground focus-visible:ring-ring/50 rounded-sm underline underline-offset-4 outline-none focus-visible:ring-[3px]"
                >
                  {module.label}
                </a>
                <span class="text-muted-foreground">
                  · {module.abbreviation} · {module.ectsLabel}
                </span>
              </li>
            {/each}
          </ul>
        {:else}
          <p class="text-sm">–</p>
        {/if}
      </div>

      {#if booking?.note}
        <div class="flex flex-col gap-1">
          <span
            class="text-muted-foreground flex items-center gap-2 text-xs font-medium tracking-wide uppercase"
          >
            <StickyNote class="size-4" />
            Notiz
          </span>
          <p class="text-sm whitespace-pre-line">{booking.note}</p>
        </div>
      {/if}

      <StudyProgramFacts pos={entry.po} {studyPrograms} showMandatory />

      {#if booking && showBookingMetadata}
        <BookingMetadata createdBy={booking.createdBy} updatedAt={booking.updatedAt} />
      {/if}
    </div>

    <!-- Footer -->
    <div class="border-t px-6 py-3">
      <Dialog.Footer class="gap-2 sm:justify-end">
        <Dialog.Close class={buttonVariants({ variant: 'outline', size: 'sm' })}>
          Schließen
        </Dialog.Close>
      </Dialog.Footer>
    </div>
  </Dialog.Content>
</Dialog.Root>
