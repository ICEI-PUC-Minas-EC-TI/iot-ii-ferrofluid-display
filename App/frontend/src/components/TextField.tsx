import { type InputHTMLAttributes, useId } from "react";

type TextFieldProps = Omit<
	InputHTMLAttributes<HTMLInputElement>,
	"className"
> & {
	label: string;
	error?: string;
};

export function TextField({ label, error, id, ...input }: TextFieldProps) {
	const autoId = useId();
	const inputId = id ?? autoId;
	const errorId = `${inputId}-erro`;
	return (
		<div className="flex flex-col gap-2">
			<label htmlFor={inputId} className="text-sm font-medium text-neutral-800">
				{label}
			</label>
			<input
				{...input}
				id={inputId}
				aria-invalid={error ? true : undefined}
				aria-describedby={error ? errorId : undefined}
				className={`rounded-xl border bg-white/60 px-4 py-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-black/60 ${error ? "border-red-600/60" : "border-black/15"}`}
			/>
			{error && (
				<p id={errorId} className="text-xs text-red-700">
					{error}
				</p>
			)}
		</div>
	);
}
