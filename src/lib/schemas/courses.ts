import { z } from 'zod/v4'
import { schedulePoSchema } from './schedule'

export const coursePhases = ['first_half', 'second_half', 'full'] as const
export type CoursePhase = (typeof coursePhases)[number]
export const coursePhaseLabels: Record<CoursePhase, string> = {
  first_half: 'Erste Semesterhälfte',
  second_half: 'Zweite Semesterhälfte',
  full: 'Ganzes Semester'
}

const courseModuleSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  abbrev: z.string(),
  ects: z.number(),
  status: z.string(),
  moduleManagement: z.array(z.object({ id: z.string(), label: z.string() }))
})
export type CourseModule = z.infer<typeof courseModuleSchema>

/** A module to choose from with the number of courses it belongs to. */
export type CourseModuleOption = CourseModule & { courseCount: number }

export const managers = (m: CourseModule) => m.moduleManagement.map((p) => p.label).join(', ')

/** Course with its modules; `modules` may be empty after the last module was removed. */
export const courseSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  abbrev: z.string(),
  phase: z.enum(coursePhases),
  modules: z.array(courseModuleSchema)
})
export type Course = z.infer<typeof courseSchema>

/** All courses and the active modules with own courses that have none. */
export const coursesSchema = z.object({
  courses: z.array(courseSchema),
  modulesWithoutCourse: z.array(courseModuleSchema)
})

const line = (field: string) =>
  z
    .string()
    .trim()
    .min(1, `${field} darf nicht leer sein.`)
    .refine((text) => !/[\r\n]/.test(text), `${field} darf keine Zeilenumbrüche enthalten.`)

const courseFields = {
  name: line('Der Name'),
  abbrev: line('Das Kürzel'),
  phase: z.enum(coursePhases)
}

/** Name, abbreviation, phase and modules of a course to create or replace. */
export const courseWriteSchema = z.object({
  ...courseFields,
  modules: z.array(z.uuid()).min(1, 'Mindestens ein Modul auswählen.')
})
export type CourseWrite = z.infer<typeof courseWriteSchema>

/** Merges the sources into the target, which keeps its id and gets name, abbreviation and phase. */
export const courseMergeSchema = z.object({
  target: z.uuid(),
  sources: z.array(z.uuid()).min(1),
  ...courseFields
})

/**
 * A course to choose from in the calendar filter and the schedule entry dialogs. Module management
 * and teaching units are the union over its modules; schedule entries are filtered by them.
 */
export const courseOptionSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  abbrev: z.string(),
  modules: z.array(z.uuid()),
  moduleManagement: z.array(z.string()),
  teachingUnits: z.array(z.string())
})
export type CourseOption = z.infer<typeof courseOptionSchema>

/** Lecturers and POs a new schedule entry of the course starts with, over all its modules. */
export const courseDefaultsSchema = z.object({
  lecturers: z.array(z.string()),
  pos: z.array(schedulePoSchema)
})
