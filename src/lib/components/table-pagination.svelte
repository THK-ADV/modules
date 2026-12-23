<script lang="ts">
  import Button from '#lib/components/ui/button/button.svelte'
  import * as Select from '#lib/components/ui/select/index.ts'
  import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight } from '@lucide/svelte'
  import { rowPaginationFeature, type RowData, type Table } from '@tanstack/svelte-table'

  type PaginationTable = Pick<
    Table<{ rowPaginationFeature: typeof rowPaginationFeature }, RowData>,
    | 'atoms'
    | 'getRowCount'
    | 'getPageCount'
    | 'setPageSize'
    | 'firstPage'
    | 'previousPage'
    | 'nextPage'
    | 'lastPage'
    | 'getCanPreviousPage'
    | 'getCanNextPage'
  >

  let { table, pages }: { table: PaginationTable; pages: string[] } = $props()

  const pagination = $derived(table.atoms.pagination.get())
</script>

<div class="@container">
  <div
    class="flex flex-col items-start justify-between gap-3 @3xl:flex-row @3xl:items-center @3xl:gap-0"
  >
    <p class="text-muted-foreground text-left text-sm font-medium @3xl:whitespace-nowrap">
      Anzahl der Einträge: {table.getRowCount()}
    </p>
    <div
      class="flex w-full flex-wrap items-center justify-start gap-3 @3xl:flex-nowrap @3xl:justify-end @3xl:gap-6"
    >
      <div class="flex items-center space-x-2">
        <p class="text-sm font-medium">Zeilen pro Seite</p>
        <Select.Root
          type="single"
          onValueChange={(a) => {
            table.setPageSize(a === 'Alle' ? table.getRowCount() : +a)
          }}
          value={pagination.pageSize.toString()}
        >
          <Select.Trigger class="h-8 w-[60px] md:w-[70px]">
            {pagination.pageSize}
          </Select.Trigger>
          <Select.Content>
            {#each pages as page (page)}
              <Select.Item value={page} label={page}>{page}</Select.Item>
            {/each}
          </Select.Content>
        </Select.Root>
      </div>
      <div class="flex w-auto items-center justify-center text-sm font-medium">
        Seite {pagination.pageIndex + 1} von {table.getPageCount()}
      </div>
      <div class="flex items-center space-x-2">
        <Button
          variant="outline"
          class="hidden size-8 p-0 md:flex"
          onclick={() => table.firstPage()}
          disabled={!table.getCanPreviousPage()}
        >
          <ChevronFirst size={15} />
        </Button>
        <Button
          variant="outline"
          class="size-8 p-0"
          onclick={() => table.previousPage()}
          disabled={!table.getCanPreviousPage()}
        >
          <ChevronLeft size={15} />
        </Button>
        <Button
          variant="outline"
          class="size-8 p-0"
          disabled={!table.getCanNextPage()}
          onclick={() => table.nextPage()}
        >
          <ChevronRight size={15} />
        </Button>
        <Button
          variant="outline"
          class="hidden size-8 p-0 md:flex"
          disabled={!table.getCanNextPage()}
          onclick={() => table.lastPage()}
        >
          <ChevronLast size={15} />
        </Button>
      </div>
    </div>
  </div>
</div>
