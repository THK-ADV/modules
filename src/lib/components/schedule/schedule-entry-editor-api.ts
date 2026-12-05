import type { CalendarEvent, ScheduleEventProps } from '#lib/calendar/index.ts'
import type { RemoteQuery } from '$app/server'
import type {
  ScheduleEntryCreate,
  ScheduleEntryEdit,
  ScheduleEntryUpdateScope,
  SeriesOccurrence
} from '#lib/schemas/schedule.ts'
import {
  createDraftScheduleEntries,
  deleteDraftScheduleEntry,
  fetchDraftScheduleEntries,
  fetchDraftScheduleEntrySeriesOccurrences,
  updateDraftScheduleEntry,
  updateDraftScheduleEntrySeries
} from './schedule-draft.remote'
import {
  createLiveScheduleEntries,
  deleteLiveScheduleEntry,
  fetchLiveScheduleEntries,
  fetchLiveScheduleEntrySeriesOccurrences,
  updateLiveScheduleEntry,
  updateLiveScheduleEntrySeries
} from './schedule.remote'

export interface ScheduleEntryLoadOptions {
  start: number
  end: number
  bypassCache: boolean
}

export interface ScheduleEntryEditorApi {
  load: (options: ScheduleEntryLoadOptions) => RemoteQuery<CalendarEvent<ScheduleEventProps>[]>
  create: (entries: ScheduleEntryCreate[]) => Promise<CalendarEvent<ScheduleEventProps>[]>
  update: (
    entry: ScheduleEntryEdit,
    scope: ScheduleEntryUpdateScope
  ) => Promise<CalendarEvent<ScheduleEventProps>[]>
  delete: (id: string) => Promise<void>
  getSeries: (seriesId: string) => Promise<SeriesOccurrence[]>
}

export const liveScheduleEntryEditorApi: ScheduleEntryEditorApi = {
  load: fetchLiveScheduleEntries,
  async create(entries) {
    return await createLiveScheduleEntries(entries)
  },
  async update(entry, scope) {
    if (scope === 'series') {
      return await updateLiveScheduleEntrySeries(entry)
    }
    return [await updateLiveScheduleEntry(entry)]
  },
  async delete(id) {
    await deleteLiveScheduleEntry(id)
  },
  async getSeries(seriesId) {
    return await fetchLiveScheduleEntrySeriesOccurrences(seriesId)
  }
}

export function createDraftScheduleEntryEditorApi(draftId: string): ScheduleEntryEditorApi {
  return {
    load: (range) => fetchDraftScheduleEntries({ draftId, range }),
    async create(entries) {
      return await createDraftScheduleEntries({ draftId, entries })
    },
    async update(entry, scope) {
      if (scope === 'series') {
        return await updateDraftScheduleEntrySeries({ draftId, entry })
      }
      return [await updateDraftScheduleEntry({ draftId, entry })]
    },
    async delete(id) {
      await deleteDraftScheduleEntry({ draftId, id })
    },
    async getSeries(seriesId) {
      return await fetchDraftScheduleEntrySeriesOccurrences({ draftId, seriesId })
    }
  }
}
