import { browser } from '$app/env'
import {
  indexCourses,
  type IndexedCourse,
  type ModuleFilterOption
} from '#lib/components/module-filter/types.ts'
import { type StudyProgramFilterOption } from '#lib/components/study-program-filter/index.ts'
import { toStudyProgramFilterOption } from '#lib/components/study-program-filter/options.ts'
import type { FilterData } from '#lib/components/filter-option.svelte'
import type { StudyProgram } from '#lib/schemas/study-program.ts'
import { getShareList, type FilterShareParams } from '#lib/components/filter-share/index.ts'
import { uiStore } from './ui.svelte'
import {
  getArrayFromLocalStorage,
  getBooleanFromLocalStorage,
  setArrayToLocalStorage,
  setBooleanToLocalStorage
} from './local-storage'
import { getScheduleFilterOptions } from './filter-options.remote'
import { getModuleTypeOptions, getSemesterOptions } from './store.svelte'

type FilterType = 'sf' | 'spf'

export function createScheduleFilter(prefix: FilterType) {
  // Search
  let searchString = $state('')

  let showSemester = $state(true)
  let showSchedule = $state(true)
  let showCampus = $state(true)
  let showFaculty = $state(false)
  let showExams = $state(true)
  const showModuleManagementFilter = prefix === 'sf'

  // Filter options
  let teachingUnits: FilterData[] = $state.raw([])
  const courseTypes: FilterData[] = [
    { id: 'lecture', label: 'Vorlesung', badge: 'V' },
    { id: 'lab', label: 'Praktikum', badge: 'P' },
    { id: 'exercise', label: 'Übung', badge: 'Ü' },
    { id: 'seminar', label: 'Seminar', badge: 'S' },
    { id: 'tutorial', label: 'Tutorium', badge: 'T' }
  ]
  let modules: ModuleFilterOption[] = $state.raw([])
  let courses: ModuleFilterOption[] = $state.raw([])
  // Resolves what schedule entries leave to their course; built once per options load.
  let courseIndex: ReadonlyMap<string, IndexedCourse> = $state.raw(indexCourses([], [], []))
  let studyPrograms: StudyProgramFilterOption[] = $state.raw([])
  let studyProgramsWithSpecialization: StudyProgram[] = $state.raw([])
  const semesters = getSemesterOptions()
  let identities: FilterData[] = $state.raw([])
  let rooms: FilterData[] = $state.raw([])
  const moduleTypes = getModuleTypeOptions()
  // a retry refreshes, since the browser may still cache the earlier, incomplete result
  let retry = false

  // Selected options by the user
  let selectedTeachingUnits: string[] = $state([])
  let selectedCourseTypes: string[] = $state([])
  let selectedModules: string[] = $state([])
  let selectedCourses: string[] = $state([])
  let selectedStudyPrograms: string[] = $state([])
  let selectedSemesters: string[] = $state([])
  let selectedLecturers: string[] = $state([])
  let selectedModuleManagers: string[] = $state([])
  let selectedRooms: string[] = $state([])
  let selectedModuleTypes: string[] = $state([])

  // Fields an active filter needs but a source lacks, phrased to follow "<Quelle> haben …".
  // Campus and faculty events have none of the teaching fields; exams have no course, course type or module management.
  const eventsMissing = $derived(
    [
      selectedTeachingUnits.length > 0 && 'keine Lehreinheit',
      selectedSemesters.length > 0 && 'kein Fachsemester',
      selectedStudyPrograms.length > 0 && 'keinen Studiengang',
      selectedModules.length > 0 && 'kein Modul',
      selectedCourses.length > 0 && 'keine Veranstaltung',
      selectedModuleTypes.length > 0 && 'keine Modulart',
      selectedCourseTypes.length > 0 && 'keine Kursart',
      showModuleManagementFilter &&
        selectedModuleManagers.length > 0 &&
        'keine Modulverantwortlichen'
    ].filter((field) => field !== false)
  )
  const examsMissing = $derived(
    [
      selectedCourses.length > 0 && 'keine Veranstaltung',
      selectedCourseTypes.length > 0 && 'keine Kursart',
      showModuleManagementFilter &&
        selectedModuleManagers.length > 0 &&
        'keine Modulverantwortlichen'
    ].filter((field) => field !== false)
  )

  // A shared link shows its filters without overwriting the viewer's own in local storage.
  let shared = $state(false)

  function save(key: string, value: string[] | boolean) {
    if (shared) return
    if (typeof value === 'boolean') {
      setBooleanToLocalStorage(`${prefix}-${key}`, value)
    } else {
      setArrayToLocalStorage(`${prefix}-${key}`, value)
    }
  }

  function loadFromLocalStorage() {
    showSemester = getBooleanFromLocalStorage(`${prefix}-show-semester-plan`, true)
    showSchedule = getBooleanFromLocalStorage(`${prefix}-show-schedule`, true)
    showCampus = getBooleanFromLocalStorage(`${prefix}-show-campus`, true)
    showFaculty = getBooleanFromLocalStorage(`${prefix}-show-faculty`, false)
    showExams = getBooleanFromLocalStorage(`${prefix}-show-exams`, true)
    selectedTeachingUnits = getArrayFromLocalStorage(`${prefix}-selected-teaching-units`)
    selectedCourseTypes = getArrayFromLocalStorage(`${prefix}-selected-course-types`)
    selectedModules = getArrayFromLocalStorage(`${prefix}-selected-modules`)
    selectedCourses = getArrayFromLocalStorage(`${prefix}-selected-courses`)
    selectedStudyPrograms = getArrayFromLocalStorage(`${prefix}-selected-study-programs`)
    selectedSemesters = getArrayFromLocalStorage(`${prefix}-selected-semesters`)
    selectedLecturers = getArrayFromLocalStorage(`${prefix}-selected-lecturers`)
    selectedModuleManagers = showModuleManagementFilter
      ? getArrayFromLocalStorage(`${prefix}-selected-module-managers`)
      : []
    selectedRooms = getArrayFromLocalStorage(`${prefix}-selected-rooms`)
    selectedModuleTypes = getArrayFromLocalStorage(`${prefix}-selected-module-types`)
  }
  loadFromLocalStorage()

  function shareParams(): FilterShareParams {
    const sources = [
      showSemester && 'semester',
      showSchedule && 'schedule',
      showCampus && 'campus',
      showFaculty && 'faculty',
      showExams && 'exams'
    ].filter((source) => source !== false)
    return {
      q: searchString,
      tu: selectedTeachingUnits,
      sem: selectedSemesters,
      sp: selectedStudyPrograms,
      mod: selectedModules,
      co: selectedCourses,
      mt: selectedModuleTypes,
      ct: selectedCourseTypes,
      mm: selectedModuleManagers,
      lec: selectedLecturers,
      ro: selectedRooms,
      // `none` keeps "all sources off" apart from a link without sources, which keeps the viewer's own.
      src: sources.length > 0 ? sources : ['none'],
      ...uiStore.shareParams
    }
  }

  return {
    // Search
    get searchString() {
      return searchString
    },
    set searchString(value: string) {
      searchString = value
    },

    // Source toggles
    get showSemester() {
      return showSemester
    },
    set showSemester(value: boolean) {
      showSemester = value
      save('show-semester-plan', value)
    },
    get showSchedule() {
      return showSchedule
    },
    set showSchedule(value: boolean) {
      showSchedule = value
      save('show-schedule', value)
    },
    get showCampus() {
      return showCampus
    },
    set showCampus(value: boolean) {
      showCampus = value
      save('show-campus', value)
    },
    get showFaculty() {
      return showFaculty
    },
    set showFaculty(value: boolean) {
      showFaculty = value
      save('show-faculty', value)
    },
    get showExams() {
      return showExams
    },
    set showExams(value: boolean) {
      showExams = value
      save('show-exams', value)
    },

    // Filter options
    get teachingUnits() {
      return teachingUnits
    },
    get selectedTeachingUnits() {
      return selectedTeachingUnits
    },
    get courseTypes() {
      return courseTypes
    },
    get selectedCourseTypes() {
      return selectedCourseTypes
    },
    selectCourseType(id: string) {
      if (selectedCourseTypes.includes(id)) {
        selectedCourseTypes = selectedCourseTypes.filter((x) => x !== id)
      } else {
        selectedCourseTypes = [...selectedCourseTypes, id]
      }
      save('selected-course-types', selectedCourseTypes)
    },
    clearSelectedCourseTypes() {
      selectedCourseTypes = []
      save('selected-course-types', [])
    },
    selectTeachingUnit(id: string) {
      if (selectedTeachingUnits.includes(id)) {
        selectedTeachingUnits = selectedTeachingUnits.filter((x) => x !== id)
      } else {
        selectedTeachingUnits = [...selectedTeachingUnits, id]
      }
      save('selected-teaching-units', selectedTeachingUnits)
    },
    clearSelectedTeachingUnits() {
      selectedTeachingUnits = []
      save('selected-teaching-units', [])
    },
    get modules() {
      return modules
    },
    get selectedModules() {
      return selectedModules
    },
    selectModule(id: string) {
      if (selectedModules.includes(id)) {
        selectedModules = selectedModules.filter((x) => x !== id)
      } else {
        selectedModules = [...selectedModules, id]
      }
      save('selected-modules', selectedModules)
    },
    clearSelectedModules() {
      selectedModules = []
      save('selected-modules', [])
    },
    get courses() {
      return courses
    },
    get courseIndex() {
      return courseIndex
    },
    get selectedCourses() {
      return selectedCourses
    },
    selectCourse(id: string) {
      if (selectedCourses.includes(id)) {
        selectedCourses = selectedCourses.filter((x) => x !== id)
      } else {
        selectedCourses = [...selectedCourses, id]
      }
      save('selected-courses', selectedCourses)
    },
    clearSelectedCourses() {
      selectedCourses = []
      save('selected-courses', [])
    },
    get studyPrograms() {
      return studyPrograms
    },
    get selectedStudyPrograms() {
      return selectedStudyPrograms
    },
    selectStudyProgram(id: string) {
      if (selectedStudyPrograms.includes(id)) {
        selectedStudyPrograms = selectedStudyPrograms.filter((x) => x !== id)
      } else {
        selectedStudyPrograms = [...selectedStudyPrograms, id]
      }
      save('selected-study-programs', selectedStudyPrograms)
    },
    clearSelectedStudyPrograms() {
      selectedStudyPrograms = []
      save('selected-study-programs', [])
    },
    get semesters() {
      return semesters
    },
    get selectedSemesters() {
      return selectedSemesters
    },
    selectSemester(id: string) {
      if (selectedSemesters.includes(id)) {
        selectedSemesters = selectedSemesters.filter((x) => x !== id)
      } else {
        selectedSemesters = [...selectedSemesters, id]
      }
      save('selected-semesters', selectedSemesters)
    },
    clearSelectedSemesters() {
      selectedSemesters = []
      save('selected-semesters', [])
    },
    get identities() {
      return identities
    },
    get selectedLecturers() {
      return selectedLecturers
    },
    selectLecturer(id: string) {
      if (selectedLecturers.includes(id)) {
        selectedLecturers = selectedLecturers.filter((x) => x !== id)
      } else {
        selectedLecturers = [...selectedLecturers, id]
      }
      save('selected-lecturers', selectedLecturers)
    },
    clearSelectedLecturers() {
      selectedLecturers = []
      save('selected-lecturers', [])
    },
    get selectedModuleManagers() {
      return selectedModuleManagers
    },
    selectModuleManager(id: string) {
      if (!showModuleManagementFilter) return
      if (selectedModuleManagers.includes(id)) {
        selectedModuleManagers = selectedModuleManagers.filter((x) => x !== id)
      } else {
        selectedModuleManagers = [...selectedModuleManagers, id]
      }
      save('selected-module-managers', selectedModuleManagers)
    },
    clearSelectedModuleManagers() {
      if (!showModuleManagementFilter) return
      selectedModuleManagers = []
      save('selected-module-managers', [])
    },
    get showModuleManagementFilter() {
      return showModuleManagementFilter
    },
    get rooms() {
      return rooms
    },
    get selectedRooms() {
      return selectedRooms
    },
    selectRoom(id: string) {
      if (selectedRooms.includes(id)) {
        selectedRooms = selectedRooms.filter((x) => x !== id)
      } else {
        selectedRooms = [...selectedRooms, id]
      }
      save('selected-rooms', selectedRooms)
    },
    clearSelectedRooms() {
      selectedRooms = []
      save('selected-rooms', [])
    },
    get moduleTypes() {
      return moduleTypes
    },
    get selectedModuleTypes() {
      return selectedModuleTypes
    },
    selectModuleType(id: string) {
      if (selectedModuleTypes.includes(id)) {
        selectedModuleTypes = selectedModuleTypes.filter((x) => x !== id)
      } else {
        selectedModuleTypes = [...selectedModuleTypes, id]
      }
      save('selected-module-types', selectedModuleTypes)
    },
    clearSelectedModuleTypes() {
      selectedModuleTypes = []
      save('selected-module-types', [])
    },
    get studyProgramsWithSpecialization() {
      return studyProgramsWithSpecialization
    },
    /** Fields that active filters need but campus and faculty events lack. */
    get eventsMissing() {
      return eventsMissing
    },
    get eventsFilterable() {
      return eventsMissing.length === 0
    },
    /** Fields that active filters need but exams lack. */
    get examsMissing() {
      return examsMissing
    },
    get examsFilterable() {
      return examsMissing.length === 0
    },
    // Share
    get shared() {
      return shared
    },
    get shareParams() {
      return shareParams()
    },
    applyShare(params: URLSearchParams | null) {
      if (!params) {
        if (shared) {
          shared = false
          loadFromLocalStorage()
          searchString = ''
          uiStore.applyShare(null)
        }
        return
      }
      shared = true
      // Keeps the viewer's own sources when the link has none.
      loadFromLocalStorage()
      uiStore.applyShare(params)
      searchString = params.get('q')?.trim() ?? ''
      selectedTeachingUnits = getShareList(params, 'tu')
      selectedSemesters = getShareList(params, 'sem')
      selectedStudyPrograms = getShareList(params, 'sp')
      selectedModules = getShareList(params, 'mod')
      selectedCourses = getShareList(params, 'co')
      selectedModuleTypes = getShareList(params, 'mt')
      selectedCourseTypes = getShareList(params, 'ct')
      selectedModuleManagers = showModuleManagementFilter ? getShareList(params, 'mm') : []
      selectedLecturers = getShareList(params, 'lec')
      selectedRooms = getShareList(params, 'ro')
      if (params.has('src')) {
        const sources = getShareList(params, 'src')
        showSemester = sources.includes('semester')
        showSchedule = sources.includes('schedule')
        showCampus = sources.includes('campus')
        showFaculty = sources.includes('faculty')
        showExams = sources.includes('exams')
      }
    },

    // Reset
    clearSelections() {
      searchString = ''
      this.clearSelectedTeachingUnits()
      this.clearSelectedCourseTypes()
      this.clearSelectedModules()
      this.clearSelectedCourses()
      this.clearSelectedStudyPrograms()
      this.clearSelectedSemesters()
      this.clearSelectedLecturers()
      this.clearSelectedModuleManagers()
      this.clearSelectedRooms()
      this.clearSelectedModuleTypes()
    },

    /**
     * Loads the options in the page load, so they are ready on first use and hydrate from the
     * server render. The browser keeps complete options; on the server they stay request-local.
     */
    async init() {
      if (
        teachingUnits.length &&
        modules.length &&
        courses.length &&
        studyPrograms.length &&
        identities.length &&
        rooms.length
      ) {
        return
      }
      const query = getScheduleFilterOptions(prefix)
      if (retry) void query.refresh()
      retry = browser
      const options = await query.catch(() => null)
      if (!browser || !options) return
      teachingUnits = options.teachingUnits
      modules = options.modules
      courses = options.courses
      courseIndex = indexCourses(options.courseOptions, options.modules, options.courses)
      studyProgramsWithSpecialization = options.studyPrograms
      // Remove POs with specialization from UI filter
      studyPrograms = options.studyPrograms
        .filter((sp) => !sp.specialization)
        .map(toStudyProgramFilterOption)
      identities = options.identities
      rooms = options.rooms
    }
  }
}

export const scheduleFilter = createScheduleFilter('sf')
export const schedulePlanningFilter = createScheduleFilter('spf')
export type ScheduleFilter = typeof scheduleFilter
