<script lang="ts">
  import type { ModuleFilterOption } from './types'

  let { option }: { option: ModuleFilterOption } = $props()
</script>

<!-- A course names its modules with a label, a module lists its management plainly. -->
{#if option.detail}
  <span class="text-muted-foreground max-w-full truncate text-xs leading-snug">
    {#if option.detailCount}
      <span class="text-foreground/70 font-medium"
        >{option.detailCount === 1 ? 'Modul:' : 'Module:'}</span
      >
    {/if}
    {option.detail}
  </span>
{/if}
