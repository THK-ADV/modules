<script lang="ts" module>
  import {
    columnFilteringFeature,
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
    filteredRowModel: createFilteredRowModel(),
    sortedRowModel: createSortedRowModel(),
    paginatedRowModel: createPaginatedRowModel(),
    sortFns: { alphanumeric: sortFn_alphanumeric, datetime: sortFn_datetime, text: sortFn_text }
  })
</script>

<script lang="ts">
  import TablePagination from '#lib/components/table-pagination.svelte'
  import * as Table from '#lib/components/ui/table/index.js'
  import { moduleFilter, showModuleTableRow } from '#lib/stores/module-filter.svelte.ts'
  import type { ModuleView } from '#lib/schemas/module-view.ts'
  import {
    type ColumnDef,
    createTable,
    FlexRender,
    type SortingState
  } from '@tanstack/svelte-table'
  import DataTableFilter from './modules-table-filter.svelte'

  type DataTableProps = {
    columns: ColumnDef<typeof features, ModuleView>[]
    data: ModuleView[]
  }

  let { data, columns }: DataTableProps = $props()

  const pages = moduleFilter.pages

  /** Shown below the title in narrow tables instead of as own columns. */
  const secondaryColumns = new Set(['moduleType', 'semester'])

  let sorting = $state<SortingState>([{ id: 'title', desc: false }])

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
      moduleFilter.pagination =
        typeof updater === 'function' ? updater(moduleFilter.pagination) : updater
    },
    // state
    state: {
      get sorting() {
        return sorting
      },
      get pagination() {
        return moduleFilter.pagination
      },
      get globalFilter() {
        return globalFilter
      }
    }
  })
</script>

<div class="min-w-0 space-y-4">
  <DataTableFilter />
  <div class="@container rounded-md border">
    <Table.Root>
      <Table.Header>
        {#each table.getHeaderGroups() as headerGroup (headerGroup.id)}
          <Table.Row>
            {#each headerGroup.headers as header (header.id)}
              <Table.Head
                class={secondaryColumns.has(header.column.id)
                  ? 'hidden @3xl:table-cell'
                  : undefined}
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
          <Table.Row>
            {#each row.getAllCells() as cell (cell.id)}
              <Table.Cell
                class={secondaryColumns.has(cell.column.id) ? 'hidden @3xl:table-cell' : undefined}
              >
                <FlexRender {cell} />
                {#if cell.column.id === 'title'}
                  <div
                    class="text-muted-foreground mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs @3xl:hidden"
                  >
                    {#each row.getAllCells() as secondary (secondary.id)}
                      {#if secondary.column.id === 'moduleType'}
                        <FlexRender cell={secondary} />
                      {:else if secondary.column.id === 'semester' && row.original.studyProgram.some((sp) => sp.recommendedSemester.length)}
                        <div>Semester <FlexRender cell={secondary} /></div>
                      {/if}
                    {/each}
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
