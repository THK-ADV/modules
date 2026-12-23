<script lang="ts">
  import { Badge } from '#lib/components/ui/badge/index.ts'
  import * as Tooltip from '#lib/components/ui/tooltip/index.js'
  import { CircleCheck, CircleDashed } from '@lucide/svelte'

  let {
    badgeContent,
    tooltipBadge,
    tooltipPending
  }: {
    badgeContent: string | undefined
    tooltipBadge?: () => string
    tooltipPending?: () => string
  } = $props()
</script>

{#if badgeContent}
  <Badge variant="outline" class="text-muted-foreground gap-1.5">
    <CircleCheck class="size-4 fill-green-600 stroke-white dark:fill-green-400 dark:stroke-white" />
    {#if tooltipBadge}
      <Tooltip.Provider>
        <Tooltip.Root>
          <Tooltip.Trigger>
            {badgeContent}
          </Tooltip.Trigger>
          <Tooltip.Content>
            <div class="max-w-sm">{tooltipBadge()}</div>
          </Tooltip.Content>
        </Tooltip.Root>
      </Tooltip.Provider>
    {:else}
      {badgeContent}
    {/if}
  </Badge>
{:else}
  <Badge variant="outline" class="text-muted-foreground gap-1.5">
    <CircleDashed class="stroke-muted-foreground size-3.5" />
    {#if tooltipPending}
      <Tooltip.Provider>
        <Tooltip.Root>
          <Tooltip.Trigger>Ausstehend</Tooltip.Trigger>
          <Tooltip.Content>
            <div class="max-w-sm">{tooltipPending()}</div>
          </Tooltip.Content>
        </Tooltip.Root>
      </Tooltip.Provider>
    {:else}
      Ausstehend
    {/if}
  </Badge>
{/if}
