<script lang="ts">
  import { Badge } from '#lib/components/ui/badge/index.ts'
  import { Tag } from '@lucide/svelte'
  import { renderMarkdown } from '#lib/markdown.ts'
  import { fmtDate } from '#lib/formats.ts'
  import { navigating } from '$app/state'
  import { getReleases } from './release-notes.remote'

  const query = getReleases()
  // on client navigation, releases still cached from an earlier visit may be stale or failed;
  // on hydration they are fresh from server rendering
  if (navigating.type && !query.loading) void query.refresh()
  const releases = $derived(await query)
</script>

<div class="mx-auto flex h-full w-full max-w-6xl flex-1 flex-col space-y-8">
  <div class="space-y-2">
    <h2 class="text-3xl font-bold tracking-tight">Release Notes</h2>
    <p class="text-muted-foreground text-sm">
      Aktuelle Release Notes zum Modulverwaltungssystem am Campus Gummersbach der TH Köln.
    </p>
  </div>

  <div class="space-y-6">
    {#if releases.length === 0}
      <div class="text-muted-foreground text-sm">Es sind noch keine Release Notes vorhanden.</div>
    {:else}
      {#each releases as release (release.id)}
        <div
          class="border-muted bg-background/80 flex flex-col gap-4 rounded-xl border p-4 shadow-sm sm:flex-row sm:gap-8 sm:p-6"
        >
          <!-- Date -->
          <div class="mb-2 shrink-0 text-sm font-semibold sm:mb-0 sm:pt-2">
            {fmtDate(release.published_at)}
          </div>

          <!-- Release content -->
          <div class="min-w-0 flex-1">
            <a
              href={release.html_url}
              target="_blank"
              rel="noopener noreferrer"
              class="shrink-0 text-xl font-semibold underline underline-offset-4"
            >
              {release.name}
            </a>

            <div class="mt-2 mb-2">
              <Badge
                variant="outline"
                class="text-muted-foreground inline-flex w-fit items-center px-2.5 py-0.5"
              >
                <Tag class="mr-1.5 size-3 shrink-0" />
                <span class="text-xs">{release.tag_name}</span>
              </Badge>

              {#if release.prerelease}
                <Badge
                  variant="outline"
                  class="inline-flex w-fit items-center border-orange-500 bg-orange-50 px-1.5 py-0.5 text-orange-700 dark:bg-orange-950 dark:text-orange-300"
                >
                  <span class="text-xs">Pre-release</span>
                </Badge>
              {/if}
            </div>

            <div class="prose prose-sm dark:prose-invert mt-3 max-w-none">
              <!-- eslint-disable-next-line svelte/no-at-html-tags -->
              {@html renderMarkdown(release.body ?? '')}
            </div>
          </div>
        </div>
      {/each}
    {/if}
  </div>
</div>
