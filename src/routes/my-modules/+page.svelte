<script lang="ts">
  import QueryError from '#lib/components/query-error.svelte'
  import { browser } from '$app/env'
  import { goto } from '$app/navigation'
  import { navigating, page } from '$app/state'
  import { ModulePreviewPlaceholder } from '#lib/components/module-detail/index.ts'
  import SuccessMessage from '#lib/components/success-message.svelte'
  import { Button } from '#lib/components/ui/button/index.ts'
  import * as Empty from '#lib/components/ui/empty/index.js'
  import type { ModuleDraft } from '#lib/schemas/module-draft.ts'
  import { BookOpen, Plus } from '@lucide/svelte'
  import { renderComponent, type ColumnDef } from '@tanstack/svelte-table'
  import type { PageProps } from './$types'
  import { getModuleDrafts } from './module-drafts.remote'
  import ModuleDraftStatusCell from './(components)/module-draft-status-cell.svelte'
  import ModuleDraftTableActions from './(components)/module-draft-table-actions.svelte'
  import ModuleDraftTable, { features } from './(components)/module-draft-table.svelte'
  import ModuleDraftTitleCell from './(components)/module-draft-title-cell.svelte'
  import SemesterCycleProgress from './(components)/semester-cycle-progress.svelte'

  let { data }: PageProps = $props()

  const canCreateModules = $derived(data.userInfo?.hasExtendedModuleEditPermissions ?? false)

  const drafts = getModuleDrafts()
  // on client navigation, drafts still cached from an earlier visit may be stale or failed;
  // on hydration they are fresh from server rendering
  if (navigating.type && !drafts.loading) void drafts.refresh()
  let showSuccessMessage = $state<string | undefined>(undefined)
  let selectedModuleId = $state<string | null>(null)
  let selectedModule = $derived(
    drafts.current?.moduleDrafts.find(({ module }) => module.id === selectedModuleId) ?? null
  )

  const columns: ColumnDef<typeof features, ModuleDraft>[] = [
    {
      accessorKey: 'title',
      header: 'Modulbezeichnung',
      cell: ({ row }) =>
        renderComponent(ModuleDraftTitleCell, {
          moduleDraft: row.original,
          onPreview: (moduleDraft: ModuleDraft) => (selectedModuleId = moduleDraft.module.id)
        }),
      filterFn: (row, _, filterValue) => {
        if (!filterValue) return true
        const query = filterValue.toString().toLowerCase()
        const title = (row.original.moduleDraft?.title ?? row.original.module.title).toLowerCase()
        return (
          title.includes(query) ||
          (row.original.moduleDraft?.abbreviation ?? row.original.module.abbreviation)
            .toLowerCase()
            .includes(query)
        )
      }
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) =>
        renderComponent(ModuleDraftStatusCell, { state: row.original.moduleDraftState }),
      enableColumnFilter: false
    },
    {
      id: 'actions',
      cell: ({ row }) =>
        renderComponent(ModuleDraftTableActions, {
          moduleId: row.original.module.id,
          moduleDraftState: row.original.moduleDraftState,
          canBeFastForwardApproved: row.original.canBeFastForwardApproved,
          onActionComplete: () => (selectedModuleId = null)
        })
    }
  ]

  $effect(() => {
    const action = page.url.searchParams.get('action')
    if (browser && action) {
      showSuccessMessage =
        action === 'updated' ? 'Modul wurde aktualisiert' : 'Modul wurde erstellt'

      // clean up URL after showing message
      const url = new URL(page.url.href)
      url.searchParams.delete('action')
      goto(url.toString(), { replace: true, reset: false })
    }
  })

  async function createNewModule() {
    await goto(`/my-modules/${crypto.randomUUID()}/general?mode=create`)
  }
</script>

<div class="flex min-h-0 flex-1">
  <div class="min-w-0 flex-1 space-y-8 lg:pr-6">
    {#if showSuccessMessage}
      <SuccessMessage message={showSuccessMessage} />
    {/if}

    <div class="flex items-start justify-between gap-4">
      <div class="min-w-0 space-y-2">
        <div class="flex items-center justify-between">
          <h2 class="text-3xl font-bold tracking-tight">Meine Module</h2>
          {#if canCreateModules}
            <Button onclick={createNewModule} class="shrink-0 sm:hidden" size="icon">
              <Plus class="size-4" />
            </Button>
          {/if}
        </div>
        <p class="text-muted-foreground text-sm wrap-break-word">
          Sie können die folgenden Module bearbeiten und die Änderungen übernehmen oder zur
          Genehmigung freigeben. Eine Genehmigung ist nur bei <a
            class="text-foreground decoration-muted-foreground/40 hover:decoration-foreground underline underline-offset-2 transition-colors"
            href="/help#review-process"
            target="_blank"
            rel="noopener noreferrer"
          >
            Änderungen bestimmter Attribute
          </a>
          notwendig.
        </p>
      </div>
      {#if canCreateModules}
        <Button onclick={createNewModule} class="hidden shrink-0 gap-2 sm:inline-flex">
          <Plus class="size-4" />
          Neues Modul
        </Button>
      {/if}
    </div>

    <svelte:boundary>
      {@const { moduleDrafts, hasAdditionalModules } = await drafts}
      {#if moduleDrafts.length > 0}
        <SemesterCycleProgress />
        <ModuleDraftTable {moduleDrafts} {columns} {hasAdditionalModules} {selectedModuleId} />
      {:else}
        <Empty.Root class="border-border/70 bg-muted/30 min-h-80 border">
          <Empty.Header class="gap-3">
            <Empty.Media variant="icon" class="bg-muted text-muted-foreground size-14 rounded-2xl">
              <BookOpen class="size-7" />
            </Empty.Media>
            <Empty.Title>Keine Module zugewiesen</Empty.Title>
            <Empty.Description class="max-w-sm">
              Sie werden derzeit in keinem Modul als Modulverantwortliche*r geführt und haben keine
              über Rollen zugeteilten Module.
            </Empty.Description>
          </Empty.Header>
        </Empty.Root>
      {/if}
      {#snippet failed(error, reset)}
        <QueryError title="Module nicht verfügbar" {error} {reset} query={drafts} />
      {/snippet}
    </svelte:boundary>
  </div>

  <aside
    aria-label="Modulvorschau"
    class="sticky top-6 hidden h-[calc(100vh-7rem)] shrink-0 overflow-hidden border-l transition-[width] duration-200 lg:block {selectedModule
      ? 'w-[min(42vw,48rem)]'
      : 'w-0 border-l-0'}"
  >
    {#if selectedModuleId && selectedModule}
      <div class="h-full w-[min(42vw,48rem)]">
        <!-- the id must not depend on the draft object: a refreshed draft would restart the preview query -->
        <ModulePreviewPlaceholder
          id={selectedModuleId}
          moduleDraftState={selectedModule.moduleDraftState}
          onClose={() => (selectedModuleId = null)}
        />
      </div>
    {/if}
  </aside>
</div>
