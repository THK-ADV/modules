<script lang="ts">
  import { Button, type ButtonProps } from '#lib/components/ui/button/index.ts'
  import type { LucideIcon } from '@lucide/svelte'

  let { Icon, label, ...rest }: ButtonProps & { Icon: LucideIcon; label: string } = $props()
</script>

<Button
  {...rest}
  variant="outline"
  size="sm"
  class="border-gray-300 font-medium text-gray-700 shadow-sm hover:bg-gray-50 hover:text-gray-800"
>
  <Icon />
  {label}
</Button>
