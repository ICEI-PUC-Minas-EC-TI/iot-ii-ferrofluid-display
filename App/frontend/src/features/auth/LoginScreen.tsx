import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { AutoHeight } from "../../components/AutoHeight";
import { GlassSurface } from "../../components/GlassSurface";
import { LoginForm } from "./LoginForm";
import { SignupForm } from "./SignupForm";
import type { Session } from "./session";

type LoginScreenProps = {
	onAuthenticated: (session: Session, keepLoggedIn: boolean) => void;
	/** Aviso mostrado no login, por exemplo quando a sessão expirou. */
	notice?: string;
};

type Mode = "login" | "signup";

/** O pane sobe até sair da tela; o `AnimatePresence` do App espera essa saída antes de mostrar o display. */
const EXIT = {
	y: "-120vh",
	transition: { duration: 0.7, ease: [0.5, 0, 0.75, 0] as const },
};

export function LoginScreen({ onAuthenticated, notice }: LoginScreenProps) {
	const [mode, setMode] = useState<Mode>("login");
	const [createdUser, setCreatedUser] = useState<string>();

	return (
		<main className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center px-4 py-8">
			<GlassSurface
				motionProps={{
					initial: { opacity: 0 },
					animate: { opacity: 1, transition: { duration: 0.5 } },
					exit: EXIT,
				}}
			>
				<div className="flex flex-col gap-6">
					<header className="flex flex-col gap-1">
						<h1 className="text-2xl font-semibold tracking-tight">
							Ferrofluid Display
						</h1>
						<p className="text-sm text-neutral-700">
							{mode === "login" ? "Entre para continuar." : "Crie sua conta."}
						</p>
					</header>
					<AutoHeight>
						<AnimatePresence mode="wait" initial={false}>
							<motion.div
								key={mode}
								initial={{ opacity: 0, y: 8 }}
								animate={{ opacity: 1, y: 0 }}
								exit={{ opacity: 0, y: -8 }}
								transition={{ duration: 0.18 }}
							>
								{mode === "login" ? (
									<LoginForm
										initialIdentifier={createdUser}
										notice={
											createdUser
												? "Conta criada. Entre para continuar."
												: notice
										}
										onAuthenticated={onAuthenticated}
										onSwitchToSignup={() => {
											setCreatedUser(undefined);
											setMode("signup");
										}}
									/>
								) : (
									<SignupForm
										onCreated={(username) => {
											setCreatedUser(username);
											setMode("login");
										}}
										onSwitchToLogin={() => setMode("login")}
									/>
								)}
							</motion.div>
						</AnimatePresence>
					</AutoHeight>
				</div>
			</GlassSurface>
		</main>
	);
}
