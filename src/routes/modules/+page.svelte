<script lang="ts" module>
  import DataTableTitleButton from '#lib/components/modules-table-title-button.svelte'
  import type { ModuleView, StudyProgramModuleAssociation } from '#lib/types/module.js'
  import { renderComponent, type ColumnDef } from '@tanstack/svelte-table'
  import DataTableModuleTypeCell from './(components)/modules-table-moduleType-cell.svelte'
  import type { features } from './(components)/modules-table.svelte'

  function fmtRecommendedSemesters(xs: ReadonlyArray<StudyProgramModuleAssociation>) {
    let semester: number[]
    const res: Record<number, undefined> = {}
    for (const { recommendedSemester } of xs) {
      for (const s of recommendedSemester) {
        res[s] = undefined
      }
    }
    semester = Object.keys(res).map((s) => +s)
    if (semester.length === 0) {
      return '-'
    } else {
      semester.sort()
      return semester.join(', ')
    }
  }

  const columns: ColumnDef<typeof features, ModuleView>[] = [
    {
      accessorKey: 'title',
      header: ({ column }) => {
        return renderComponent(DataTableTitleButton, {
          onclick: column.getToggleSortingHandler(),
          sort: column.getIsSorted(),
          fullText: 'Modulbezeichnung',
          shortText: 'Modulbez.'
        })
      },
      cell: ({ row }) => {
        return renderComponent(ModuleTableTitleCell, {
          id: row.original.id,
          title: row.original.title,
          abbrev: row.original.abbrev,
          status: row.original.status
        })
      },
      sortFn: 'alphanumeric'
    },
    {
      accessorKey: 'moduleManagement',
      header: ({ column }) => {
        return renderComponent(DataTableTitleButton, {
          onclick: column.getToggleSortingHandler(),
          sort: column.getIsSorted(),
          fullText: 'Modulverantwortliche',
          shortText: 'MV.'
        })
      },
      cell: ({ row }) => {
        return renderComponent(ModuleTableManagementCell, {
          management: row.original.moduleManagement
        })
      },
      sortFn: (lhs, rhs) => {
        const lhsEmpty = lhs.original.moduleManagement.length === 0
        const rhsEmpty = rhs.original.moduleManagement.length === 0

        if (lhsEmpty && rhsEmpty) {
          return 0
        }
        if (lhsEmpty) {
          return 1
        }
        if (rhsEmpty) {
          return -1
        }
        return peopleShortOrdering(
          lhs.original.moduleManagement[0],
          rhs.original.moduleManagement[0]
        )
      }
    },
    {
      accessorKey: 'moduleType',
      header: 'Modulart',
      cell: ({ row }) => {
        return renderComponent(DataTableModuleTypeCell, {
          moduleType: row.original.moduleType
        })
      }
    },
    {
      accessorKey: 'credits',
      header: 'ECTS',
      cell: ({ row }) => fmtCredits(row.original.ects)
    },
    {
      accessorKey: 'semester',
      header: 'Semester',
      cell: ({ row }) => fmtRecommendedSemesters(row.original.studyProgram)
    }
  ]
</script>

<script lang="ts">
  import { Calendar } from '@lucide/svelte'
  import type { PageProps } from './$types'
  import ModuleTableTitleCell from './(components)/module-table-title-cell.svelte'
  import ModulesTable from './(components)/modules-table.svelte'
  import { fmtCredits, fmtDate, peopleShortOrdering } from '#lib/formats.js'
  import ModuleTableManagementCell from './(components)/modules-table-management-cell.svelte'

  let { data }: PageProps = $props()

  const latestModuleUpdate = $derived.by(() => {
    const latest = data.latestModuleUpdate as Date | null
    if (!latest) {
      return null
    }

    return fmtDate(latest)
  })
</script>

<div class="flex h-full flex-1 flex-col space-y-8">
  <div class="space-y-2">
    <h2 class="text-3xl font-bold tracking-tight">Modulbeschreibungen</h2>
    <p class="text-muted-foreground text-sm">
      Veröffentlichte Modulbeschreibungen aller Studiengänge der TH Köln am Campus Gummersbach.
    </p>
    {#if latestModuleUpdate}
      <div class="text-muted-foreground flex items-center gap-2 text-sm">
        <Calendar class="size-4" />
        <span class="text-sm">Letzte Aktualisierung: {latestModuleUpdate}</span>
      </div>
    {/if}
  </div>
  <ModulesTable data={data.modules} {columns} />
</div>
