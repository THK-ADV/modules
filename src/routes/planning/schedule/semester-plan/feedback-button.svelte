<script lang="ts">
  import { Button } from '#lib/components/ui/button/index.js'
  import { cn } from '#lib/utils.ts'
  import { Check, LoaderCircle } from '@lucide/svelte'

  let {
    label,
    done,
    icon: ActionIcon,
    run
  }: {
    label: string
    /** Past participle shown after success. */
    done: string
    icon: typeof Check
    /** Runs the action and resolves to whether it succeeded, or to a past participle that differs from `done`. */
    run: () => Promise<boolean | string>
  } = $props()

  let status = $state<'busy' | 'done'>()
  let result = $state<string>()

  async function onclick() {
    if (status === 'busy') return
    status = 'busy'
    const ok = await run()
    result = typeof ok === 'string' ? ok : undefined
    status = ok ? 'done' : undefined
    if (ok) setTimeout(() => status === 'done' && (status = undefined), 2000)
  }
</script>

<Button {onclick}>
  {#if status === 'busy'}
    <LoaderCircle class="animate-spin motion-reduce:animate-none" aria-hidden="true" />
  {:else if status === 'done'}
    <Check class="text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
  {:else}
    <ActionIcon aria-hidden="true" />
  {/if}
  <span class="grid justify-items-start" aria-live="polite">
    <span class={cn('col-start-1 row-start-1', status === 'done' && 'invisible')}>{label}</span>
    <span class={cn('col-start-1 row-start-1', status !== 'done' && 'invisible')}>
      {result ?? done}
    </span>
  </span>
</Button>
