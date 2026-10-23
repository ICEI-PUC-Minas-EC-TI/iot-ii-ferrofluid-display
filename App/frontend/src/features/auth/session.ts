// Sem backend não há token: a sessão é só o identificador digitado e vale apenas como flag de
// "logado", sem valor de segurança. Quando houver backend, este módulo passa a guardar o token.
export type Session = { identifier: string };

export const SESSION_KEY = "ferrofluid.session";

export function loadSession(): Session | null {
	try {
		const raw = localStorage.getItem(SESSION_KEY);
		if (raw === null) return null;
		const parsed: unknown = JSON.parse(raw);
		const { identifier } = (parsed ?? {}) as Record<string, unknown>;
		return typeof identifier === "string" && identifier !== ""
			? { identifier }
			: null;
	} catch {
		return null;
	}
}

export function saveSession(session: Session): void {
	try {
		localStorage.setItem(SESSION_KEY, JSON.stringify(session));
	} catch {
		// storage indisponível: a sessão vale só até recarregar
	}
}

export function clearSession(): void {
	try {
		localStorage.removeItem(SESSION_KEY);
	} catch {
		// nada a limpar
	}
}
