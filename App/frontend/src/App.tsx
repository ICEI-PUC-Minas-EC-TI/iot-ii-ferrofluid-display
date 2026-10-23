import { AnimatePresence, MotionConfig } from "motion/react";
import { useState } from "react";
import { GlassFilter } from "./components/GlassFilter";
import { DisplayScreen } from "./DisplayScreen";
import { LoginScreen } from "./features/auth/LoginScreen";

export default function App() {
	const [authenticated, setAuthenticated] = useState(false);

	return (
		<MotionConfig reducedMotion="user">
			<GlassFilter />
			<AnimatePresence mode="wait" initial={false}>
				{authenticated ? (
					<DisplayScreen key="display" />
				) : (
					<LoginScreen
						key="login"
						onAuthenticated={() => setAuthenticated(true)}
					/>
				)}
			</AnimatePresence>
		</MotionConfig>
	);
}
