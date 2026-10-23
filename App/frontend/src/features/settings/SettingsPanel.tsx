import { useEffect, useState } from "react";
import { Checkbox } from "../../components/Checkbox";
import { ConfirmModal } from "../../components/ConfirmModal";
import {
	clampDimension,
	DIMENSION_MAX,
	DIMENSION_MIN,
	type Settings,
} from "./settings";

type SettingsPanelProps = {
	settings: Settings;
	onChange: (next: Settings) => void;
	/** Liga ou desliga a sobrescrita; desligar busca o tamanho do backend de novo. */
	onOverrideChange: (enabled: boolean) => Promise<void>;
	onLogout: () => void;
};

type Field = "rows" | "cols";

const FIELDS: { field: Field; label: string }[] = [
	{ field: "cols", label: "Colunas" },
	{ field: "rows", label: "Linhas" },
];

export function SettingsPanel({
	settings,
	onChange,
	onOverrideChange,
	onLogout,
}: SettingsPanelProps) {
	const [confirming, setConfirming] = useState(false);
	const [busy, setBusy] = useState(false);
	// Rascunho em texto: permite apagar o campo ao digitar sem aplicar um valor inválido.
	const [draft, setDraft] = useState({
		rows: String(settings.rows),
		cols: String(settings.cols),
	});

	// O tamanho muda por fora quando a sobrescrita é desligada e o backend responde.
	useEffect(() => {
		setDraft({ rows: String(settings.rows), cols: String(settings.cols) });
	}, [settings.rows, settings.cols]);

	async function changeOverride(enabled: boolean) {
		setBusy(true);
		try {
			await onOverrideChange(enabled);
		} finally {
			setBusy(false);
		}
	}

	// Aplicar a cada tecla redimensionaria o quadro no meio da digitação e descartaria pixels
	// (digitar "20" por cima de "16" passa por cols=2). Por isso só aplica ao sair do campo ou com Enter.
	function commit(field: Field) {
		const text = draft[field];
		const valid = text.trim() !== "" && Number.isInteger(Number(text));
		const value = valid
			? clampDimension(Number(text), settings[field])
			: settings[field];
		setDraft((current) => ({ ...current, [field]: String(value) }));
		if (value !== settings[field]) onChange({ ...settings, [field]: value });
	}

	return (
		<div className="flex flex-col gap-5">
			<div className="grid grid-cols-2 gap-4">
				{FIELDS.map(({ field, label }) => (
					<label
						key={field}
						className="flex flex-col gap-2 text-sm font-medium text-neutral-800"
					>
						{label}
						<input
							type="number"
							inputMode="numeric"
							disabled={!settings.override}
							min={DIMENSION_MIN}
							max={DIMENSION_MAX}
							value={draft[field]}
							onChange={(event) =>
								setDraft((current) => ({
									...current,
									[field]: event.target.value,
								}))
							}
							onKeyDown={(event) => event.key === "Enter" && commit(field)}
							onBlur={() => commit(field)}
							className="rounded-xl border border-black/15 bg-white/60 px-4 py-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-black/60 disabled:opacity-60"
						/>
					</label>
				))}
			</div>
			<Checkbox
				label="Sobrescrever tamanho do display"
				checked={settings.override}
				disabled={busy}
				onChange={(event) =>
					event.target.checked ? setConfirming(true) : changeOverride(false)
				}
			/>
			<ConfirmModal
				open={confirming}
				title="Sobrescrever tamanho?"
				message="Mudar o tamanho do display pode gerar incompatibilidade com o seu display físico: quadros de outro tamanho serão recusados no envio. Deseja continuar?"
				confirmLabel="Sobrescrever"
				onCancel={() => setConfirming(false)}
				onConfirm={() => {
					setConfirming(false);
					changeOverride(true);
				}}
			/>
			<p className="text-xs text-neutral-600">
				Limites de {DIMENSION_MIN} a {DIMENSION_MAX} — valores de
				desenvolvimento, não do hardware.
			</p>
			<button
				type="button"
				onClick={onLogout}
				className="self-start rounded-2xl border border-black/15 bg-white/50 px-5 py-3 text-sm font-medium text-neutral-900 outline-none transition-colors hover:bg-white/70 focus-visible:ring-2 focus-visible:ring-black/60"
			>
				Sair
			</button>
		</div>
	);
}
