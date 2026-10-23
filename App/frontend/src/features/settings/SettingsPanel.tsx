import { useState } from "react";
import {
	clampDimension,
	DIMENSION_MAX,
	DIMENSION_MIN,
	type Settings,
} from "./settings";

type SettingsPanelProps = {
	settings: Settings;
	onChange: (next: Settings) => void;
	onLogout: () => void;
};

type Field = keyof Settings;

const FIELDS: { field: Field; label: string }[] = [
	{ field: "cols", label: "Colunas" },
	{ field: "rows", label: "Linhas" },
];

export function SettingsPanel({
	settings,
	onChange,
	onLogout,
}: SettingsPanelProps) {
	// Rascunho em texto: permite apagar o campo ao digitar sem aplicar um valor inválido.
	const [draft, setDraft] = useState({
		rows: String(settings.rows),
		cols: String(settings.cols),
	});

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
							className="rounded-xl border border-black/15 bg-white/60 px-4 py-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-black/60"
						/>
					</label>
				))}
			</div>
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
