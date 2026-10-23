import { motion } from "motion/react";
import { type FormEvent, useState } from "react";
import { TextField } from "../../components/TextField";
import { signup } from "../../services/auth";
import { LINK_BUTTON, SUBMIT_BUTTON } from "./authStyles";
import { type FieldErrors, validateSignup } from "./validation";

type SignupFormProps = {
	onCreated: (username: string) => void;
	onSwitchToLogin: () => void;
};

type Status = "idle" | "submitting" | "error";
type Field = "email" | "username" | "password" | "confirm";

export function SignupForm({ onCreated, onSwitchToLogin }: SignupFormProps) {
	const [values, setValues] = useState({
		email: "",
		username: "",
		password: "",
		confirm: "",
	});
	const [errors, setErrors] = useState<FieldErrors<Field>>({});
	const [status, setStatus] = useState<Status>("idle");

	const bind = (field: Field) => ({
		name: field,
		value: values[field],
		error: errors[field],
		onChange: (event: { target: { value: string } }) =>
			setValues((current) => ({ ...current, [field]: event.target.value })),
	});

	async function handleSubmit(event: FormEvent) {
		event.preventDefault();
		if (status === "submitting") return;
		const found = validateSignup(values);
		setErrors(found);
		if (Object.keys(found).length > 0) return;
		setStatus("submitting");
		try {
			const username = values.username.trim();
			await signup({
				email: values.email.trim(),
				username,
				password: values.password,
			});
			onCreated(username);
		} catch {
			setStatus("error");
		}
	}

	return (
		<form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
			<TextField
				label="Email"
				type="email"
				autoComplete="email"
				autoFocus
				{...bind("email")}
			/>
			<TextField
				label="Usuário"
				autoComplete="username"
				{...bind("username")}
			/>
			<TextField
				label="Senha"
				type="password"
				autoComplete="new-password"
				{...bind("password")}
			/>
			<TextField
				label="Confirmar senha"
				type="password"
				autoComplete="new-password"
				{...bind("confirm")}
			/>
			{status === "error" && (
				<p role="alert" className="text-xs text-red-700">
					Não foi possível cadastrar. Tente novamente.
				</p>
			)}
			<motion.button
				type="submit"
				whileTap={{ scale: 0.98 }}
				aria-disabled={status === "submitting"}
				className={SUBMIT_BUTTON}
			>
				{status === "submitting" ? "Cadastrando…" : "Cadastrar"}
			</motion.button>
			<p className="text-center text-sm text-neutral-700">
				Já tem conta?{" "}
				<button type="button" className={LINK_BUTTON} onClick={onSwitchToLogin}>
					Entrar
				</button>
			</p>
		</form>
	);
}
