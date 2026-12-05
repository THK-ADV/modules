<script lang="ts">
  import { Button } from '#lib/components/ui/button/index.ts'

  let { hidden, onSelect }: { hidden: number; onSelect: () => void } = $props()
</script>

{#if hidden > 0}
  <div class="border-t p-2">
    <Button
      variant="ghost"
      size="sm"
      class="w-full"
      onkeydown={(event) => event.stopPropagation()}
      onclick={onSelect}
    >
      Weitere anzeigen ({hidden})
    </Button>
  </div>
{/if}
