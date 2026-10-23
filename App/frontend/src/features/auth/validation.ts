export type FieldErrors<K extends string> = Partial<Record<K, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Espelha as regras do backend (ADR 0004); ele segue sendo a fonte da verdade.
const USERNAME = /^[a-z0-9_.-]{3,32}$/;
const MIN_PASSWORD = 8;
const MAX_PASSWORD_BYTES = 72;

export function validateLogin(values: {
	identifier: string;
	password: string;
}): FieldErrors<"identifier" | "password"> {
	const errors: FieldErrors<"identifier" | "password"> = {};
	if (!values.identifier.trim())
		errors.identifier = "Informe seu email ou usuário.";
	if (!values.password) errors.password = "Informe a senha.";
	return errors;
}

export function validateSignup(values: {
	email: string;
	username: string;
	password: string;
	confirm: string;
}): FieldErrors<"email" | "username" | "password" | "confirm"> {
	const errors: FieldErrors<"email" | "username" | "password" | "confirm"> = {};
	const email = values.email.trim();
	if (!email) errors.email = "Informe o email.";
	else if (!EMAIL.test(email)) errors.email = "Informe um email válido.";
	const username = values.username.trim().toLowerCase();
	if (!username) errors.username = "Informe o nome de usuário.";
	else if (!USERNAME.test(username))
		errors.username = "Use de 3 a 32 caracteres: letras, números, _, . ou -.";
	if (!values.password) errors.password = "Informe a senha.";
	else if (values.password.length < MIN_PASSWORD)
		errors.password = "A senha deve ter ao menos 8 caracteres.";
	else if (
		new TextEncoder().encode(values.password).length > MAX_PASSWORD_BYTES
	)
		errors.password = "A senha deve ter no máximo 72 bytes.";
	if (!values.confirm) errors.confirm = "Confirme a senha.";
	else if (values.confirm !== values.password)
		errors.confirm = "As senhas não coincidem.";
	return errors;
}
