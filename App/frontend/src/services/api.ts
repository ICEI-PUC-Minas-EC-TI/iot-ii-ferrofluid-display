import { getToken } from "../features/auth/session";

const API_URL: string = import.meta.env.VITE_API_URL ?? "http://localhost:8080";

export class ApiError extends Error {
	readonly code: string;
	readonly status: number;

	constructor(code: string, status: number, message: string) {
		super(message);
		this.name = "ApiError";
		this.code = code;
		this.status = status;
	}
}

type Options = {
	method?: "GET" | "POST" | "DELETE";
	body?: unknown;
	/** Anexa o token da sessão; um 401 numa chamada assim significa sessão expirada. */
	auth?: boolean;
};

let onUnauthorized: (() => void) | undefined;

/** Registra quem reage a um 401 de chamada autenticada; devolve a função que desregistra. */
export function setUnauthorizedHandler(handler: () => void): () => void {
	onUnauthorized = handler;
	return () => {
		if (onUnauthorized === handler) onUnauthorized = undefined;
	};
}

function bodyError(data: unknown): { code: string; message: string } | null {
	const { error } = (data ?? {}) as Record<string, unknown>;
	const { code, message } = (error ?? {}) as Record<string, unknown>;
	return typeof code === "string"
		? { code, message: typeof message === "string" ? message : code }
		: null;
}

async function readJson(res: Response): Promise<unknown> {
	try {
		return await res.json();
	} catch {
		return null;
	}
}

export async function apiFetch<T = void>(
	path: string,
	{ method = "GET", body, auth = false }: Options = {},
): Promise<T> {
	const headers: Record<string, string> = {};
	if (body !== undefined) headers["Content-Type"] = "application/json";
	const token = auth ? getToken() : undefined;
	if (token !== undefined) headers.Authorization = `Bearer ${token}`;

	let res: Response;
	try {
		res = await fetch(`${API_URL}/api/v1${path}`, {
			method,
			headers,
			body: body === undefined ? undefined : JSON.stringify(body),
		});
	} catch {
		throw new ApiError("network_error", 0, "Falha de rede");
	}

	if (res.status === 204) return undefined as T;
	const data = await readJson(res);
	if (!res.ok) {
		if (res.status === 401 && auth) onUnauthorized?.();
		const err = bodyError(data);
		throw new ApiError(
			err?.code ?? "unknown_error",
			res.status,
			err?.message ?? res.statusText,
		);
	}
	return data as T;
}
