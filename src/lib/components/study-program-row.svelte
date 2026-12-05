<script lang="ts">
  import { Badge } from '#lib/components/ui/badge/index.js'
  import type { Snippet } from 'svelte'

  let {
    label,
    versions,
    trailing,
    children
  }: {
    label: string
    versions: number[]
    /** Muted text at the end, e.g. the semesters or whether the module is mandatory. */
    trailing?: string
    /** Badges after the PO versions, e.g. specializations. */
    children?: Snippet
  } = $props()
</script>

<!-- A study program with its PO versions, as in the module details; a row of a `ul`. -->
<li class="flex flex-col gap-1 text-sm sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
  <span class="flex flex-wrap items-center gap-1">
    <span class="font-medium">{label}</span>
    {#each versions as version (version)}
      <Badge variant="outline">PO {version}</Badge>
    {/each}
    {@render children?.()}
  </span>
  {#if trailing}
    <span class="text-muted-foreground whitespace-nowrap">{trailing}</span>
  {/if}
</li>
