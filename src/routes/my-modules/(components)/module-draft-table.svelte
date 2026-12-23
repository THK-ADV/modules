<script lang="ts" module>
  import {
    columnFilteringFeature,
    createFilteredRowModel,
    createPaginatedRowModel,
    globalFilteringFeature,
    rowPaginationFeature,
    tableFeatures
  } from '@tanstack/svelte-table'

  export const features = tableFeatures({
    columnFilteringFeature,
    globalFilteringFeature,
    rowPaginationFeature,
    filteredRowModel: createFilteredRowModel(),
    paginatedRowModel: createPaginatedRowModel()
  })
</script>

<script lang="ts">
  import TablePagination from '#lib/components/table-pagination.svelte'
  import * as Table from '#lib/components/ui/table/index.js'
  import { myModuleFilter } from '#lib/stores/my-module-filter.svelte.ts'
  import type { ModuleDraft } from '#lib/schemas/module-draft.ts'
  import {
    type ColumnDef,
    type ColumnFiltersState,
    createTable,
    FlexRender
  } from '@tanstack/svelte-table'
  import ModuleDraftStatusCell from './module-draft-status-cell.svelte'
  import ModuleDraftTableFilter from './module-draft-table-filter.svelte'
  import type { Selection } from './types'

  function getInitialColumnFilters(): ColumnFiltersState {
    const filters: ColumnFiltersState = []
    if (myModuleFilter.searchString.length > 0) {
      filters.push({ id: 'title', value: myModuleFilter.searchString })
    }
    return filters
  }

  let {
    moduleDrafts,
    columns,
    hasAdditionalModules,
    selectedModuleId = null
  }: {
    moduleDrafts: ModuleDraft[]
    columns: ColumnDef<typeof features, ModuleDraft>[]
    hasAdditionalModules: boolean
    selectedModuleId?: string | null
  } = $props()

  const pages = myModuleFilter.pages

  let pagination = $state(myModuleFilter.pagination)
  let columnFilters = $state<ColumnFiltersState>(getInitialColumnFilters())
  let globalFilter = $derived(myModuleFilter.currentSelection)

  const table = createTable({
    features,
    // data
    get data() {
      return moduleDrafts
    },
    get columns() {
      return columns
    },
    // pagination
    onPaginationChange: (updater) => {
      if (typeof updater === 'function') {
        pagination = updater(pagination)
      } else {
        pagination = updater
      }
      myModuleFilter.pagination = pagination
    },
    // filter
    onColumnFiltersChange: (updater) => {
      if (typeof updater === 'function') {
        columnFilters = updater(columnFilters)
      } else {
        columnFilters = updater
      }
    },
    // global filter
    getColumnCanGlobalFilter: (column) => column.id === 'title', // Enable global filtering only for title column
    globalFilterFn: (row, _, filterValue) => {
      const selection = filterValue as Selection
      if (!selection || selection === 'all') {
        return true
      }
      if (selection === 'my') {
        return row.original.isDirectlyAssigned === true
      }
      if (selection === 'role') {
        return row.original.isDerivedFromRole === true
      }
      return true
    },
    onGlobalFilterChange: (updater) => {
      if (typeof updater === 'function') {
        globalFilter = updater(globalFilter) as Selection
      } else {
        globalFilter = updater as Selection
      }
    },
    // state
    state: {
      get columnFilters() {
        return columnFilters
      },
      get pagination() {
        return pagination
      },
      get globalFilter() {
        return globalFilter
      }
    }
  })
</script>

<div class="space-y-4">
  <ModuleDraftTableFilter {table} {hasAdditionalModules} />
  <div class="@container rounded-md border">
    <Table.Root>
      <Table.Header>
        {#each table.getHeaderGroups() as headerGroup (headerGroup.id)}
          <Table.Row>
            {#each headerGroup.headers as header (header.id)}
              <Table.Head
                class={header.column.id === 'status' ? 'hidden @3xl:table-cell' : undefined}
              >
                {#if !header.isPlaceholder}
                  <FlexRender {header} />
                {/if}
              </Table.Head>
            {/each}
          </Table.Row>
        {/each}
      </Table.Header>
      <Table.Body>
        {#each table.getRowModel().rows as row (row.id)}
          <Table.Row
            data-state={row.original.module.id === selectedModuleId && 'selected'}
            class={row.original.moduleDraftState === 'waiting_for_changes'
              ? 'border-l-4 border-l-amber-400 bg-amber-50/50 hover:bg-amber-50/70 dark:border-l-amber-500 dark:bg-amber-950/30 dark:hover:bg-amber-950/40'
              : ''}
          >
            {#each row.getAllCells() as cell (cell.id)}
              <Table.Cell
                class={cell.column.id === 'status' ? 'hidden @3xl:table-cell' : undefined}
              >
                <FlexRender {cell} />
                {#if cell.column.id === 'title'}
                  <div class="mt-1 @3xl:hidden">
                    <ModuleDraftStatusCell state={row.original.moduleDraftState} />
                  </div>
                {/if}
              </Table.Cell>
            {/each}
          </Table.Row>
        {:else}
          <Table.Row>
            <Table.Cell colspan={columns.length} class="h-24 text-center">
              Keine Ergebnisse.
            </Table.Cell>
          </Table.Row>
        {/each}
      </Table.Body>
    </Table.Root>
  </div>
  <TablePagination {table} {pages} />
</div>
