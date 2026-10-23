import { type HTMLMotionProps, motion } from "motion/react";

type Tab = { id: string; label: string };

type TabBarProps = {
	tabs: Tab[];
	value: string;
	onChange: (id: string) => void;
	motionProps?: Omit<HTMLMotionProps<"div">, "className" | "children" | "role">;
};

export function TabBar({ tabs, value, onChange, motionProps }: TabBarProps) {
	return (
		<motion.div
			{...motionProps}
			role="tablist"
			className="glass relative flex gap-1 rounded-full p-1"
		>
			{tabs.map((tab) => {
				const active = tab.id === value;
				return (
					<button
						key={tab.id}
						type="button"
						role="tab"
						id={`tab-${tab.id}`}
						aria-selected={active}
						aria-controls={`painel-${tab.id}`}
						onClick={() => onChange(tab.id)}
						className={`relative flex-1 rounded-full px-5 py-2 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-black/60 ${active ? "text-white" : "text-neutral-800"}`}
					>
						{active && (
							<motion.span
								layoutId="tab-indicator"
								className="absolute inset-0 rounded-full bg-neutral-900"
								transition={{ type: "spring", stiffness: 420, damping: 34 }}
							/>
						)}
						<span className="relative">{tab.label}</span>
					</button>
				);
			})}
		</motion.div>
	);
}
