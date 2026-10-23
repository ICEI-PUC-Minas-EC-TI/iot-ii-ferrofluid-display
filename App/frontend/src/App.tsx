import { AnimatePresence, MotionConfig } from "motion/react";
import { useEffect, useState } from "react";
import { GlassFilter } from "./components/GlassFilter";
import { DisplayScreen } from "./DisplayScreen";
import { LoginScreen } from "./features/auth/LoginScreen";
import {
	clearSession,
	loadSession,
	type Session,
	saveSession,
} from "./features/auth/session";
import { setUnauthorizedHandler } from "./services/api";

export default function App() {
	const [authenticated, setAuthenticated] = useState(
		() => loadSession() !== null,
	);

	const [notice, setNotice] = useState<string>();

	useEffect(
		() =>
			setUnauthorizedHandler(() => {
				clearSession();
				setNotice("Sessão expirada. Entre novamente.");
				setAuthenticated(false);
			}),
		[],
	);

	function handleAuthenticated(session: Session, keepLoggedIn: boolean) {
		saveSession(session, keepLoggedIn);
		setNotice(undefined);
		setAuthenticated(true);
	}

	function handleLogout() {
		clearSession();
		setNotice(undefined);
		setAuthenticated(false);
	}

	return (
		<MotionConfig reducedMotion="user">
			<GlassFilter />
			<AnimatePresence mode="wait" initial={false}>
				{authenticated ? (
					<DisplayScreen key="display" onLogout={handleLogout} />
				) : (
					<LoginScreen
						key="login"
						notice={notice}
						onAuthenticated={handleAuthenticated}
					/>
				)}
			</AnimatePresence>
		</MotionConfig>
	);
}
