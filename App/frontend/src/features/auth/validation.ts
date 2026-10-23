export type FieldErrors<K extends string> = Partial<Record<K, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
	if (!values.username.trim()) errors.username = "Informe o nome de usuário.";
	if (!values.password) errors.password = "Informe a senha.";
	if (!values.confirm) errors.confirm = "Confirme a senha.";
	else if (values.confirm !== values.password)
		errors.confirm = "As senhas não coincidem.";
	return errors;
}
