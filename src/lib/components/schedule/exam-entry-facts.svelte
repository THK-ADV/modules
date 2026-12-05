<script lang="ts" module>
  import { examExaminers, type ExamEntry, type ExamPO } from '#lib/schemas/exam-planning.ts'
  import type { StudyProgram } from '#lib/schemas/study-program.ts'
  import { fmtList, fmtPersonInitialFirst, fmtStudyProgram } from '#lib/formats.ts'
  import StudyProgramFacts, { findStudyProgram, fmtDegrees } from './study-program-facts.svelte'

  /** Label of a PO relation, the PO id if the study program is unknown. */
  export function fmtExamPO(po: Pick<ExamPO, 'po' | 'specialization'>, programs: StudyProgram[]) {
    const sp = findStudyProgram(po, programs)
    return sp ? fmtStudyProgram(sp) : (po.specialization ?? po.po)
  }

  /** Degrees, first examiners and assessment methods of an appointment, shown below its name. */
  export const examSubtitle = (
    entry: Pick<ExamEntry, 'modules' | 'po'>,
    methodLabels: string[],
    programs: StudyProgram[]
  ) =>
    [
      fmtDegrees(entry.po, programs),
      examExaminers(entry)
        .map((e) => e.label)
        .join(', '),
      methodLabels.join(', ') || 'Prüfungsform offen'
    ]
      .filter(Boolean)
      .join(' · ')
</script>

<script lang="ts">
  import { resolve } from '$app/paths'
  import { BookOpen, MapPin } from '@lucide/svelte'

  let {
    entry,
    studyPrograms,
    editing = false
  }: {
    entry: ExamEntry
    studyPrograms: StudyProgram[]
    /** Leaves out the rooms, which are edited next to the facts. */
    editing?: boolean
  } = $props()

  /** Partition criteria of the rooms; a single one is named once in the section label. */
  const criteria = $derived([...new Set(entry.rooms.flatMap((r) => r.partitionBy ?? []))])
  const partitioned = $derived(entry.rooms.some((r) => r.partitionValue))
</script>

{#snippet label(icon: typeof MapPin, text: string)}
  {@const Icon = icon}
  <span
    class="text-muted-foreground flex items-center gap-2 text-xs font-medium tracking-wide uppercase"
  >
    <Icon class="size-4" aria-hidden="true" />
    {text}
  </span>
{/snippet}

<div class="flex flex-col gap-2">
  {@render label(BookOpen, entry.modules.length === 1 ? 'Modul' : 'Module')}
  {#if entry.modules.length}
    <ul class="space-y-1 text-sm">
      {#each entry.modules as module (module.id)}
        <li>
          <a
            href={resolve('/modules/[id=uuid]', { id: module.id })}
            class="decoration-muted-foreground/50 hover:decoration-foreground focus-visible:ring-ring/50 rounded-sm underline underline-offset-4 outline-none focus-visible:ring-[3px]"
          >
            {module.title}
          </a>
          <span class="text-muted-foreground">
            · {module.abbrev} · {module.ects.toLocaleString('de-DE')} ECTS
          </span>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="text-sm">–</p>
  {/if}
</div>

{#if !editing}
  <div class="flex flex-col gap-3">
    {@render label(
      MapPin,
      criteria.length === 1
        ? `${entry.rooms.length === 1 ? 'Raum' : 'Räume'} nach ${criteria[0]}`
        : entry.rooms.length === 1
          ? 'Raum'
          : 'Räume'
    )}
    {#if entry.rooms.length}
      <!-- The participant range leads each row, so everyone finds their room at a glance. -->
      <ul class="grid gap-x-5 gap-y-4 {partitioned ? 'grid-cols-[auto_1fr]' : ''}">
        {#each entry.rooms as room (room.id)}
          <li class="col-span-full grid grid-cols-subgrid items-baseline">
            {#if partitioned}
              <span>
                <span class="text-base font-semibold tabular-nums">
                  {room.partitionValue ?? '–'}
                </span>
                {#if criteria.length > 1 && room.partitionBy}
                  <span class="text-muted-foreground block text-xs">{room.partitionBy}</span>
                {/if}
              </span>
            {/if}
            <span class="min-w-0 text-sm">
              <span class="font-medium">{room.abbrev}</span>
              <span class="text-muted-foreground">{room.label}</span>
              {#if room.invigilators.length}
                <span class="text-muted-foreground mt-0.5 block text-xs">
                  Aufsicht: {fmtList(
                    room.invigilators.map((i) =>
                      fmtPersonInitialFirst({ lastname: i.label, firstname: i.firstname ?? '' })
                    )
                  )}
                </span>
              {/if}
            </span>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="text-muted-foreground text-sm">Noch kein Raum zugeordnet</p>
    {/if}
  </div>
{/if}

<StudyProgramFacts pos={entry.po} {studyPrograms} />
