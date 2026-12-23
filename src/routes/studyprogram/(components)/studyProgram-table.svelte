<script lang="ts" module>
  import { tableFeatures } from '@tanstack/svelte-table'

  export const features = tableFeatures({})
</script>

<script lang="ts">
  import * as Table from '#lib/components/ui/table/index.js'
  import { type ColumnDef, createTable, FlexRender } from '@tanstack/svelte-table'
  import type { StudyProgramManagerInfo } from '#lib/schemas/study-program-artifacts.ts'

  type DataTableProps = {
    columns: ColumnDef<typeof features, StudyProgramManagerInfo>[]
    data: StudyProgramManagerInfo[]
  }

  let { data, columns }: DataTableProps = $props()

  /** Shown below the title in narrow tables instead of as own columns; actions have no header. */
  const isSecondary = ({ id, columnDef }: { id: string; columnDef: { header?: unknown } }) =>
    id !== 'title' && typeof columnDef.header === 'string'

  const table = createTable({
    features,
    // data
    get data() {
      return data
    },
    get columns() {
      return columns
    }
  })
</script>

<div class="space-y-4">
  <div class="@container rounded-md border">
    <Table.Root>
      <Table.Header>
        {#each table.getHeaderGroups() as headerGroup (headerGroup.id)}
          <Table.Row>
            {#each headerGroup.headers as header (header.id)}
              <Table.Head class={isSecondary(header.column) ? 'hidden @3xl:table-cell' : undefined}>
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
              <Table.Cell class={isSecondary(cell.column) ? 'hidden @3xl:table-cell' : undefined}>
                <FlexRender {cell} />
                {#if cell.column.id === 'title'}
                  <dl class="text-muted-foreground mt-1 space-y-1 text-xs @3xl:hidden">
                    {#each row.getAllCells() as secondary (secondary.id)}
                      {#if isSecondary(secondary.column)}
                        <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <dt>{secondary.column.columnDef.header}</dt>
                          <dd><FlexRender cell={secondary} /></dd>
                        </div>
                      {/if}
                    {/each}
                  </dl>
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
</div>
