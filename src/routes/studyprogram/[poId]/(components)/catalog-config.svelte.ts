import {
  GENERIC_MODULE_TYPE,
  type ModuleCatalogConfig,
  type ModuleCatalogConfigOptions,
  type ModuleCatalogModuleOption,
  type ModuleCatalogStudyPlan
} from '#lib/schemas/module-catalog.js'
import { SvelteMap, SvelteSet } from 'svelte/reactivity'

export interface GenericOccurrence {
  id: number
  semester: number
  count: number
}

export type GenericOccurrencePlan = 'default' | 'alternative'

export interface StudyPlanSectionDraft {
  id: number
  headline: string
  untilSemester: number
}

export function isGenericModule(module: ModuleCatalogModuleOption): boolean {
  return module.moduleType === GENERIC_MODULE_TYPE
}

export function earliestSemester(semesters: number[]): number | undefined {
  return semesters.length > 0 ? Math.min(...semesters) : undefined
}

/** Semester the study plan uses when no explicit selection is made (smallest recommendation). */
export function defaultSemester(module: ModuleCatalogModuleOption): number | undefined {
  return earliestSemester(module.recommendedSemesters)
}

/**
 * Holds the user decisions that deviate from the backend defaults. An untouched state
 * produces an empty `ModuleCatalogConfig`, which means "use the backend defaults".
 */
export class CatalogConfig {
  readonly options: ModuleCatalogConfigOptions

  studyPlanEnabled = $state(true)

  /** Modules removed from catalog and study plan. */
  readonly excludedModules = new SvelteSet<string>()
  /** Excluded elective options, keyed `${genericModuleId}|${optionModuleId}`. */
  readonly excludedElectiveOptions = new SvelteSet<string>()
  /** Explicit study-plan semester per (mandatory) module. */
  readonly semesterSelections = new SvelteMap<string, number>()
  /** Study-plan placements per generic module, replacing the default single occurrence. */
  readonly genericOccurrences = new SvelteMap<string, GenericOccurrence[]>()
  /** Part-time study-plan placements per generic module. */
  readonly alternativeGenericOccurrences = new SvelteMap<string, GenericOccurrence[]>()
  /** Part-time ECTS split across semesters, keyed by non-generic module ID. */
  readonly alternativeModuleDistributions = new SvelteMap<string, number[]>()
  /** Manual study-plan sections (only allowed for POs without specializations). */
  sections = $state<StudyPlanSectionDraft[]>([])

  /** Modules the backend excludes by default; the config cannot re-include them. */
  readonly #defaultExcluded: ReadonlySet<string>

  #nextSectionId = 0
  #nextOccurrenceId = 0

  constructor(options: ModuleCatalogConfigOptions) {
    this.options = options
    this.#defaultExcluded = new SvelteSet(
      options.modules.filter((module) => !module.defaultIncluded).map((module) => module.id)
    )
    for (const moduleId of this.#defaultExcluded) {
      this.excludedModules.add(moduleId)
    }
  }

  // --- module selection ---

  isModuleExcluded(moduleId: string): boolean {
    return this.excludedModules.has(moduleId)
  }

  isModuleExcludedByDefault(moduleId: string): boolean {
    return this.#defaultExcluded.has(moduleId)
  }

  setModuleIncluded(moduleId: string, included: boolean) {
    if (this.#defaultExcluded.has(moduleId)) {
      return
    }
    if (included) {
      this.excludedModules.delete(moduleId)
    } else {
      this.excludedModules.add(moduleId)
      // the backend rejects study-plan overrides that reference excluded modules
      this.semesterSelections.delete(moduleId)
      this.genericOccurrences.delete(moduleId)
      this.alternativeGenericOccurrences.delete(moduleId)
      this.alternativeModuleDistributions.delete(moduleId)
    }
  }

  // --- elective options ---

  #electiveKey(genericModuleId: string, optionModuleId: string): string {
    return `${genericModuleId}|${optionModuleId}`
  }

  isElectiveOptionIncluded(genericModuleId: string, optionModuleId: string): boolean {
    return !this.excludedElectiveOptions.has(this.#electiveKey(genericModuleId, optionModuleId))
  }

  setElectiveOptionIncluded(genericModuleId: string, optionModuleId: string, included: boolean) {
    const key = this.#electiveKey(genericModuleId, optionModuleId)
    if (included) {
      this.excludedElectiveOptions.delete(key)
    } else {
      this.excludedElectiveOptions.add(key)
    }
  }

  /** Elective exclusions that still have an effect (neither side is globally excluded). */
  get effectiveElectiveExclusions(): { genericModuleId: string; optionModuleId: string }[] {
    const result: { genericModuleId: string; optionModuleId: string }[] = []
    for (const key of this.excludedElectiveOptions) {
      const [genericModuleId, optionModuleId] = key.split('|')
      if (this.excludedModules.has(genericModuleId) || this.excludedModules.has(optionModuleId)) {
        continue
      }
      result.push({ genericModuleId, optionModuleId })
    }
    return result
  }

  // --- study plan: semester selections ---

  selectedSemester(moduleId: string): number | undefined {
    return this.semesterSelections.get(moduleId)
  }

  setSelectedSemester(moduleId: string, semester: number | undefined) {
    if (semester === undefined) {
      this.semesterSelections.delete(moduleId)
    } else {
      this.semesterSelections.set(moduleId, semester)
    }
  }

  // --- study plan: generic occurrences ---

  semestersOf(module: ModuleCatalogModuleOption, plan: GenericOccurrencePlan): number[] {
    return plan === 'alternative'
      ? module.recommendedSemestersPartTime
      : module.recommendedSemesters
  }

  #occurrenceMap(plan: GenericOccurrencePlan) {
    return plan === 'alternative' ? this.alternativeGenericOccurrences : this.genericOccurrences
  }

  occurrencesOf(moduleId: string, plan: GenericOccurrencePlan = 'default'): GenericOccurrence[] {
    return this.#occurrenceMap(plan).get(moduleId) ?? []
  }

  addOccurrence(module: ModuleCatalogModuleOption, plan: GenericOccurrencePlan = 'default') {
    const semester = earliestSemester(this.semestersOf(module, plan))
    if (semester === undefined) {
      return
    }
    const map = this.#occurrenceMap(plan)
    map.set(module.id, [
      ...this.occurrencesOf(module.id, plan),
      { id: this.#nextOccurrenceId++, semester, count: 1 }
    ])
  }

  updateOccurrence(
    moduleId: string,
    id: number,
    patch: Partial<Omit<GenericOccurrence, 'id'>>,
    plan: GenericOccurrencePlan = 'default'
  ) {
    this.#occurrenceMap(plan).set(
      moduleId,
      this.occurrencesOf(moduleId, plan).map((occurrence) =>
        occurrence.id === id ? { ...occurrence, ...patch } : occurrence
      )
    )
  }

  removeOccurrence(moduleId: string, id: number, plan: GenericOccurrencePlan = 'default') {
    const next = this.occurrencesOf(moduleId, plan).filter((occurrence) => occurrence.id !== id)
    const map = this.#occurrenceMap(plan)
    if (next.length === 0) {
      map.delete(moduleId)
    } else {
      map.set(moduleId, next)
    }
  }

  // --- study plan: part-time module distributions ---

  distributionsOf(moduleId: string): number[] {
    return this.alternativeModuleDistributions.get(moduleId) ?? []
  }

  addDistribution(moduleId: string) {
    const module = this.options.modules.find((item) => item.id === moduleId)
    const semester = module && earliestSemester(module.recommendedSemestersPartTime)
    if (semester !== undefined) {
      this.alternativeModuleDistributions.set(moduleId, [semester, semester + 1])
    }
  }

  removeDistribution(moduleId: string) {
    this.alternativeModuleDistributions.delete(moduleId)
  }

  addDistributionSemester(moduleId: string) {
    const current = this.distributionsOf(moduleId)
    this.alternativeModuleDistributions.set(moduleId, [...current, Math.max(...current) + 1])
  }

  updateDistributionSemester(moduleId: string, index: number, raw: number) {
    const current = this.distributionsOf(moduleId)
    const semester = Math.max(1, Math.trunc(raw) || current[index] || 1)
    if (current.some((value, i) => i !== index && value === semester)) {
      return
    }
    const next = [...current]
    next[index] = semester
    this.alternativeModuleDistributions.set(moduleId, next)
  }

  removeDistributionSemester(moduleId: string, index: number) {
    this.alternativeModuleDistributions.set(
      moduleId,
      this.distributionsOf(moduleId).filter((_, i) => i !== index)
    )
  }

  // --- study plan: sections ---

  addSection() {
    this.sections.push({ id: this.#nextSectionId++, headline: '', untilSemester: 1 })
  }

  removeSection(id: number) {
    this.sections = this.sections.filter((section) => section.id !== id)
  }

  get completeSections(): StudyPlanSectionDraft[] {
    return this.sections.filter((section) => section.headline.trim().length > 0)
  }

  // --- deviations ---

  get includedModuleCount(): number {
    return this.options.modules.length - this.excludedModules.size
  }

  get excludedModuleCount(): number {
    let count = 0
    for (const moduleId of this.excludedModules) {
      if (!this.#defaultExcluded.has(moduleId)) {
        count += 1
      }
    }
    return count
  }

  get electiveExclusionCount(): number {
    return this.effectiveElectiveExclusions.length
  }

  get semesterOverrideCount(): number {
    return this.studyPlanEnabled ? this.semesterSelections.size : 0
  }

  get occurrenceOverrideCount(): number {
    if (!this.studyPlanEnabled) return 0
    let count = 0
    for (const occurrences of this.genericOccurrences.values()) {
      count += occurrences.length
    }
    for (const occurrences of this.alternativeGenericOccurrences.values()) {
      count += occurrences.length
    }
    return count
  }

  get distributionOverrideCount(): number {
    return this.studyPlanEnabled ? this.alternativeModuleDistributions.size : 0
  }

  get sectionCount(): number {
    return this.studyPlanEnabled ? this.completeSections.length : 0
  }

  get mandatoryTabDeviationCount(): number {
    return this.excludedModuleCount + this.semesterOverrideCount
  }

  get electivesTabDeviationCount(): number {
    return this.electiveExclusionCount
  }

  get studyPlanTabDeviationCount(): number {
    if (!this.studyPlanEnabled) return 1
    return this.occurrenceOverrideCount + this.distributionOverrideCount + this.sectionCount
  }

  get deviationCount(): number {
    return (
      this.excludedModuleCount +
      this.electiveExclusionCount +
      this.semesterOverrideCount +
      this.studyPlanTabDeviationCount
    )
  }

  get isDefault(): boolean {
    return this.deviationCount === 0
  }

  // --- resets ---

  resetModules() {
    this.excludedModules.clear()
    for (const moduleId of this.#defaultExcluded) {
      this.excludedModules.add(moduleId)
    }
  }

  resetElectiveOptions() {
    this.excludedElectiveOptions.clear()
  }

  resetSemesterSelections() {
    this.semesterSelections.clear()
  }

  resetOccurrences() {
    this.genericOccurrences.clear()
    this.alternativeGenericOccurrences.clear()
  }

  resetModuleDistributions() {
    this.alternativeModuleDistributions.clear()
  }

  resetSections() {
    this.sections = []
  }

  resetAll() {
    this.studyPlanEnabled = true
    this.resetModules()
    this.resetElectiveOptions()
    this.resetSemesterSelections()
    this.resetOccurrences()
    this.resetModuleDistributions()
    this.resetSections()
  }

  // --- config assembly ---

  buildConfig(): ModuleCatalogConfig {
    const semesterSelections: ModuleCatalogStudyPlan['semesterSelections'] = []
    for (const [moduleId, selectedSemester] of this.semesterSelections) {
      if (!this.excludedModules.has(moduleId)) {
        semesterSelections.push({ moduleId, selectedSemester })
      }
    }

    const collectOccurrences = (map: SvelteMap<string, GenericOccurrence[]>) => {
      const result: ModuleCatalogStudyPlan['genericModuleOccurrences'] = []
      for (const [moduleId, occurrences] of map) {
        if (this.excludedModules.has(moduleId)) {
          continue
        }
        for (const { semester, count } of occurrences) {
          result.push({ moduleId, semester, count })
        }
      }
      return result
    }

    const excludedElectiveOptions = this.effectiveElectiveExclusions
    const excludedElectiveOptionKeys = new SvelteSet(
      excludedElectiveOptions.map(({ genericModuleId, optionModuleId }) =>
        this.#electiveKey(genericModuleId, optionModuleId)
      )
    )
    // Send relationships for excluded generic modules, otherwise the backend renders orphaned options.
    for (const group of this.options.genericElectiveGroups) {
      if (!this.excludedModules.has(group.genericModuleId)) {
        continue
      }
      for (const candidate of group.optionCandidates) {
        if (this.excludedModules.has(candidate.moduleId)) {
          continue
        }
        const key = this.#electiveKey(group.genericModuleId, candidate.moduleId)
        if (excludedElectiveOptionKeys.has(key)) {
          continue
        }
        excludedElectiveOptions.push({
          genericModuleId: group.genericModuleId,
          optionModuleId: candidate.moduleId
        })
        excludedElectiveOptionKeys.add(key)
      }
    }

    return {
      moduleSelection: {
        // exclusions the backend applies by default are not part of the config
        excludedModuleIds: [...this.excludedModules].filter(
          (moduleId) => !this.#defaultExcluded.has(moduleId)
        ),
        excludedElectiveOptions
      },
      studyPlan: this.studyPlanEnabled
        ? {
            sections: this.completeSections.map(({ untilSemester, headline }) => ({
              untilSemester,
              headline: headline.trim()
            })),
            semesterSelections,
            genericModuleOccurrences: collectOccurrences(this.genericOccurrences),
            alternative: {
              genericModuleOccurrences: collectOccurrences(this.alternativeGenericOccurrences),
              moduleDistributions: [...this.alternativeModuleDistributions]
                .filter(([moduleId]) => !this.excludedModules.has(moduleId))
                .map(([moduleId, semesters]) => ({ moduleId, semesters }))
            }
          }
        : null
    }
  }
}
