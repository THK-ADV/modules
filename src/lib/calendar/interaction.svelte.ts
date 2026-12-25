import { isSameScheduleDate } from '#lib/schemas/schedule.ts'
import { createContext } from 'svelte'
import { SvelteMap } from 'svelte/reactivity'
import { dateOf, isoOf } from './dates.ts'
import { DAY_END, DAY_START, topOf, toItem, type Item } from './layout.ts'
import type {
  CalendarEvent,
  DateSelectInfo,
  EventCopyInfo,
  EventDropInfo,
  EventResizeInfo,
  EventSource
} from './types.ts'

/** Minutes. */
const SNAP = 15
/** Pixels the pointer has to move before a gesture starts. */
const DRAG_DISTANCE = 5
const SELECT_DISTANCE = 15
/** Milliseconds a finger has to rest, within so many pixels. */
const LONG_PRESS = 1000
const PRESS_SLOP = 10
/** Height in px of the strips that resize an event, the last one outside of it. */
const RESIZE_REACH = 8
const TOUCH_RESIZE_REACH = 24
const TOUCH_RESIZE_MARGIN = 16
/** Distance from an edge in px at which scrolling starts, and its highest speed in px per second. */
const SCROLL_REACH = 50
const SCROLL_SPEED = 300

/** `minute` is null for a whole day: a cell of the month or of the all-day row. */
interface Hit {
  day: number
  minute: number | null
}

type DraggedEvent = Omit<CalendarEvent, 'start' | 'end'>

/** For what has no entry: only its times, title and color are shown. */
const NO_ENTRY: DraggedEvent = { id: '', title: '', extendedProps: { source: 'holiday' } }

interface Preview {
  item: Item
  mode: 'move' | 'copy' | 'resize' | 'external' | 'select'
}

/** What the pointer went down on. */
interface Grabbed {
  /** `start` and `end` resize. */
  kind: 'move' | 'start' | 'end' | 'external' | 'select'
  event: DraggedEvent
  item?: Item
  /** Element dragged into the calendar. */
  source?: HTMLElement
  from: Hit | null
}

interface Gesture extends Grabbed {
  pointerId: number
  touch: boolean
  startX: number
  startY: number
  x: number
  y: number
  /** Scrolling starts only towards an edge that the pointer has moved to. */
  up: boolean
  down: boolean
  /** Whether it has gone the distance; a finger that only presses changes nothing. */
  moved: boolean
  /** Runs until a finger has pressed long enough. */
  longPress?: ReturnType<typeof setTimeout>
  active: boolean
  copy: boolean
  hit: Hit | null
  stop: AbortController
}

interface Scroller {
  element: Element
  rect: DOMRect
}

interface Geometry {
  cells: { rect: DOMRect; day: number; slots: boolean }[]
  /** Sticky headings, which cover cells after scrolling. */
  headings: DOMRect[]
  /** Around the cells, from the inside out and without the page. */
  scrollers: Scroller[]
  page: Scroller
}

export interface InteractionOptions {
  /** Selecting, moving, copying and resizing are possible only with their callback. */
  onDateSelect?: (info: DateSelectInfo) => void
  onEventDrop?: (info: EventDropInfo) => void
  /** Moving with Alt, or with Ctrl except on Apple devices. */
  onEventCopy?: (info: EventCopyInfo) => void
  onEventResize?: (info: EventResizeInfo) => void
  /**
   * An element made `draggable` was dropped. `dateStr` is the day without time for all-day drops. Nothing is
   * added to the calendar by itself.
   */
  onExternalDrop?: (info: {
    date: Date
    dateStr: string
    allDay: boolean
    draggedEl: HTMLElement
  }) => void
  /** Sources whose events can be moved, copied and resized. */
  editableSource?: EventSource | EventSource[]
}

/** The grids and events of a calendar reach its controller through the context. */
export const [getInteraction, setInteraction] = createContext<Interaction>()

/** All calendars and external sources share the gesture, as there is one pointer. */
let gesture: Gesture | null = null
/** The calendar that takes external drops. */
let dropTarget: Interaction | undefined

const isApple = () => /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent)
const contains = (rect: DOMRect, x: number, y: number) =>
  x >= rect.left && x < rect.right && y >= rect.top && y < rect.bottom
const isSame = (a: Hit | null, b: Hit | null) => a?.day === b?.day && a?.minute === b?.minute

/** Wall-clock minute of the quarter hour at `y` in a day column; events may extend below its end. */
function minuteAt(y: number, column: DOMRect) {
  const quarter = Math.floor((y - column.top) / topOf(DAY_START + SNAP))
  return Math.min(Math.max(DAY_START + quarter * SNAP, DAY_START), DAY_END - SNAP)
}

/** Which end of an event a pointer at `y` resizes. Its middle third always moves it. */
function edgeAt(element: HTMLElement, y: number, reach: number) {
  const { top, bottom, height } = element.getBoundingClientRect()
  const limit = Math.min(reach, height / 3)
  const ends = element.dataset.resize ?? ''
  if (y < top + limit && ends.includes('start')) return 'start'
  if (y >= bottom - limit && ends.includes('end')) return 'end'
}

/** New times of a gesture, or null where it is not possible. */
function timesAt({ kind, item, from }: Gesture, { day, minute }: Hit) {
  if (kind === 'external') {
    if (minute === null) return { start: dateOf(day), end: dateOf(day + 1) }
    return { start: dateOf(day, minute), end: dateOf(day, minute + 60) }
  }
  // Between the times and the all-day row.
  if (!from || (from.minute === null) !== (minute === null)) return null
  if (!item) {
    const quarters = [from, { day, minute }].map((hit) => hit.day * 1440 + (hit.minute ?? 0))
    return {
      start: dateOf(0, Math.min(...quarters)),
      end: dateOf(0, Math.max(...quarters) + SNAP)
    }
  }
  // Wall-clock times, so that an event keeps its hours when the clock changes in between.
  const days = day - from.day
  const minutes = (minute ?? 0) - (from.minute ?? 0)
  const { firstDay, lastDay } = item
  const start =
    kind === 'end' ? dateOf(firstDay, item.from) : dateOf(firstDay + days, item.from + minutes)
  const end =
    kind === 'start' ? dateOf(lastDay, item.to) : dateOf(lastDay + days, item.to + minutes)
  // The backend takes no entries across midnight in Berlin.
  return start < end && isSameScheduleDate(start, end) ? { start, end } : null
}

function keepFromScrolling(event: Event) {
  if (gesture && !gesture.longPress && event.cancelable) event.preventDefault()
}

/** Listens for the start of gestures on an element, and keeps the browser from taking over a running one. */
function listen(element: HTMLElement, grab: (event: PointerEvent) => void) {
  const stop = new AbortController()
  const { signal } = stop
  element.addEventListener('pointerdown', grab, { signal })
  // Has to be there before the touch starts, otherwise Safari scrolls.
  element.addEventListener('touchmove', keepFromScrolling, { signal, passive: false })
  element.addEventListener('contextmenu', (event) => gesture && event.preventDefault(), { signal })
  return () => stop.abort()
}

/** Releasing the pointer after a drag clicks what is there. */
function swallowClick() {
  const stop = new AbortController()
  const options = { capture: true, signal: stop.signal }
  addEventListener('pointerdown', () => stop.abort(), options)
  addEventListener(
    'click',
    (event) => {
      stop.abort()
      // Pressing a key clicks without detail.
      if (!event.detail) return
      event.preventDefault()
      event.stopPropagation()
    },
    options
  )
}

/**
 * Attachment for a list. The elements in it that match `selector` can be dragged into the calendar with
 * `onExternalDrop`, where they show as one hour.
 */
export function draggable(
  selector: string,
  describe: (element: HTMLElement) => { title: string; backgroundColor: string }
) {
  return (list: HTMLElement) =>
    listen(list, (event) => {
      const source = (event.target as Element).closest<HTMLElement>(selector)
      if (source) dropTarget?.grabExternal(event, source, describe(source))
    })
}

/**
 * Pointer gestures of a calendar: moving, copying, resizing, selecting and external drops. The grids mark
 * days with `data-day`, those with times also with `data-slots`, and events with `data-key` and the ends
 * to resize in `data-resize`, and sticky headings with `data-heading`.
 */
export class Interaction {
  /** Changes with its times only, not with every move of the pointer. */
  preview = $state.raw<Preview | null>(null)
  /** Follows the pointer while the dragged event has no place in the calendar. */
  ghost = $state.raw<{ x: number; y: number; event: DraggedEvent } | null>(null)
  cursor = $state<'grabbing' | 'copy' | 'ns-resize' | 'not-allowed'>()
  dragging = $state(false)
  /** Whether the current or last press became a gesture, so that it must not page as well. */
  consumed = false

  #draggedKey = $state<string>()
  /** The event that got handles by a long press. */
  #activeKey = $state<string>()
  /** Dropped events by key, shown at their new times until the parent has saved or dismissed them. */
  readonly #pending = new SvelteMap<string, { from: Item; to: Item }>()
  readonly #replaced = $derived(this.preview !== null && this.preview.mode !== 'copy')

  readonly #options: () => InteractionOptions
  readonly #items: () => Item[]
  #root: HTMLElement | undefined
  /** Read once and again after scrolling. */
  #geometry: Geometry | undefined
  #frame = 0
  #lastFrame = 0
  #scrolled = 0

  /** Reads the current options and items when it needs them. */
  constructor(options: () => InteractionOptions, items: () => Item[]) {
    this.#items = items
    this.#options = options
  }

  /** Attachment for the element around the grids. */
  readonly root = (root: HTMLElement) => {
    this.#root = root
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- a registration, not a closure
    dropTarget = this
    const stop = new AbortController()
    const options = { capture: true, signal: stop.signal }
    addEventListener(
      'pointerdown',
      () => {
        if (gesture) return
        this.consumed = false
        // A selected range stays until the next click.
        this.preview = null
      },
      options
    )
    addEventListener('pointerup', this.#deactivate, options)
    const unlisten = this.source(root)
    return () => {
      unlisten()
      stop.abort()
      this.#end()
      if (dropTarget === this) dropTarget = undefined
    }
  }

  /** Attachment for events of the calendar outside of the root, i.e. in a popover. */
  readonly source = (element: HTMLElement) => listen(element, this.#grab)

  /** The items with the dropped ones at their new times, unless they have arrived with other times. */
  apply(items: Item[]): Item[] {
    if (!this.#pending.size) return items
    return items.map((item) => {
      const { from, to } = this.#pending.get(item.key) ?? {}
      return to && from?.start === item.start && from.end === item.end ? to : item
    })
  }

  /** Look of an event: under its own preview, next to it, or with handles. */
  stateOf(key: string): 'replaced' | 'faded' | 'active' | undefined {
    if (key === this.#draggedKey) return this.#replaced ? 'replaced' : 'faded'
    return key === this.#activeKey ? 'active' : undefined
  }

  #isEditable({ event }: Item) {
    const editable = this.#options().editableSource ?? 'schedule'
    const { source } = event.extendedProps
    return Array.isArray(editable) ? editable.includes(source) : editable === source
  }

  isMovable(item: Item) {
    const { onEventDrop, onEventCopy } = this.#options()
    return Boolean(onEventDrop ?? onEventCopy) && this.#isEditable(item)
  }

  isResizable(item: Item) {
    return Boolean(this.#options().onEventResize) && this.#isEditable(item)
  }

  // Start

  readonly #grab = (event: PointerEvent) => {
    const { clientX: x, clientY: y } = event
    const target = event.target as Element
    const touch = event.pointerType === 'touch'
    // A finger may also hit the handles from just outside, as short events have little space for them.
    const active = touch ? this.#activeAt(x, y) : undefined
    const activeEdge = active && edgeAt(active, y, TOUCH_RESIZE_REACH)
    const element = activeEdge ? active : target.closest<HTMLElement>('[data-key]')
    const edge = activeEdge ?? (element && !touch ? edgeAt(element, y, RESIZE_REACH) : undefined)

    const cell = (element ?? target).closest<HTMLElement>('[data-day]')
    const column = cell?.dataset.slots === undefined ? undefined : cell.getBoundingClientRect()
    let from: Hit | null = cell && {
      day: Number(cell.dataset.day),
      minute: column ? minuteAt(y, column) : null
    }
    if (!element) {
      if (!column || !this.#options().onDateSelect) return
      this.#begin(event, { kind: 'select', event: NO_ENTRY, from })
      return
    }
    const item = this.#items().find(({ key }) => key === element.dataset.key)
    if (!item || this.#pending.has(item.key) || (!edge && !this.isMovable(item))) return
    // The bars of a row lie above its cells, not in them.
    from ??= this.#hitAt(x, y)
    this.#begin(
      event,
      { kind: edge ?? 'move', event: item.event, item, from },
      item.key === this.#activeKey
    )
  }

  grabExternal(
    event: PointerEvent,
    source: HTMLElement,
    shown: { title: string; backgroundColor: string }
  ) {
    if (!this.#options().onExternalDrop) return
    this.#begin(event, { kind: 'external', event: { ...NO_ENTRY, ...shown }, source, from: null })
  }

  /** Waits for the pointer to move, and for a finger to press long before that unless `pressed`. */
  #begin(event: PointerEvent, grabbed: Grabbed, pressed = false) {
    // With the control key, Apple devices open the context menu.
    if (gesture || !event.isPrimary || event.button !== 0 || (event.ctrlKey && isApple())) return
    const { clientX: x, clientY: y, pointerId } = event
    const touch = event.pointerType === 'touch'
    const stop = new AbortController()
    gesture = {
      ...grabbed,
      pointerId,
      touch,
      startX: x,
      startY: y,
      x,
      y,
      up: false,
      down: false,
      moved: false,
      longPress: touch && !pressed ? setTimeout(() => this.#activate(), LONG_PRESS) : undefined,
      active: false,
      copy: this.#isCopy(event),
      hit: null,
      stop
    }
    const { signal } = stop
    addEventListener('pointermove', this.#move, { signal })
    addEventListener('pointerup', this.#drop, { signal })
    addEventListener('pointercancel', this.#cancel, { signal })
    addEventListener('blur', () => this.#end(), { signal })
    addEventListener('keydown', this.#key, { signal, capture: true })
    addEventListener('keyup', this.#key, { signal, capture: true })
    addEventListener('scroll', this.#invalidate, { signal, capture: true, passive: true })
    // Touch events go to the element where they started, even once it is removed, and bubble no further.
    event.target!.addEventListener('touchmove', keepFromScrolling, { signal, passive: false })
  }

  #activate() {
    const g = gesture!
    g.active = true
    g.longPress = undefined
    this.consumed = true
    this.dragging = true
    this.preview = null
    this.#draggedKey = g.item?.key
    this.#activeKey = g.touch ? g.item?.key : undefined
    // From now on the pointer reaches the root everywhere and shows its cursor.
    this.#root!.setPointerCapture(g.pointerId)
    const observer = new ResizeObserver(this.#invalidate)
    observer.observe(this.#root!)
    g.stop.signal.addEventListener('abort', () => observer.disconnect())
    this.#invalidate()
  }

  // While it runs

  readonly #move = (event: PointerEvent) => {
    const g = gesture!
    if (event.pointerId !== g.pointerId) return
    // The button was released where the browser did not see it.
    if (!g.touch && !(event.buttons & 1)) return this.#end()
    this.#track(event)
    if (g.active) this.#schedule()
    else if (!g.longPress) {
      if (g.moved) this.#activate()
    } else if (Math.hypot(g.x - g.startX, g.y - g.startY) > PRESS_SLOP) this.#end()
  }

  #track(event: PointerEvent) {
    const g = gesture!
    g.up ||= event.clientY < g.y
    g.down ||= event.clientY > g.y
    g.x = event.clientX
    g.y = event.clientY
    g.copy = this.#isCopy(event)
    const distance = g.kind === 'select' ? SELECT_DISTANCE : DRAG_DISTANCE
    g.moved ||= Math.hypot(g.x - g.startX, g.y - g.startY) >= distance
  }

  #isCopy(event: MouseEvent | KeyboardEvent) {
    return (
      this.#options().onEventCopy !== undefined && (event.altKey || (event.ctrlKey && !isApple()))
    )
  }

  readonly #key = (event: KeyboardEvent) => {
    const g = gesture!
    if (!g.active || !['Escape', 'Alt', 'Control'].includes(event.key)) return
    // Alt alone would open the menu of the browser.
    event.preventDefault()
    event.stopPropagation()
    if (event.key === 'Escape') return this.#end()
    g.copy = this.#isCopy(event)
    this.#schedule()
  }

  readonly #invalidate = () => {
    this.#geometry = undefined
    if (gesture?.active) this.#schedule()
  }

  #schedule() {
    this.#frame ||= requestAnimationFrame((time) => {
      this.#frame = 0
      this.#update()
      this.#scroll(time)
    })
  }

  #measure(): Geometry {
    const cells = [...this.#root!.querySelectorAll<HTMLElement>('[data-day]')]
    const page = document.scrollingElement!
    const scrollers: Scroller[] = []
    for (
      let element = cells[0]?.parentElement;
      element && element !== page && element !== document.body;
      element = element.parentElement
    ) {
      if (getComputedStyle(element).overflowY !== 'visible') {
        scrollers.push({ element, rect: element.getBoundingClientRect() })
      }
    }
    return {
      cells: cells.map((cell) => ({
        rect: cell.getBoundingClientRect(),
        day: Number(cell.dataset.day),
        slots: cell.dataset.slots !== undefined
      })),
      headings: [...this.#root!.querySelectorAll('[data-heading]')].map((heading) =>
        heading.getBoundingClientRect()
      ),
      scrollers,
      page: { element: page, rect: new DOMRect(0, 0, innerWidth, innerHeight) }
    }
  }

  #hitAt(x: number, y: number): Hit | null {
    const { cells, headings, scrollers } = (this.#geometry ??= this.#measure())
    // Cells that are scrolled out of view or below a heading do not count.
    if (!scrollers.every(({ rect }) => contains(rect, x, y))) return null
    if (headings.some((rect) => contains(rect, x, y))) return null
    const cell = cells.find(({ rect }) => contains(rect, x, y))
    return cell ? { day: cell.day, minute: cell.slots ? minuteAt(y, cell.rect) : null } : null
  }

  #update() {
    const g = gesture!
    const { kind } = g
    const resizes = kind === 'start' || kind === 'end'
    const mode = resizes ? 'resize' : kind === 'move' && g.copy ? 'copy' : kind
    let hit = this.#hitAt(g.x, g.y)
    // An event ends on the day where it was grabbed, however far the pointer strays.
    if (hit && resizes && g.from) hit = { ...hit, day: g.from.day }
    if (!isSame(hit, g.hit) || this.preview?.mode !== mode) {
      g.hit = hit
      const times = hit && timesAt(g, hit)
      const allDay = kind === 'external' && hit?.minute === null
      this.preview = times && { item: toItem({ ...g.event, ...times, allDay }), mode }
    }
    const lost = !this.preview && !resizes && kind !== 'select'
    this.ghost = lost ? { x: g.x, y: g.y, event: g.event } : null
    this.cursor =
      hit && !this.preview
        ? 'not-allowed'
        : resizes
          ? 'ns-resize'
          : kind === 'select'
            ? undefined
            : mode === 'copy'
              ? 'copy'
              : 'grabbing'
  }

  /** Scrolls while the pointer is near an edge, the faster the closer it is. */
  #scroll(time: number) {
    const g = gesture!
    const seconds = Math.min(time - this.#lastFrame, 50) / 1000
    this.#lastFrame = time
    const { scrollers, page } = (this.#geometry ??= this.#measure())
    const y = Math.min(Math.max(g.y, 0), innerHeight)
    let nearest = { element: page.element, distance: SCROLL_REACH, direction: 0 }
    for (const { element, rect } of [page, ...scrollers]) {
      if (g.x < rect.left || g.x > rect.right || y < rect.top || y > rect.bottom) continue
      const { scrollTop, scrollHeight, clientHeight } = element
      const above = y - rect.top
      const below = rect.bottom - y
      if (g.up && above < nearest.distance && scrollTop > 0) {
        nearest = { element, distance: above, direction: -1 }
      }
      if (g.down && below < nearest.distance && scrollTop + clientHeight < scrollHeight - 1) {
        nearest = { element, distance: below, direction: 1 }
      }
    }
    if (!nearest.direction) return
    // Browsers drop fractions of a pixel, so they add up here.
    this.#scrolled += (1 - nearest.distance / SCROLL_REACH) ** 2 * SCROLL_SPEED * seconds
    const pixels = Math.trunc(this.#scrolled)
    this.#scrolled -= pixels
    if (pixels) {
      nearest.element.scrollBy({ top: pixels * nearest.direction, behavior: 'instant' })
    }
    this.#schedule()
  }

  // End

  readonly #drop = (event: PointerEvent) => {
    const g = gesture!
    if (event.pointerId !== g.pointerId) return
    if (g.active) {
      this.#track(event)
      this.#update()
    }
    const { preview } = this
    this.#end()
    if (g.active && g.moved && g.hit && preview) this.#commit(g, g.hit, preview)
  }

  #commit({ kind, item, source, from }: Gesture, hit: Hit, preview: Preview) {
    const { onDateSelect, onEventDrop, onEventCopy, onEventResize, onExternalDrop } =
      this.#options()
    const [start, end] = [preview.item.event.start as Date, preview.item.event.end as Date]
    if (kind === 'select') {
      // Stays, as the dialog to create an entry refers to it.
      this.preview = preview
      onDateSelect?.({ start, end, allDay: false })
    } else if (kind === 'external') {
      const { allDay } = preview.item
      const dateStr = allDay ? isoOf(hit.day) : start.toISOString()
      onExternalDrop?.({ date: start, dateStr, allDay, draggedEl: source! })
    }
    if (!item || isSame(hit, from)) return
    // It may have been reloaded meanwhile: its other fields are saved as they are now, new times win. Scrolling into
    // another semester unloads it, then it is saved as it was grabbed.
    const current = this.#items().find(({ key }) => key === item.key)
    if (current && (current.start !== item.start || current.end !== item.end)) return
    const { id: eventId, extendedProps } = (current ?? item).event
    const info = { eventId, extendedProps, newStart: start, newEnd: end }
    if (preview.mode === 'copy') return onEventCopy?.({ ...info, revert: () => {} })
    const save = preview.mode === 'move' ? onEventDrop : onEventResize
    if (!save) return
    const pending = { from: item, to: { ...preview.item, key: item.key } }
    this.#pending.set(item.key, pending)
    const revert = () => {
      if (this.#pending.get(item.key) === pending) this.#pending.delete(item.key)
    }
    save({ ...info, revert })
  }

  readonly #cancel = (event: PointerEvent) => {
    if (event.pointerId === gesture?.pointerId) this.#end()
  }

  #end() {
    const g = gesture
    if (!g) return
    if (g.active) swallowClick()
    clearTimeout(g.longPress)
    g.stop.abort()
    gesture = null
    cancelAnimationFrame(this.#frame)
    this.#frame = 0
    this.#geometry = undefined
    this.preview = null
    this.ghost = null
    this.cursor = undefined
    this.dragging = false
    this.#draggedKey = undefined
  }

  // Handles

  #activeAt(x: number, y: number) {
    if (this.#activeKey === undefined) return
    const selector = `[data-key="${CSS.escape(this.#activeKey)}"]`
    return [...this.#root!.querySelectorAll<HTMLElement>(selector)].find((element) => {
      const { left, top, width, height } = element.getBoundingClientRect()
      const margin = TOUCH_RESIZE_MARGIN
      return contains(
        new DOMRect(left - margin, top - margin, width + 2 * margin, height + 2 * margin),
        x,
        y
      )
    })
  }

  /** A tap elsewhere takes the handles away. Scrolling ends without a `pointerup`. */
  readonly #deactivate = (event: PointerEvent) => {
    if (this.#activeKey === undefined || this.consumed) return
    if (!this.#activeAt(event.clientX, event.clientY)) this.#activeKey = undefined
  }
}
