import { motion } from "motion/react";
import { useEffect, useReducer, useRef, useState } from "react";
import { CarouselOverlay } from "./components/CarouselOverlay";
import { ConfirmModal } from "./components/ConfirmModal";
import { ErrorModal } from "./components/ErrorModal";
import { GlassSurface } from "./components/GlassSurface";
import { TabBar } from "./components/TabBar";
import { AnimationPanel } from "./features/animation/AnimationPanel";
import {
	animationReducer,
	createAnimation,
} from "./features/animation/animationReducer";
import { effectiveRepeat } from "./features/animation/timing";
import { DisplayControl } from "./features/display-control/DisplayControl";
import { createFrame } from "./features/display-control/frame";
import { frameReducer } from "./features/display-control/frameReducer";
import { frameSvgAspectRatio } from "./features/display-control/frameSvg";
import {
	useSendAction,
	useSendFrame,
} from "./features/display-control/useSendFrame";
import { useHistory } from "./features/history/useHistory";
import { SettingsPanel } from "./features/settings/SettingsPanel";
import {
	loadSettings,
	type Settings,
	saveSettings,
} from "./features/settings/settings";
import { getDisplay } from "./services/display";
import { errorMessage } from "./services/errorMessages";
import type { HistoryEntry } from "./services/frames";
import { sendAnimation } from "./services/sendAnimation";
import { unflattenFrame } from "./services/sendFrame";

const TABS = [
	{ id: "frame", label: "Frame" },
	{ id: "animacao", label: "Animação" },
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
	const [tab, setTab] = useState("frame");
	const [settings, setSettings] = useState(loadSettings);
	const [frame, dispatch] = useReducer(frameReducer, settings, (s) =>
		createFrame(s.rows, s.cols),
	);
	const [animation, dispatchAnimation] = useReducer(
		animationReducer,
		settings,
		(s) => createAnimation(s.rows, s.cols),
	);
	const { status, send, error: sendError, dismissError } = useSendFrame();
	const {
		status: animationStatus,
		send: sendAnimationAction,
		error: animationError,
		dismissError: dismissAnimationError,
	} = useSendAction(sendAnimation);
	const [displayError, setDisplayError] = useState<string | null>(null);
	const settingsRef = useRef(settings);
	settingsRef.current = settings;
	const [historyOpen, setHistoryOpen] = useState(false);
	const [pendingEntry, setPendingEntry] = useState<HistoryEntry | null>(null);
	const history = useHistory(
		frameSvgAspectRatio(settings.rows, settings.cols),
		(message) => {
			setHistoryOpen(false);
			setDisplayError(message);
		},
	);

	function handleSettings(next: Settings) {
		saveSettings(next);
		setSettings(next);
		dispatch({ type: "resize", rows: next.rows, cols: next.cols });
		dispatchAnimation({ type: "resize", rows: next.rows, cols: next.cols });
	}

	// Logo depois do login o backend informa o tamanho real; a sobrescrita do usuário tem precedência.
	// biome-ignore lint/correctness/useExhaustiveDependencies: roda uma vez, na entrada
	useEffect(() => {
		let active = true;
		getDisplay().then(
			({ rows, columns }) => {
				const current = settingsRef.current;
				if (!active || current.override) return;
				if (current.rows !== rows || current.cols !== columns)
					handleSettings({ rows, cols: columns, override: false });
			},
			(e) => active && setDisplayError(errorMessage(e)),
		);
		return () => {
			active = false;
		};
	}, []);

	async function handleOverrideChange(enabled: boolean) {
		if (enabled) {
			handleSettings({ ...settings, override: true });
			return;
		}
		try {
			const { rows, columns } = await getDisplay();
			handleSettings({ rows, cols: columns, override: false });
		} catch (e) {
			setDisplayError(errorMessage(e));
		}
	}

	function openHistory() {
		setHistoryOpen(true);
		void history.load();
	}

	function applyEntry(entry: HistoryEntry) {
		dispatch({
			type: "load",
			frame: unflattenFrame(entry.data, entry.rows, entry.columns),
		});
		setHistoryOpen(false);
	}

	function pickEntry(index: number) {
		const entry = history.entries[index];
		if (!entry) return;
		// Tamanho diferente do atual: só segue depois do aviso da sobrescrita (ADR 0005).
		if (entry.rows !== settings.rows || entry.columns !== settings.cols)
			setPendingEntry(entry);
		else applyEntry(entry);
	}

	function confirmPending() {
		const entry = pendingEntry;
		if (!entry) return;
		setPendingEntry(null);
		handleSettings({ rows: entry.rows, cols: entry.columns, override: true });
		applyEntry(entry);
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
					{tab === "frame" ? (
						<DisplayControl
							frame={frame}
							dispatch={dispatch}
							status={status}
							onSend={() => send(frame, settings.rows, settings.cols)}
						/>
					) : tab === "animacao" ? (
						<AnimationPanel
							state={animation}
							dispatch={dispatchAnimation}
							status={animationStatus}
							onSend={() =>
								sendAnimationAction(
									{
										frames: animation.frames,
										frameMs: animation.frameMs,
										repeat: effectiveRepeat(animation.repeat),
									},
									settings.rows,
									settings.cols,
								)
							}
						/>
					) : (
						<SettingsPanel
							settings={settings}
							onChange={handleSettings}
							onOverrideChange={handleOverrideChange}
							onLogout={onLogout}
						/>
					)}
				</div>
			</GlassSurface>
			<motion.button
				type="button"
				onClick={openHistory}
				{...reveal(1.4, 0.6)}
				className="glass fixed bottom-4 left-4 flex items-center gap-2 rounded-full px-5 py-3 text-sm font-medium text-neutral-800 outline-none transition-colors hover:text-neutral-950 focus-visible:ring-2 focus-visible:ring-black/60 md:top-1/2 md:bottom-auto md:-translate-y-1/2"
			>
				<svg
					aria-hidden="true"
					viewBox="0 0 24 24"
					className="size-4"
					fill="none"
					stroke="currentColor"
					strokeWidth="2"
					strokeLinecap="round"
					strokeLinejoin="round"
				>
					<circle cx="12" cy="12" r="9" />
					<path d="M12 7v5l3 2" />
				</svg>
				Histórico
			</motion.button>
			<CarouselOverlay
				open={historyOpen}
				loading={history.loading}
				items={history.items}
				aspectRatio={frameSvgAspectRatio(settings.rows, settings.cols)}
				direction="left"
				label="Histórico de quadros"
				emptyMessage="Nenhum quadro enviado ainda"
				onSelect={pickEntry}
				onClose={() => {
					if (!pendingEntry) setHistoryOpen(false);
				}}
			/>
			<ConfirmModal
				open={pendingEntry !== null}
				title="Quadro de outro tamanho"
				message={`Este quadro é ${pendingEntry?.rows}×${pendingEntry?.columns}, diferente do tamanho atual (${settings.rows}×${settings.cols}). Carregá-lo sobrescreve o tamanho do display, e quadros de outro tamanho são recusados no envio se não combinarem com o display físico. Deseja continuar?`}
				confirmLabel="Carregar"
				onConfirm={confirmPending}
				onCancel={() => setPendingEntry(null)}
			/>
			<ErrorModal
				message={displayError ?? sendError ?? animationError}
				onClose={() => {
					setDisplayError(null);
					dismissError();
					dismissAnimationError();
				}}
			/>
		</main>
	);
}
