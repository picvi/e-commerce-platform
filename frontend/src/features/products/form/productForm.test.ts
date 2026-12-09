import { describe, expect, it } from 'vitest'

import type { Attribute } from '../../../api/attributes.ts'
import {
	attributesToRemove,
	keepOnly,
	type ProductFormValues,
	validateProduct,
	valuesToSend,
} from './productForm.ts'

function attribute(id: number, overrides: Partial<Attribute> = {}): Attribute {
	return {
		id,
		code: `a${id}`,
		name: `Attribute ${id}`,
		type: 'TEXT',
		required: false,
		multiple: false,
		ownerCategoryId: 1,
		...overrides,
	}
}

function form(overrides: Partial<ProductFormValues> = {}): ProductFormValues {
	return {
		name: 'Wiedźmin',
		ean: '9788375780635',
		categoryId: 1,
		status: 'DRAFT',
		values: {},
		...overrides,
	}
}

const check = (values: ProductFormValues, attributes: Attribute[]) =>
	validateProduct(values, attributes, (key) => key)

describe('validateProduct', () => {
	const author = attribute(1, { required: true })

	it('does not need the required attributes while the product is a DRAFT', () => {
		expect(check(form(), [author])).toEqual({})
	})

	it('needs every required attribute once the product is ACTIVE', () => {
		const errors = check(form({ status: 'ACTIVE' }), [author, attribute(2)])

		expect(Object.keys(errors)).toEqual(['values.1'])
	})

	it('does not accept a blank text or an empty list as a value', () => {
		const blank = form({ status: 'ACTIVE', values: { 1: ['   '] } })
		const empty = form({ status: 'ACTIVE', values: { 1: [] } })

		expect(check(blank, [author])).not.toEqual({})
		expect(check(empty, [author])).not.toEqual({})
	})

	it('accepts 0 and false as values', () => {
		const number = attribute(2, { required: true, type: 'NUMBER' })
		const errors = check(form({ status: 'ACTIVE', values: { 2: [0] } }), [number])

		expect(errors).toEqual({})
	})

	it('treats a required switch as always filled, because off means false', () => {
		const flag = attribute(3, { required: true, type: 'BOOLEAN' })

		expect(check(form({ status: 'ACTIVE' }), [flag])).toEqual({})
	})

	it('follows the attributes: the same values pass in one category and fail in another', () => {
		const values = form({ status: 'ACTIVE', values: { 1: ['Tolkien'] } })
		const otherCategory = [attribute(5, { required: true })]

		expect(check(values, [author])).toEqual({})
		expect(Object.keys(check(values, otherCategory))).toEqual(['values.5'])
	})

	it('checks the name, the EAN and the category', () => {
		const errors = check(form({ name: ' ', ean: '123', categoryId: null }), [])

		expect(errors.name).toBeDefined()
		expect(errors.ean).toBeDefined()
		expect(errors.categoryId).toBeDefined()
	})

	it('accepts an EAN with 8 or 13 digits', () => {
		expect(check(form({ ean: '12345670' }), []).ean).toBeUndefined()
		expect(check(form({ ean: '9788375780635' }), []).ean).toBeUndefined()
		expect(check(form({ ean: '97883757806351' }), []).ean).toBeDefined()
	})
})

describe('attributesToRemove', () => {
	const author = attribute(1)
	const pages = attribute(2, { type: 'NUMBER' })
	const singer = attribute(5)

	it('lists the attributes with a value that the new category does not have', () => {
		const values = { 1: ['Tolkien'], 2: [300] }

		expect(attributesToRemove(values, [author, pages], [singer])).toEqual([author, pages])
	})

	it('ignores attributes without a value and the ones the category still has', () => {
		const values = { 1: ['Tolkien'], 2: [] }

		expect(attributesToRemove(values, [author, pages], [author])).toEqual([])
	})
})

describe('keepOnly', () => {
	it('drops the values of attributes that are not in the list', () => {
		const values = { 1: ['Tolkien'], 2: [300], 5: ['gone'] }

		expect(keepOnly(values, [attribute(1), attribute(5)])).toEqual({
			1: ['Tolkien'],
			5: ['gone'],
		})
	})
})

describe('valuesToSend', () => {
	it('sends only the attributes of the category, without empty values', () => {
		const values = { 1: ['Tolkien'], 2: ['  '], 5: ['gone'] }

		expect(valuesToSend(values, [attribute(1), attribute(2)])).toEqual({ 1: ['Tolkien'] })
	})

	it('sends false for a required switch that was never touched', () => {
		const flag = attribute(3, { required: true, type: 'BOOLEAN' })
		const optionalFlag = attribute(4, { type: 'BOOLEAN' })

		expect(valuesToSend({}, [flag, optionalFlag])).toEqual({ 3: [false] })
	})
})
