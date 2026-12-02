import { ApiError } from "./api";

const MESSAGES: Record<string, string> = {
	network_error: "Não foi possível falar com o servidor. Verifique a conexão.",
	invalid_credentials: "Usuário ou senha incorretos.",
	unauthorized: "Sessão expirada. Entre novamente.",
	email_taken: "Este email já está cadastrado.",
	username_taken: "Este nome de usuário já está em uso.",
	invalid_email: "Email inválido.",
	invalid_username:
		"Usuário inválido: use de 3 a 32 caracteres entre letras minúsculas, números, _, . e -.",
	invalid_password: "Senha inválida: use de 8 caracteres a 72 bytes.",
	invalid_json: "O servidor não entendeu a requisição.",
	payload_too_large: "O quadro é grande demais para ser enviado.",
	dimensions_mismatch:
		"O tamanho do quadro é diferente do tamanho do display físico.",
	invalid_frame: "Quadro inválido.",
	invalid_animation:
		"Animação inválida: confira os quadros, a duração de cada quadro e o número de repetições.",
	display_unavailable: "O display não está disponível no momento.",
};

const FALLBACK = "Algo deu errado. Tente novamente.";

export function errorMessage(error: unknown): string {
	return error instanceof ApiError
		? (MESSAGES[error.code] ?? FALLBACK)
		: FALLBACK;
}
