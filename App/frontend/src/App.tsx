import { MotionConfig } from "motion/react";
import { useReducer, useState } from "react";
import { GlassFilter } from "./components/GlassFilter";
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

export default function App() {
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
		<MotionConfig reducedMotion="user">
			<GlassFilter />
			<main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:py-12">
				<header className="flex flex-col gap-1">
					<h1 className="text-2xl font-semibold tracking-tight">
						Ferrofluid Display
					</h1>
					<p className="text-sm text-neutral-700">
						Monte um quadro e envie ao display.
					</p>
				</header>
				<TabBar tabs={TABS} value={tab} onChange={setTab} />
				<GlassSurface>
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
							<SettingsPanel settings={settings} onChange={handleSettings} />
						)}
					</div>
				</GlassSurface>
			</main>
		</MotionConfig>
	);
}
