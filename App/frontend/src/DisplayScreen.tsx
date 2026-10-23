import { motion } from "motion/react";
import { useReducer, useState } from "react";
import { GlassSurface } from "./components/GlassSurface";
import { TabBar } from "./components/TabBar";
import { DisplayControl } from "./features/display-control/DisplayControl";
import { createFrame } from "./features/display-control/frame";
import { frameReducer } from "./features/display-control/frameReducer";
import { useSendFrame } from "./features/display-control/useSendFrame";
import { SettingsPanel } from "./features/settings/SettingsPanel";
import {
	loadSettings,
	type Settings,
	saveSettings,
} from "./features/settings/settings";

const TABS = [
	{ id: "controle", label: "Controle" },
	{ id: "configuracoes", label: "Configurações" },
];

/** O pane do display surge devagar, depois que o pane de login sai da tela, e some num fade ao sair. */
function reveal(duration: number, delay = 0) {
	return {
		initial: { opacity: 0, y: 24 },
		animate: { opacity: 1, y: 0 },
		exit: { opacity: 0, transition: { duration: 0.3 } },
		transition: { duration, delay, ease: "easeOut" as const },
	};
}

type DisplayScreenProps = { onLogout: () => void };

export function DisplayScreen({ onLogout }: DisplayScreenProps) {
	const [tab, setTab] = useState("controle");
	const [settings, setSettings] = useState(loadSettings);
	const [frame, dispatch] = useReducer(frameReducer, settings, (s) =>
		createFrame(s.rows, s.cols),
	);
	const { status, send } = useSendFrame();

	function handleSettings(next: Settings) {
		saveSettings(next);
		setSettings(next);
		dispatch({ type: "resize", rows: next.rows, cols: next.cols });
	}

	return (
		<main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:py-12">
			<motion.header className="flex flex-col gap-1" {...reveal(1.2)}>
				<h1 className="text-2xl font-semibold tracking-tight">
					Ferrofluid Display
				</h1>
				<p className="text-sm text-neutral-700">
					Monte um quadro e envie ao display.
				</p>
			</motion.header>
			<TabBar
				tabs={TABS}
				value={tab}
				onChange={setTab}
				motionProps={reveal(1.4, 0.2)}
			/>
			<GlassSurface motionProps={reveal(1.6, 0.4)}>
				<div
					role="tabpanel"
					id={`painel-${tab}`}
					aria-labelledby={`tab-${tab}`}
				>
					{tab === "controle" ? (
						<DisplayControl
							frame={frame}
							dispatch={dispatch}
							status={status}
							onSend={() => send(frame, settings.rows, settings.cols)}
						/>
					) : (
						<SettingsPanel
							settings={settings}
							onChange={handleSettings}
							onLogout={onLogout}
						/>
					)}
				</div>
			</GlassSurface>
		</main>
	);
}
