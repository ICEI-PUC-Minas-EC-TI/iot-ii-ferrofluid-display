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
};

type Field = keyof Settings;

const FIELDS: { field: Field; label: string }[] = [
	{ field: "cols", label: "Colunas" },
	{ field: "rows", label: "Linhas" },
];

export function SettingsPanel({ settings, onChange }: SettingsPanelProps) {
	// Rascunho em texto: permite apagar o campo ao digitar sem aplicar um valor inválido.
	const [draft, setDraft] = useState({
		rows: String(settings.rows),
		cols: String(settings.cols),
	});

	function handleChange(field: Field, text: string) {
		setDraft((current) => ({ ...current, [field]: text }));
		if (text.trim() === "" || !Number.isInteger(Number(text))) return;
		onChange({
			...settings,
			[field]: clampDimension(Number(text), settings[field]),
		});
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
							onChange={(event) => handleChange(field, event.target.value)}
							onBlur={() =>
								setDraft((current) => ({
									...current,
									[field]: String(settings[field]),
								}))
							}
							className="rounded-xl border border-black/15 bg-white/60 px-4 py-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-black/60"
						/>
					</label>
				))}
			</div>
			<p className="text-xs text-neutral-600">
				Limites de {DIMENSION_MIN} a {DIMENSION_MAX} — valores de
				desenvolvimento, não do hardware.
			</p>
		</div>
	);
}
