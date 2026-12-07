<script lang="ts">
  import { Button } from '#lib/components/ui/button/index.js'
  import Spinner from '#lib/components/ui/spinner/spinner.svelte'
  import { getErrorMessage } from '#lib/errors.ts'
  import { CalendarClock } from '@lucide/svelte'
  import type { PageProps } from './$types'
  import ExamPlanList from './(components)/exam-plan-list.svelte'
  import { getExamPhases, getExamPlans } from './exam-planning.remote'

  let { data }: PageProps = $props()

  const canEdit = $derived(data.userInfo?.hasExamPlanningPrivileges ?? false)
</script>

{#snippet header()}
  <div class="space-y-2">
    <div class="flex items-center gap-3">
      <CalendarClock class="text-muted-foreground size-6" aria-hidden="true" />
      <h1 class="text-3xl font-bold tracking-tight">Prüfungsplanung</h1>
    </div>
    <p class="text-muted-foreground text-sm">
      Prüfungstermine je Semester und Prüfungsphase aus den veröffentlichten Prüfungslisten planen,
      im Semesterkalender veröffentlichen und nach der Prüfungsphase abschließen.
    </p>
  </div>
{/snippet}

<svelte:boundary>
  <ExamPlanList {header} {canEdit} />
  {#snippet pending()}
    <div class="mx-auto w-full max-w-5xl space-y-8">
      {@render header()}
      <div
        class="bg-muted/30 flex items-center justify-center gap-3 rounded-xl border px-6 py-20"
        role="status"
      >
        <Spinner class="motion-reduce:animate-none" aria-hidden="true" />
        <p class="text-muted-foreground text-sm">Prüfungspläne werden geladen …</p>
      </div>
    </div>
  {/snippet}
  {#snippet failed(error, reset)}
    <div class="mx-auto w-full max-w-5xl space-y-8">
      {@render header()}
      <div class="space-y-4 rounded-xl border p-6" role="alert">
        <div class="space-y-1">
          <h2 class="font-semibold">Prüfungspläne nicht verfügbar</h2>
          <p class="text-muted-foreground text-sm">{getErrorMessage(error)}</p>
        </div>
        <Button
          variant="outline"
          onclick={() => {
            void Promise.allSettled([getExamPlans().refresh(), getExamPhases().refresh()])
            reset()
          }}
        >
          Erneut versuchen
        </Button>
      </div>
    </div>
  {/snippet}
</svelte:boundary>
