export class ApiError extends Error {
	status: number
	code?: string
	body?: unknown

	constructor(status: number, code?: string, body?: unknown) {
		super(code ?? `HTTP ${status}`)
		this.status = status
		this.code = code
		this.body = body
	}
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
	const response = await fetch(`/api${path}`, {
		...init,
		headers: { 'Content-Type': 'application/json', ...init?.headers },
	})

	if (!response.ok) {
		const body = await response.json().catch(() => undefined)
		throw new ApiError(response.status, body?.code, body)
	}

	return response.status === 204 ? (undefined as T) : response.json()
}
