import type { InputHTMLAttributes } from "react";

type CheckboxProps = Omit<
	InputHTMLAttributes<HTMLInputElement>,
	"className" | "type"
> & { label: string };

export function Checkbox({ label, ...input }: CheckboxProps) {
	return (
		<label className="flex cursor-pointer items-center gap-3 text-sm text-neutral-800">
			<input
				{...input}
				type="checkbox"
				className="size-5 shrink-0 cursor-pointer appearance-none rounded-md border border-black/25 bg-white/60 outline-none transition-colors checked:border-neutral-900 checked:bg-neutral-900 checked:bg-[url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2016%2016%22%20fill%3D%22none%22%20stroke%3D%22white%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22M3.5%208.5l3%203%206-7%22%2F%3E%3C%2Fsvg%3E')] checked:bg-center checked:bg-no-repeat focus-visible:ring-2 focus-visible:ring-black/60"
			/>
			{label}
		</label>
	);
}
