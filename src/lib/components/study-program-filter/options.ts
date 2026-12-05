import type { StudyProgram } from '../../schemas/study-program'
import type { StudyProgramFilterOption } from './types'
import { fmtStudyProgramName } from '#lib/formats.ts'

function searchKeywordsFor(sp: StudyProgram): string[] {
  const parts = [sp.deLabel, sp.abbreviation, sp.degree.deLabel, `PO${sp.po.version}`]
  if (sp.specialization) {
    parts.push(sp.specialization.deLabel)
  }
  return parts
}

export function toStudyProgramFilterOption(program: StudyProgram): StudyProgramFilterOption {
  return {
    id: program.specialization?.id ?? program.po.id,
    label: fmtStudyProgramName(program),
    studyProgram: program,
    searchKeywords: searchKeywordsFor(program)
  }
}
