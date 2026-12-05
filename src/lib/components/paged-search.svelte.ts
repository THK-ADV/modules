/** Matches a searchable list shows per page; shorter lists never page. */
export const PAGE_SIZE = 100

/**
 * Search of a list, e.g. the options of `Command.Root shouldFilter={false}`, and how many matches it
 * shows. Rendering only a page keeps large lists fast; a new search starts at the first page again.
 */
export class PagedSearch {
  #text = $state('')
  #terms = $derived(this.#text.trim().toLocaleLowerCase('de').split(/\s+/).filter(Boolean))
  limit = $state(PAGE_SIZE)

  get text() {
    return this.#text
  }

  set text(text: string) {
    this.#text = text
    this.limit = PAGE_SIZE
  }

  /** Whether the given texts of an option contain every search term. */
  matches(...texts: (string | undefined)[]) {
    if (!this.#terms.length) return true
    const text = texts.join(' ').toLocaleLowerCase('de')
    return this.#terms.every((term) => text.includes(term))
  }

  /** The first `limit` matches. */
  page<T>(matches: T[]) {
    return matches.slice(0, this.limit)
  }

  showMore() {
    this.limit += PAGE_SIZE
  }
}
