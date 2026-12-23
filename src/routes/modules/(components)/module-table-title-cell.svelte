<script lang="ts">
  import { resolve } from '$app/paths'
  import InactiveModuleIcon from '#lib/components/inactive-module-icon.svelte'

  let { id, title, abbrev, status }: { id: string; title: string; abbrev: string; status: string } =
    $props()
</script>

<div class="flex items-center gap-2">
  {#if status === 'inactive'}
    <InactiveModuleIcon />
  {/if}
  <!-- Two lines keep titles apart that only differ at the end, e.g. by a number. -->
  <a
    href={resolve('/modules/[id=uuid]', { id })}
    title={`${title} (${abbrev})`}
    class="line-clamp-2 wrap-anywhere hyphens-auto @3xl:line-clamp-none"
  >
    {title}<span class="hidden @3xl:inline">{` (${abbrev})`}</span>
  </a>
</div>
