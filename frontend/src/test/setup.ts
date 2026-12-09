import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// Vitest has no globals here, so Testing Library does not clean up the DOM by itself.
afterEach(cleanup)

// Mantine needs these browser APIs, which jsdom does not provide.
window.matchMedia =
	window.matchMedia ||
	((query: string) => ({
		matches: false,
		media: query,
		onchange: null,
		addListener: () => {},
		removeListener: () => {},
		addEventListener: () => {},
		removeEventListener: () => {},
		dispatchEvent: () => false,
	}))

// Mantine scrolls the active option into view; jsdom has no such method.
window.HTMLElement.prototype.scrollIntoView =
	window.HTMLElement.prototype.scrollIntoView || (() => {})

class ResizeObserverMock {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = globalThis.ResizeObserver || ResizeObserverMock
