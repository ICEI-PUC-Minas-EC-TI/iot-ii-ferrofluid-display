import { AUTH_DELAY_MS, login, signup } from "./auth";

describe("auth (mock)", () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it.each([
		["login", () => login("ana", "123")],
		[
			"signup",
			() => signup({ email: "a@b.co", username: "ana", password: "1" }),
		],
	])("%s resolve só depois de AUTH_DELAY_MS", async (_nome, chamar) => {
		let resolvido = false;
		chamar().then(() => {
			resolvido = true;
		});
		await vi.advanceTimersByTimeAsync(AUTH_DELAY_MS - 1);
		expect(resolvido).toBe(false);
		await vi.advanceTimersByTimeAsync(1);
		expect(resolvido).toBe(true);
	});
});
