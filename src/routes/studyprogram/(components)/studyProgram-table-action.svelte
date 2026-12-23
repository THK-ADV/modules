<script lang="ts">
  import { Button, type ButtonProps } from '#lib/components/ui/button/index.ts'
  import type { LucideIcon } from '@lucide/svelte'

  let { Icon, label, ...rest }: ButtonProps & { Icon: LucideIcon; label: string } = $props()
</script>

<Button {...rest} variant="outline" size="sm" class="shadow-sm">
  <Icon />
  {label}
</Button>
