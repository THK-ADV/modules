<script lang="ts" module>
  import { fmtDate, fmtSemesterShort } from '#lib/formats.ts'
  type Tab = 'module-catalog' | 'exam-list' | 'exam-load'

  export const SELECTED_TAB_COOKIE_NAME = 'studyprogram:selected-tab'
  export const SELECTED_TAB_COOKIE_MAX_AGE = 60 * 60 * 24 * 7

  function fmtPublishDate(document: PublishedDocument) {
    return `${fmtDate(document.date)} (${fmtSemesterShort(document.semester)})`
  }
</script>

<script lang="ts">
  import { resolve } from '$app/paths'
  import * as Tabs from '#lib/components/ui/tabs/index.js'
  import { previewExamLoad } from '#lib/preview-action.ts'
  import { ArrowRight, Eye, FlaskConical } from '@lucide/svelte'
  import { renderComponent, type ColumnDef } from '@tanstack/svelte-table'
  import type { PageProps } from './$types'
  import StudyProgramTableAction from './(components)/studyProgram-table-action.svelte'
  import StudyProgramTableStatus from './(components)/studyProgram-table-status.svelte'
  import StudyProgramTable, { features } from './(components)/studyProgram-table.svelte'
  import type {
    PublishedDocument,
    StudyProgramManagerInfo
  } from '#lib/schemas/study-program-artifacts.ts'
  import { getStudyProgramManagement } from './studyprogram.remote'
  import { fmtDateTime, fmtStudyProgramWithoutPO } from '#lib/formats.ts'

  let { data }: PageProps = $props()
  const management = $derived(await getStudyProgramManagement())

  let selectedTab: Tab = $derived((data.selectedTab || 'module-catalog') as Tab)

  function updateSelectedTab(value: string) {
    document.cookie = `${SELECTED_TAB_COOKIE_NAME}=${value}; path=/; max-age=${SELECTED_TAB_COOKIE_MAX_AGE}`
  }

  const columns: ColumnDef<typeof features, StudyProgramManagerInfo>[] = $derived.by(() => {
    let cols: ColumnDef<typeof features, StudyProgramManagerInfo>[] = [
      {
        accessorKey: 'title',
        header: 'Studiengang',
        cell: ({ row }) => fmtStudyProgramWithoutPO(row.original.studyProgram)
      },
      {
        accessorKey: 'po',
        header: 'Prüfungsordnung',
        cell: ({ row }) => row.original.studyProgram.po.version
      }
    ]

    switch (selectedTab) {
      case 'module-catalog':
        return [
          ...cols,
          {
            accessorKey: 'module-catalog-intro-upload-info',
            header: 'Einleitung hochgeladen am',
            cell: ({ row }) => {
              const badgeContent = row.original.moduleCatalogIntroLastModified
                ? fmtDateTime(row.original.moduleCatalogIntroLastModified)
                : undefined
              return renderComponent(StudyProgramTableStatus, {
                badgeContent,
                tooltipBadge: () =>
                  'Bei der Vorschau oder Freigabe des Modulhandbuchs wird die aktuelle Einleitung verwendet. Diese kann jederzeit ausgetauscht werden.',
                tooltipPending: () =>
                  'Die Einleitung des Modulhandbuchs (Prolog Teil) wurde noch nicht hochgeladen. Öffnen Sie den Studiengang und laden Sie die Einleitung dort hoch.'
              })
            }
          },
          {
            accessorKey: 'module-catalog-publish-info',
            header: 'Veröffentlicht am',
            cell: ({ row }) => {
              const badgeContent = row.original.moduleCatalog
                ? fmtPublishDate(row.original.moduleCatalog)
                : undefined
              return renderComponent(StudyProgramTableStatus, {
                badgeContent,
                tooltipBadge: () =>
                  'Das Modulhandbuch wurde für das Semester freigegeben und ist unter "Modulhandbücher" öffentlich zugänglich. Eine erneute Freigabe ersetzt diese Fassung.',
                tooltipPending: () =>
                  'Das Modulhandbuch wurde noch nicht freigegeben. Öffnen Sie den Studiengang, prüfen Sie die Vorschau und geben Sie es frei.'
              })
            }
          },
          {
            id: 'module-catalog-actions',
            cell: ({ row }) => {
              return renderComponent(StudyProgramTableAction, {
                href: resolve('/studyprogram/[poId]', { poId: row.original.studyProgram.po.id }),
                Icon: ArrowRight,
                label: 'Öffnen'
              })
            }
          }
        ]
      case 'exam-list':
        return [
          ...cols,
          {
            accessorKey: 'exam-list-publish-info',
            header: 'Veröffentlicht am',
            cell: ({ row }) => {
              const badgeContent = row.original.examList
                ? fmtPublishDate(row.original.examList)
                : undefined
              return renderComponent(StudyProgramTableStatus, {
                badgeContent,
                tooltipBadge: () =>
                  'Die Prüfungsliste wurde vom Prüfungsausschuss für das Semester freigegeben und ist unter "Prüfungslisten" für alle öffentlich zugänglich. Diese kann jederzeit überschrieben werden.',
                tooltipPending: () =>
                  'Die Prüfungsliste wurde noch nicht freigegeben. Öffnen Sie den Studiengang, konfigurieren Sie die Liste und geben Sie sie frei.'
              })
            }
          },
          {
            id: 'exam-list-actions',
            cell: ({ row }) => {
              return renderComponent(StudyProgramTableAction, {
                href: resolve('/studyprogram/[poId]/exam-list', {
                  poId: row.original.studyProgram.po.id
                }),
                Icon: ArrowRight,
                label: 'Öffnen'
              })
            }
          }
        ]
      case 'exam-load':
        return [
          ...cols,
          {
            id: 'exam-load-actions',
            cell: ({ row }) => {
              return renderComponent(StudyProgramTableAction, {
                onclick: () => previewExamLoad(row.original.studyProgram),
                Icon: Eye,
                label: 'Vorschau'
              })
            }
          }
        ]
    }
  })
</script>

<div class="flex h-full flex-1 flex-col space-y-8">
  <div class="space-y-2">
    <h2 class="text-3xl font-bold tracking-tight">
      Verwaltung von Modulhandbüchern und Prüfungslisten
    </h2>
    <p class="text-muted-foreground text-sm">
      Als PAV oder SGL können hier die <span class="font-bold">aktuellsten Versionen</span> von Modulhandbüchern
      und Prüfungslisten eingesehen werden. Für die Vorschau werden ausschließlich aktive Module verwendet.
    </p>
  </div>
  <div class="space-y-4">
    <Tabs.Root bind:value={selectedTab} onValueChange={updateSelectedTab}>
      <Tabs.List class="h-auto max-w-full flex-wrap justify-start">
        <Tabs.Trigger value="module-catalog">Modulhandbücher</Tabs.Trigger>
        <Tabs.Trigger value="exam-list">Prüfungslisten</Tabs.Trigger>
        <Tabs.Trigger value="exam-load">
          <span class="flex items-center gap-1.5">
            Prüfungslast
            <FlaskConical class="text-muted-foreground size-4" title="Experimentell" />
          </span>
        </Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="exam-list" class="ml-1">
        <p class="text-muted-foreground text-sm">
          Über den jeweiligen Studiengang wird die Prüfungsliste eines Semesters konfiguriert, in
          der Vorschau geprüft und von PAVs freigegeben. Die PDF wird anschließend unter
          <a href={resolve('/exam-lists')} class="text-primary underline hover:no-underline">
            Prüfungslisten
          </a>
          veröffentlicht. Pro Studiengang, PO und Semester gibt es eine Prüfungsliste; eine erneute Freigabe
          ersetzt sie.
        </p>
      </Tabs.Content>
      <Tabs.Content value="module-catalog" class="ml-1">
        <p class="text-muted-foreground text-sm">
          Über den jeweiligen Studiengang kann das Modulhandbuch konfiguriert, in der Vorschau
          geprüft und freigegeben werden. Die Freigabe veröffentlicht diese Fassung. Sie ist unter
          <a href={resolve('/module-catalogs')} class="text-primary underline hover:no-underline">
            Modulhandbücher
          </a>
          öffentlich abrufbar. Eine erneute Freigabe ersetzt die vorherige Fassung.
        </p>
      </Tabs.Content>
      <Tabs.Content value="exam-load" class="ml-1">
        <p class="text-muted-foreground text-sm">
          Erzeugt die Prüfungslast als CSV. Achtung: Diese Funktion ist experimentell. Feedback ist
          sehr erwünscht!
        </p>
      </Tabs.Content>
    </Tabs.Root>
    <StudyProgramTable data={management.studyPrograms} {columns} />
  </div>
</div>
