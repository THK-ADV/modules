<script lang="ts">
  import * as Command from '$lib/components/ui/command'

  /** Last item of a paged option list; reachable with the arrow keys like the options. */
  let { hidden, onSelect }: { hidden: number; onSelect: () => void } = $props()
</script>

{#if hidden > 0}
  <Command.Separator />
  <Command.Item value="show-more" class="text-muted-foreground justify-center" {onSelect}>
    Weitere anzeigen ({hidden})
  </Command.Item>
{/if}
