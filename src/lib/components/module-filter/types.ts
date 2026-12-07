import { fmtCredits, fmtManagement } from '#lib/formats.ts'
import type { CourseOption } from '#lib/schemas/courses.ts'
import type { ModuleCore } from '#lib/schemas/module-options.ts'

/** Option of the module selects; courses reuse them without ECTS and with their modules as detail. */
export interface ModuleFilterOption {
  id: string
  label: string
  abbreviation: string
  ectsLabel?: string
  /** Secondary line: the module management of a module, the modules of a course. */
  detail: string
  /** Number of modules a course's `detail` names; absent for modules. */
  detailCount?: number
  searchText: string
}

function createSearchText(parts: string[]): string {
  return parts
    .map((part) => part.trim().toLocaleLowerCase('de-DE'))
    .filter((part) => part.length > 0)
    .join(' ')
}

function createDetail(parts: string[]): string {
  if (parts.length === 0) return ''

  const visible = parts.slice(0, 2)
  const overflow = parts.length - visible.length
  return overflow > 0 ? `${visible.join(', ')} +${overflow}` : visible.join(', ')
}

function toModuleFilterOption(module: ModuleCore): ModuleFilterOption {
  const managementPeople = module.moduleManagement.map(fmtManagement).filter(Boolean)

  return {
    id: module.id,
    label: module.title,
    abbreviation: module.abbreviation,
    ectsLabel: `${fmtCredits(module.ects)} ECTS`,
    detail: createDetail(managementPeople),
    searchText: createSearchText([module.title, module.abbreviation, ...managementPeople])
  }
}

export function createModuleFilterOptions(modules: ModuleCore[]): ModuleFilterOption[] {
  return modules.map(toModuleFilterOption)
}

/** Course options, searchable by name, abbreviation and the titles and abbreviations of their modules. */
export function createCourseFilterOptions(
  courses: CourseOption[],
  modules: ModuleCore[]
): ModuleFilterOption[] {
  const byId = new Map(modules.map((m) => [m.id, m]))
  return courses.map((course) => {
    const courseModules = course.modules.flatMap((id) => byId.get(id) ?? [])
    const titles = [...new Set(courseModules.map((m) => m.title))]
    // Module titles that all equal the course name add nothing
    const shown = titles.some((t) => t !== course.name)
    return {
      id: course.id,
      label: course.name,
      abbreviation: course.abbrev,
      detail: shown ? createDetail(titles) : '',
      detailCount: shown ? titles.length : 0,
      searchText: createSearchText([
        course.name,
        course.abbrev,
        ...titles,
        ...courseModules.map((m) => m.abbreviation)
      ])
    }
  })
}

/** A course with its module options, ordered by title, and the lowercase search text of its option. */
export type IndexedCourse = CourseOption & { moduleOptions: ModuleFilterOption[]; text: string }

/** Indexes the courses by id to resolve what schedule entries leave to their course. */
export function indexCourses(
  courses: CourseOption[],
  modules: ModuleFilterOption[],
  courseOptions: ModuleFilterOption[]
): ReadonlyMap<string, IndexedCourse> {
  const moduleById = new Map(modules.map((m) => [m.id, m]))
  const textById = new Map(courseOptions.map((c) => [c.id, c.searchText]))
  return new Map(
    courses.map((c) => [
      c.id,
      {
        ...c,
        moduleOptions: c.modules
          .flatMap((id) => moduleById.get(id) ?? [])
          .toSorted((a, b) => a.label.localeCompare(b.label, 'de')),
        text: textById.get(c.id) ?? ''
      }
    ])
  )
}
