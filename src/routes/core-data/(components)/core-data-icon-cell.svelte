<script lang="ts">
  import { cn } from '$lib/utils.js'
  import type { LucideIcon } from '@lucide/svelte'

  let {
    icon: Icon,
    label,
    class: className
  }: {
    icon: LucideIcon
    label: string
    class?: string
  } = $props()
</script>

<span
  title={label}
  aria-label={label}
  role="img"
  class="inline-flex size-4 shrink-0 items-center justify-center"
>
  <Icon class={cn('size-4', className)} aria-hidden="true" />
</span>
