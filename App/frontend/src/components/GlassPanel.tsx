import type { ReactNode } from "react";

type GlassPanelProps = {
	children: ReactNode;
	className?: string;
};

export function GlassPanel({ children, className = "" }: GlassPanelProps) {
	return (
		<div className={`glass rounded-3xl p-5 sm:p-7 ${className}`}>
			{children}
		</div>
	);
}
