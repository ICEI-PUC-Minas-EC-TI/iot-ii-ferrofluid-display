import { AnimatePresence, MotionConfig } from "motion/react";
import { useState } from "react";
import { GlassFilter } from "./components/GlassFilter";
import { DisplayScreen } from "./DisplayScreen";
import { LoginScreen } from "./features/auth/LoginScreen";
import {
	clearSession,
	loadSession,
	saveSession,
} from "./features/auth/session";

export default function App() {
	const [authenticated, setAuthenticated] = useState(
		() => loadSession() !== null,
	);

	function handleAuthenticated(identifier: string, keepLoggedIn: boolean) {
		if (keepLoggedIn) saveSession({ identifier });
		setAuthenticated(true);
	}

	function handleLogout() {
		clearSession();
		setAuthenticated(false);
	}

	return (
		<MotionConfig reducedMotion="user">
			<GlassFilter />
			<AnimatePresence mode="wait" initial={false}>
				{authenticated ? (
					<DisplayScreen key="display" onLogout={handleLogout} />
				) : (
					<LoginScreen key="login" onAuthenticated={handleAuthenticated} />
				)}
			</AnimatePresence>
		</MotionConfig>
	);
}
