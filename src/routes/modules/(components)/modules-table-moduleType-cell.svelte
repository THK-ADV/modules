<script lang="ts">
  import type { ModuleType } from '#lib/schemas/module-view.ts'
  import { CircleFadingPlus, CircleQuestionMark, CirclePlus } from '@lucide/svelte'

  let { moduleType }: { moduleType: ModuleType | undefined } = $props()

  const { label, Icon } = $derived.by(() => {
    switch (moduleType?.id) {
      case 'pm':
        return { label: moduleType.label, Icon: CirclePlus }
      case 'wm':
        return { label: moduleType.label, Icon: CircleQuestionMark }
      case 'pwm':
        return { label: moduleType.label, Icon: CircleFadingPlus }
      default:
        return { label: '???', Icon: undefined }
    }
  })
</script>

<div class="flex items-center">
  {#if Icon}
    <!-- The shrink-0 will prevent the icon from shrinking if space is limited -->
    <Icon class="text-muted-foreground mr-2 size-4 shrink-0" />
  {/if}
  {label}
</div>
