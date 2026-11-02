<script lang="ts" module>
  import { tableFeatures } from '@tanstack/svelte-table'

  export const features = tableFeatures({})
</script>

<script lang="ts">
  import * as Table from '#lib/components/ui/table/index.js'
  import { type ColumnDef, createTable, FlexRender } from '@tanstack/svelte-table'
  import type { StudyProgramManagerInfo } from '#lib/schemas/study-program-artifacts.js'

  type DataTableProps = {
    columns: ColumnDef<typeof features, StudyProgramManagerInfo>[]
    data: StudyProgramManagerInfo[]
  }

  let { data, columns }: DataTableProps = $props()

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
            {#each row.getAllCells() as cell (cell.id)}
              <Table.Cell>
                <FlexRender {cell} />
              </Table.Cell>
            {/each}
          </Table.Row>
        {:else}
          <Table.Row>
            <Table.Cell colspan={columns.length} class="h-24 text-center"
              >Keine Ergebnisse.</Table.Cell
            >
          </Table.Row>
        {/each}
      </Table.Body>
    </Table.Root>
  </div>
</div>
