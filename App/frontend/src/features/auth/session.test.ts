import { clearSession, loadSession, SESSION_KEY, saveSession } from "./session";

beforeEach(() => localStorage.clear());

describe("session", () => {
	it("sem nada salvo, não há sessão", () => {
		expect(loadSession()).toBeNull();
	});

	it("salva e restaura a sessão", () => {
		saveSession({ identifier: "ana" });
		expect(loadSession()).toEqual({ identifier: "ana" });
	});

	it("clearSession apaga a sessão", () => {
		saveSession({ identifier: "ana" });
		clearSession();
		expect(loadSession()).toBeNull();
	});

	it.each(["não é json", "null", '{"identifier":3}', '{"identifier":""}'])(
		"valor inválido (%s) conta como sem sessão",
		(raw) => {
			localStorage.setItem(SESSION_KEY, raw);
			expect(loadSession()).toBeNull();
		},
	);
});
