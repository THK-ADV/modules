<script lang="ts" module>
  import type { PO } from '#lib/schemas/schedule.ts'
  import type { StudyProgram } from '#lib/schemas/study-program.ts'
  import { fmtStudyProgramName } from '#lib/formats.ts'

  type POKey = Pick<PO, 'po' | 'specialization'>

  export const findStudyProgram = (po: POKey, programs: StudyProgram[]) =>
    programs.find(
      (sp) => sp.po.id === po.po && (sp.specialization?.id ?? null) === po.specialization
    )

  /** Degrees of the study programs, e.g. "B.Eng., B.Sc.". */
  export const fmtDegrees = (pos: POKey[], programs: StudyProgram[]) =>
    [...new Set(pos.flatMap((po) => findStudyProgram(po, programs)?.degree.deLabel ?? []))]
      .toSorted()
      .join(', ')
</script>

<script lang="ts">
  import StudyProgramRow from '#lib/components/study-program-row.svelte'
  import { GraduationCap } from '@lucide/svelte'

  let {
    pos,
    studyPrograms,
    showMandatory = false
  }: {
    pos: (POKey & Pick<PO, 'mandatory'>)[]
    studyPrograms: StudyProgram[]
    /** Splits each study program into mandatory and elective and names which one it is. */
    showMandatory?: boolean
  } = $props()

  /** Study programs with their PO versions, as in the module details; the degree is in the subtitle. */
  const rows = $derived.by(() => {
    type Row = { key: string; label: string; mandatory: boolean; versions: Set<number> }
    // eslint-disable-next-line svelte/prefer-svelte-reactivity -- local to the derivation
    const groups = new Map<string, Row>()
    for (const po of pos) {
      const sp = findStudyProgram(po, studyPrograms)
      const label = sp ? fmtStudyProgramName(sp) : (po.specialization ?? po.po)
      const key = `${sp?.degree.id}|${label}${showMandatory ? `|${po.mandatory}` : ''}`
      const group = groups.get(key) ?? { key, label, mandatory: po.mandatory, versions: new Set() }
      if (sp) group.versions.add(sp.po.version)
      groups.set(key, group)
    }
    return [...groups.values()]
      .map((g) => ({ ...g, versions: [...g.versions].toSorted((a, b) => a - b) }))
      .toSorted((a, b) => a.label.localeCompare(b.label, 'de') || +b.mandatory - +a.mandatory)
  })
</script>

{#if rows.length}
  <div class="flex flex-col gap-2">
    <span
      class="text-muted-foreground flex items-center gap-2 text-xs font-medium tracking-wide uppercase"
    >
      <GraduationCap class="size-4" aria-hidden="true" />
      Studiengänge
    </span>
    <ul class="space-y-1.5 text-sm">
      {#each rows as row (row.key)}
        <StudyProgramRow
          label={row.label}
          versions={row.versions}
          trailing={showMandatory ? (row.mandatory ? 'Pflichtmodul' : 'Wahlmodul') : undefined}
        />
      {/each}
    </ul>
  </div>
{/if}
