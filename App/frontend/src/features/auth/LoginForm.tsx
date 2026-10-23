import { motion } from "motion/react";
import { type FormEvent, useState } from "react";
import { Checkbox } from "../../components/Checkbox";
import { ErrorModal } from "../../components/ErrorModal";
import { TextField } from "../../components/TextField";
import { login } from "../../services/auth";
import { errorMessage } from "../../services/errorMessages";
import { LINK_BUTTON, SUBMIT_BUTTON } from "./authStyles";
import type { Session } from "./session";
import { type FieldErrors, validateLogin } from "./validation";

type LoginFormProps = {
	initialIdentifier?: string;
	notice?: string;
	onAuthenticated: (session: Session, keepLoggedIn: boolean) => void;
	onSwitchToSignup: () => void;
};

type Status = "idle" | "submitting";

export function LoginForm({
	initialIdentifier = "",
	notice,
	onAuthenticated,
	onSwitchToSignup,
}: LoginFormProps) {
	const [identifier, setIdentifier] = useState(initialIdentifier);
	const [password, setPassword] = useState("");
	const [errors, setErrors] = useState<FieldErrors<"identifier" | "password">>(
		{},
	);
	const [keepLoggedIn, setKeepLoggedIn] = useState(false);
	const [status, setStatus] = useState<Status>("idle");
	const [error, setError] = useState<string | null>(null);

	async function handleSubmit(event: FormEvent) {
		event.preventDefault();
		if (status === "submitting") return;
		const found = validateLogin({ identifier, password });
		setErrors(found);
		if (Object.keys(found).length > 0) return;
		setStatus("submitting");
		try {
			const session = await login(identifier.trim(), password, keepLoggedIn);
			onAuthenticated(session, keepLoggedIn);
		} catch (e) {
			setError(errorMessage(e));
			setStatus("idle");
		}
	}

	return (
		<form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
			{notice && (
				<p role="status" className="text-sm text-neutral-800">
					{notice}
				</p>
			)}
			<TextField
				label="Email ou usuário"
				name="identifier"
				autoComplete="username"
				autoFocus
				value={identifier}
				onChange={(event) => setIdentifier(event.target.value)}
				error={errors.identifier}
			/>
			<TextField
				label="Senha"
				name="password"
				type="password"
				autoComplete="current-password"
				value={password}
				onChange={(event) => setPassword(event.target.value)}
				error={errors.password}
			/>
			<Checkbox
				label="Manter conectado"
				name="keepLoggedIn"
				checked={keepLoggedIn}
				onChange={(event) => setKeepLoggedIn(event.target.checked)}
			/>
			<motion.button
				type="submit"
				whileTap={{ scale: 0.98 }}
				// aria-disabled em vez de disabled: o botão desabilitado perderia o foco do teclado.
				aria-disabled={status === "submitting"}
				className={SUBMIT_BUTTON}
			>
				{status === "submitting" ? "Entrando…" : "Entrar"}
			</motion.button>
			<p className="text-center text-sm text-neutral-700">
				Não tem conta?{" "}
				<button
					type="button"
					className={LINK_BUTTON}
					onClick={onSwitchToSignup}
				>
					Cadastre-se
				</button>
			</p>
			<ErrorModal message={error} onClose={() => setError(null)} />
		</form>
	);
}
