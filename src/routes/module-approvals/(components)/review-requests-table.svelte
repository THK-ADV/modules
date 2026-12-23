<script lang="ts" module>
  import { tableFeatures } from '@tanstack/svelte-table'

  export const features = tableFeatures({})
</script>

<script lang="ts">
  import * as Table from '#lib/components/ui/table/index.js'
  import { fmtPersonInitial } from '#lib/formats.ts'
  import type { ModuleReview } from '#lib/schemas/module-review.ts'
  import { type ColumnDef, createTable, FlexRender } from '@tanstack/svelte-table'

  let {
    moduleReviews,
    columns
  }: { moduleReviews: ModuleReview[]; columns: ColumnDef<typeof features, ModuleReview>[] } =
    $props()

  const table = createTable({
    features,
    // data
    get data() {
      return moduleReviews
    },
    get columns() {
      return columns
    }
  })
</script>

<div class="@container rounded-md border">
  <Table.Root>
    <Table.Header>
      {#each table.getHeaderGroups() as headerGroup (headerGroup.id)}
        <Table.Row>
          {#each headerGroup.headers as header (header.id)}
            <Table.Head
              class={header.column.id === 'author' ? 'hidden @3xl:table-cell' : undefined}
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
          class={row.original.status.id === 'waiting_for_changes'
            ? 'bg-muted/20 text-muted-foreground/80'
            : ''}
        >
          {#each row.getAllCells() as cell (cell.id)}
            <Table.Cell class={cell.column.id === 'author' ? 'hidden @3xl:table-cell' : undefined}>
              <FlexRender {cell} />
              {#if cell.column.id === 'title'}
                <div class="text-muted-foreground mt-1 text-xs @3xl:hidden">
                  Angefragt von {fmtPersonInitial(row.original.author)}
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
