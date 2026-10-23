import { installFakeApi } from "../test/fakeApi";
import { login, signup } from "./auth";

afterEach(() => vi.unstubAllGlobals());

describe("auth", () => {
	it("login envia identifier, password e remember e devolve a sessão", async () => {
		const { fetchMock } = installFakeApi();
		const session = await login("ana", "segredo123", true);
		expect(session).toMatchObject({
			token: "token-1",
			user: { username: "ana" },
		});
		const [url, init] = fetchMock.mock.calls[0];
		expect(url).toMatch(/\/api\/v1\/auth\/login$/);
		expect(JSON.parse(String(init?.body))).toEqual({
			identifier: "ana",
			password: "segredo123",
			remember: true,
		});
	});

	it("login com senha errada rejeita com invalid_credentials", async () => {
		installFakeApi();
		await expect(login("ana", "errada123", false)).rejects.toMatchObject({
			code: "invalid_credentials",
		});
	});

	it("signup resolve sem valor e repassa conflitos", async () => {
		installFakeApi();
		await expect(
			signup({
				email: "b@exemplo.com",
				username: "beto",
				password: "segredo123",
			}),
		).resolves.toBeUndefined();
		await expect(
			signup({
				email: "c@exemplo.com",
				username: "beto",
				password: "segredo123",
			}),
		).rejects.toMatchObject({ code: "username_taken" });
	});
});
