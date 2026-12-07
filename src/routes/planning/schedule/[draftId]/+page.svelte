<script lang="ts">
  import { createDraftScheduleEntryEditorApi } from '#lib/components/schedule/schedule-entry-editor-api.ts'
  import SchedulePlanningEditor from '#lib/components/schedule/schedule-planning-editor.svelte'
  import type { PageProps } from './$types'

  let { data }: PageProps = $props()

  const canEdit = $derived(data.userInfo?.hasSchedulePlanningPrivileges ?? false)
  const scheduleEntryApi = $derived(createDraftScheduleEntryEditorApi(data.planDraft.id))
</script>

<div class="flex h-full flex-1 flex-col space-y-8">
  <div class="space-y-2">
    <h2 class="text-3xl font-bold tracking-tight">
      <span class="sm:hidden">
        Veranstaltungsplanung für {data.semester.abbrev.toUpperCase()}
        {String(data.semester.year).slice(-2)}
      </span>
      <span class="hidden sm:inline">
        Veranstaltungsplanung für {data.semester.deLabel}
        {data.semester.year}
      </span>
    </h2>
    <p class="text-muted-foreground text-sm">
      {#if canEdit}
        Veranstaltungsplan entwerfen und Einzelbuchungen direkt im Kalender verwalten.
      {:else}
        Veranstaltungsplanentwurf und Einzelbuchungen im Kalender ansehen.
      {/if}
    </p>
  </div>

  <SchedulePlanningEditor api={scheduleEntryApi} {canEdit} calendarData={data} />
</div>
