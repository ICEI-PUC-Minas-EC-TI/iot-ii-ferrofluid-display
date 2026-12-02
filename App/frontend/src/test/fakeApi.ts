import { vi } from "vitest";

type FakeUser = {
	id: number;
	email: string;
	username: string;
	password: string;
};

const json = (status: number, body?: unknown) =>
	new Response(body === undefined ? null : JSON.stringify(body), { status });

const apiError = (status: number, code: string) =>
	json(status, { error: { code, message: code } });

/** Backend em memória (auth, display, quadros, animações e histórico); o resto responde 404. */
export function installFakeApi(
	options: { display?: { rows: number; columns: number } } = {},
) {
	const display = options.display ?? { rows: 9, columns: 16 };
	const frames: { rows: number; columns: number; data: number[] }[] = [];
	const animations: Record<string, unknown>[] = [];
	const history: {
		id: number;
		rows: number;
		columns: number;
		data: number[];
		createdAt: string;
	}[] = [];
	const users: FakeUser[] = [
		{
			id: 1,
			email: "ana@exemplo.com",
			username: "ana",
			password: "segredo123",
		},
	];
	const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
		const path = new URL(url).pathname.replace("/api/v1", "");
		const body = init?.body ? JSON.parse(String(init.body)) : {};

		if (path === "/auth/signup" && init?.method === "POST") {
			if (users.some((u) => u.username === body.username))
				return apiError(409, "username_taken");
			if (users.some((u) => u.email === body.email))
				return apiError(409, "email_taken");
			const user = { id: users.length + 1, ...body };
			users.push(user);
			return json(201, {
				id: user.id,
				email: user.email,
				username: user.username,
			});
		}
		if (path === "/auth/login" && init?.method === "POST") {
			const user = users.find(
				(u) => u.username === body.identifier || u.email === body.identifier,
			);
			if (!user || user.password !== body.password)
				return apiError(401, "invalid_credentials");
			return json(200, {
				token: `token-${user.id}`,
				expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
				user: { id: user.id, email: user.email, username: user.username },
			});
		}
		if (path === "/display" && (init?.method ?? "GET") === "GET")
			return json(200, display);
		if (path === "/frames" && init?.method === "POST") {
			if (body.rows !== display.rows || body.columns !== display.columns)
				return apiError(422, "dimensions_mismatch");
			frames.push(body);
			history.unshift({
				id: frames.length,
				rows: body.rows,
				columns: body.columns,
				data: body.data,
				createdAt: new Date().toISOString(),
			});
			history.length = Math.min(history.length, 10);
			return json(204);
		}
		if (path === "/animations" && init?.method === "POST") {
			if (body.rows !== display.rows || body.columns !== display.columns)
				return apiError(422, "dimensions_mismatch");
			animations.push(body);
			return json(204);
		}
		if (path === "/frames/history" && (init?.method ?? "GET") === "GET")
			return json(200, { items: history });
		return apiError(404, "not_found");
	});
	vi.stubGlobal("fetch", fetchMock);
	return { fetchMock, users, frames, animations, history, display };
}
