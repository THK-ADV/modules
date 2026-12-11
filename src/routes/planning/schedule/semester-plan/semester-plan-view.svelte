<script lang="ts">
  import { goto } from '$app/navigation'
  import { page } from '$app/state'
  import { Button } from '#lib/components/ui/button/index.js'
  import * as ButtonGroup from '#lib/components/ui/button-group/index.js'
  import { fmtSemester } from '#lib/formats.ts'
  import type { Snippet } from 'svelte'
  import SemesterPlanEditor from './semester-plan-editor.svelte'
  import { getSemesters } from './semester-plan.remote'

  let { header }: { header: Snippet } = $props()

  const semesters = $derived(await getSemesters())
  const semester = $derived(
    semesters.find((s) => s.id === page.url.searchParams.get('semester')) ?? semesters[0]
  )

  /** Keeps the selected semester in the URL; the toggle follows once the navigation is done. */
  function select(value: string) {
    const url = new URL(page.url.href)
    url.searchParams.set('semester', value)
    void goto(url, { replace: true, reset: false })
  }
</script>

{#snippet top()}
  {@render header()}
  <ButtonGroup.Root aria-label="Semester">
    {#each semesters as s (s.id)}
      <Button
        variant="outline"
        size="sm"
        aria-pressed={s.id === semester.id}
        class="aria-pressed:bg-accent aria-pressed:text-accent-foreground px-3"
        onclick={() => select(s.id)}
      >
        {fmtSemester(s)}
      </Button>
    {/each}
  </ButtonGroup.Root>
{/snippet}

<!-- remounts per semester, so mode, draft and panel start fresh -->
{#key semester.id}
  <SemesterPlanEditor {semester} header={top} />
{/key}
