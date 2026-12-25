<script lang="ts" module>
  interface Line {
    value: string
    /** Path of a 24 px icon. */
    icon?: string
  }

  const CLOCK = 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z'
  const MAP_PIN =
    'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0zM15 11a3 3 0 11-6 0 3 3 0 016 0z'
  const USER = 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z'
  const BOOK =
    'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253'

  const list = (labels: string[]) => labels.sort().join(', ')
  const shortMinute = (minute: number) => fmtMinute(minute).replace(':00', '')

  /** The lines below the title. Up to 90 minutes there is only space for the rooms. */
  function linesOf(item: Item, compact: boolean): Line[] {
    const props = item.event.extendedProps
    if (!('raw' in props)) return []
    const long = item.end - item.start > 90 * 60_000
    const time = { value: timeText(item), icon: CLOCK }

    if (props.source === 'exam') {
      const rooms = props.raw.rooms.map(examRoomLabel).join(', ') || 'Raum offen'
      if (compact) return [{ value: rooms }]
      const lines = [{ value: rooms, icon: MAP_PIN }]
      if (!long) return lines
      const examiners = examExaminers(props.raw).map((examiner) => examiner.label)
      const modules = props.raw.modules.length ? examModuleAbbrevs(props.raw) : ''
      return [
        ...lines,
        time,
        { value: examiners.join(', '), icon: USER },
        { value: modules, icon: BOOK }
      ]
    }

    const { lecturer } = props.raw
    const rooms = { value: list(props.raw.rooms.map((room) => room.abbrev)), icon: MAP_PIN }
    if (compact) {
      if (!long || !isScheduleLike(props)) return [{ value: rooms.value }]
      return [
        { value: `${shortMinute(item.from)} - ${shortMinute(item.to)}` },
        { value: rooms.value },
        { value: list(lecturer.map((l) => (l.abbreviation ?? '').toUpperCase())) }
      ]
    }
    if (!long) return [rooms]
    return [
      time,
      rooms,
      { value: list(lecturer.map((l) => l.label)), icon: USER },
      { value: isScheduleLike(props) ? fmtCourseType(props.raw.courseType) : '', icon: BOOK }
    ]
  }
</script>

<script lang="ts">
  import { fmtCourseType } from '#lib/formats.ts'
  import { examExaminers, examModuleAbbrevs, examRoomLabel } from '#lib/schemas/exam-planning.ts'
  import { fmtMinute } from './dates.ts'
  import { timeText, type EventText } from './event-text.ts'
  import type { Item } from './layout.ts'
  import { isScheduleLike } from './types.ts'

  interface Props {
    item: Item
    text: EventText
    /** Short title and lines without icons. */
    compact: boolean
  }

  let { item, text, compact }: Props = $props()
</script>

<span class="title">{compact ? text.short : text.title}</span>
{#each linesOf(item, compact) as { value, icon }, i (i)}
  {#if value}
    <span class="line">
      {#if icon}
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg>
      {/if}
      <span class="truncate">{value}</span>
    </span>
  {/if}
{/each}

<style>
  .title {
    display: -webkit-box;
    flex-shrink: 0;
    margin-bottom: var(--title-margin, 0.25rem);
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: var(--title-lines, 2);
    line-clamp: var(--title-lines, 2);
    overflow-wrap: break-word;
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.25;
  }

  .line {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 0.375rem;
    color: rgb(255 255 255 / 0.8);
    line-height: 1rem;
  }

  svg {
    width: 0.875rem;
    height: 0.875rem;
    flex-shrink: 0;
    fill: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-width: 2;
  }
</style>
