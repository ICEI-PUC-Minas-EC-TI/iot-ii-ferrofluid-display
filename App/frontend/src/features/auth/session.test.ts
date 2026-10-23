import {
	clearSession,
	getToken,
	loadSession,
	SESSION_KEY,
	type Session,
	saveSession,
} from "./session";

const NOW = Date.parse("2026-10-23T12:00:00Z");
const session: Session = {
	token: "tok",
	expiresAt: "2026-10-23T13:00:00Z",
	user: { id: 1, email: "ana@exemplo.com", username: "ana" },
};

beforeEach(() => {
	localStorage.clear();
	sessionStorage.clear();
});

describe("session", () => {
	it("sem nada salvo, não há sessão", () => {
		expect(loadSession(NOW)).toBeNull();
		expect(getToken()).toBeUndefined();
	});

	it("manter conectado grava em localStorage", () => {
		saveSession(session, true);
		expect(localStorage.getItem(SESSION_KEY)).not.toBeNull();
		expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
		expect(loadSession(NOW)).toEqual(session);
	});

	it("sem manter conectado grava em sessionStorage", () => {
		saveSession(session, false);
		expect(sessionStorage.getItem(SESSION_KEY)).not.toBeNull();
		expect(localStorage.getItem(SESSION_KEY)).toBeNull();
		expect(loadSession(NOW)).toEqual(session);
	});

	it("salvar de novo troca o armazenamento anterior", () => {
		saveSession(session, true);
		saveSession(session, false);
		expect(localStorage.getItem(SESSION_KEY)).toBeNull();
	});

	it("clearSession apaga dos dois armazenamentos", () => {
		saveSession(session, true);
		clearSession();
		expect(loadSession(NOW)).toBeNull();
	});

	it("sessão vencida conta como sem sessão e é removida", () => {
		saveSession(session, true);
		expect(loadSession(Date.parse("2026-10-23T13:00:00Z"))).toBeNull();
		expect(localStorage.getItem(SESSION_KEY)).toBeNull();
	});

	it.each([
		"não é json",
		"null",
		'{"token":3}',
		'{"token":"","expiresAt":"2030-01-01T00:00:00Z","user":{"username":"a"}}',
		'{"identifier":"ana"}',
	])("valor inválido (%s) conta como sem sessão", (raw) => {
		localStorage.setItem(SESSION_KEY, raw);
		expect(loadSession(NOW)).toBeNull();
	});

	it("getToken devolve o token da sessão válida", () => {
		saveSession(
			{ ...session, expiresAt: new Date(Date.now() + 60_000).toISOString() },
			true,
		);
		expect(getToken()).toBe("tok");
	});
});
