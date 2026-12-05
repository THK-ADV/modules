<script lang="ts" module>
  import {
    columnFilteringFeature,
    columnVisibilityFeature,
    createFilteredRowModel,
    createPaginatedRowModel,
    createSortedRowModel,
    globalFilteringFeature,
    rowPaginationFeature,
    rowSortingFeature,
    sortFn_alphanumeric,
    sortFn_datetime,
    sortFn_text,
    tableFeatures
  } from '@tanstack/svelte-table'

  export const features = tableFeatures({
    columnFilteringFeature,
    globalFilteringFeature,
    rowSortingFeature,
    rowPaginationFeature,
    columnVisibilityFeature,
    filteredRowModel: createFilteredRowModel(),
    sortedRowModel: createSortedRowModel(),
    paginatedRowModel: createPaginatedRowModel(),
    sortFns: { alphanumeric: sortFn_alphanumeric, datetime: sortFn_datetime, text: sortFn_text }
  })
</script>

<script lang="ts">
  import TablePagination from '#lib/components/table-pagination.svelte'
  import * as Table from '#lib/components/ui/table/index.js'
  import { moduleFilter, showModuleTableRow } from '#lib/stores/module-filter.svelte.js'
  import type { ModuleView } from '#lib/types/module.js'
  import {
    type ColumnDef,
    createTable,
    FlexRender,
    type SortingState,
    type ColumnVisibilityState
  } from '@tanstack/svelte-table'
  import DataTableFilter from './modules-table-filter.svelte'
  import { IsMobile } from '#lib/hooks/is-mobile.svelte.js'

  type DataTableProps = {
    columns: ColumnDef<typeof features, ModuleView>[]
    data: ModuleView[]
  }

  let { data, columns }: DataTableProps = $props()

  const pages = moduleFilter.pages
  const isMobile = new IsMobile()

  let sorting = $state<SortingState>([{ id: 'title', desc: false }])
  let pagination = $state(moduleFilter.pagination)

  let columnVisibility: ColumnVisibilityState = $derived.by(() => {
    if (isMobile.current) {
      return {
        title: true,
        credits: true,
        semester: false,
        moduleManagement: true,
        moduleType: false
      }
    }
    return {
      title: true,
      credits: true,
      semester: true,
      moduleManagement: true,
      moduleType: true
    }
  })

  const globalFilter = $derived(moduleFilter.changed)

  const table = createTable({
    features,
    // data
    get data() {
      return data
    },
    get columns() {
      return columns
    },
    // sorting
    onSortingChange: (updater) => {
      if (typeof updater === 'function') {
        sorting = updater(sorting)
      } else {
        sorting = updater
      }
    },
    globalFilterFn: (row) => showModuleTableRow(row.original),
    // pagination
    onPaginationChange: (updater) => {
      if (typeof updater === 'function') {
        pagination = updater(pagination)
      } else {
        pagination = updater
      }
      moduleFilter.pagination = pagination
    },
    // state
    state: {
      get sorting() {
        return sorting
      },
      get pagination() {
        return pagination
      },
      get globalFilter() {
        return globalFilter
      },
      get columnVisibility() {
        return columnVisibility
      }
    }
  })
</script>

<div class="min-w-0 space-y-4">
  <DataTableFilter />
  <div class="rounded-md border">
    <Table.Root>
      <Table.Header>
        {#each table.getHeaderGroups() as headerGroup (headerGroup.id)}
          <Table.Row>
            {#each headerGroup.headers as header (header.id)}
              <Table.Head>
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
          <Table.Row>
            {#each row.getVisibleCells() as cell (cell.id)}
              <Table.Cell>
                <FlexRender {cell} />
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
