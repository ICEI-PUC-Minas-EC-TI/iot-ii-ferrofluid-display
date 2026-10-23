import { ApiError, apiFetch } from "./api";
import { errorMessage } from "./errorMessages";

function resposta(status: number, corpo?: unknown): Response {
	return new Response(corpo === undefined ? null : JSON.stringify(corpo), {
		status,
	});
}

describe("apiFetch", () => {
	const fetchMock = vi.fn();
	beforeEach(() => vi.stubGlobal("fetch", fetchMock));
	afterEach(() => {
		fetchMock.mockReset();
		vi.unstubAllGlobals();
	});

	it("envia JSON e o token Bearer sob /api/v1", async () => {
		fetchMock.mockResolvedValue(resposta(200, { ok: 1 }));
		const out = await apiFetch("/x", {
			method: "POST",
			body: { a: 1 },
			token: "tok",
		});
		expect(out).toEqual({ ok: 1 });
		const [url, init] = fetchMock.mock.calls[0];
		expect(url).toMatch(/\/api\/v1\/x$/);
		expect(init.method).toBe("POST");
		expect(init.body).toBe('{"a":1}');
		expect(init.headers).toEqual({
			"Content-Type": "application/json",
			Authorization: "Bearer tok",
		});
	});

	it("não manda Authorization nem Content-Type sem token e corpo", async () => {
		fetchMock.mockResolvedValue(resposta(200, {}));
		await apiFetch("/x");
		expect(fetchMock.mock.calls[0][1].headers).toEqual({});
	});

	it("204 resolve sem corpo", async () => {
		fetchMock.mockResolvedValue(resposta(204));
		await expect(apiFetch("/x", { method: "POST" })).resolves.toBeUndefined();
	});

	it("converte {error:{code,message}} em ApiError", async () => {
		fetchMock.mockResolvedValue(
			resposta(422, {
				error: { code: "dimensions_mismatch", message: "tamanho" },
			}),
		);
		const err = await apiFetch("/x").catch((e) => e);
		expect(err).toBeInstanceOf(ApiError);
		expect(err).toMatchObject({ code: "dimensions_mismatch", status: 422 });
	});

	it("erro sem corpo conhecido vira unknown_error", async () => {
		fetchMock.mockResolvedValue(resposta(500));
		await expect(apiFetch("/x")).rejects.toMatchObject({
			code: "unknown_error",
			status: 500,
		});
	});

	it("falha do fetch vira network_error", async () => {
		fetchMock.mockRejectedValue(new TypeError("failed"));
		await expect(apiFetch("/x")).rejects.toMatchObject({
			code: "network_error",
			status: 0,
		});
	});
});

describe("errorMessage", () => {
	it("traduz códigos conhecidos", () => {
		expect(errorMessage(new ApiError("email_taken", 409, "x"))).toBe(
			"Este email já está cadastrado.",
		);
	});

	it("usa mensagem genérica para código ou erro desconhecido", () => {
		const generica = "Algo deu errado. Tente novamente.";
		expect(errorMessage(new ApiError("zzz", 500, "x"))).toBe(generica);
		expect(errorMessage(new Error("boom"))).toBe(generica);
	});
});
