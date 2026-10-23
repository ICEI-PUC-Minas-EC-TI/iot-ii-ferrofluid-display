export type SessionUser = { id: number; email: string; username: string };
export type Session = { token: string; expiresAt: string; user: SessionUser };

export const SESSION_KEY = "ferrofluid.session";

// Com "Manter conectado" a sessão vai para o localStorage; sem ele, para o sessionStorage e
// morre com a aba. O token expira no servidor; aqui só descartamos o que já venceu.
const STORES = () => [localStorage, sessionStorage];

function isSession(value: unknown): value is Session {
	const { token, expiresAt, user } = (value ?? {}) as Record<string, unknown>;
	const { username } = (user ?? {}) as Record<string, unknown>;
	return (
		typeof token === "string" &&
		token !== "" &&
		typeof expiresAt === "string" &&
		typeof username === "string"
	);
}

export function loadSession(now: number = Date.now()): Session | null {
	for (const store of STORES()) {
		try {
			const raw = store.getItem(SESSION_KEY);
			if (raw === null) continue;
			const parsed: unknown = JSON.parse(raw);
			if (isSession(parsed) && Date.parse(parsed.expiresAt) > now)
				return parsed;
			store.removeItem(SESSION_KEY);
		} catch {
			// storage indisponível ou valor corrompido: conta como sem sessão
		}
	}
	return null;
}

export function saveSession(session: Session, keepLoggedIn: boolean): void {
	clearSession();
	try {
		(keepLoggedIn ? localStorage : sessionStorage).setItem(
			SESSION_KEY,
			JSON.stringify(session),
		);
	} catch {
		// storage indisponível: a sessão vale só até recarregar
	}
}

export function clearSession(): void {
	for (const store of STORES()) {
		try {
			store.removeItem(SESSION_KEY);
		} catch {
			// nada a limpar
		}
	}
}

export function getToken(): string | undefined {
	return loadSession()?.token;
}
