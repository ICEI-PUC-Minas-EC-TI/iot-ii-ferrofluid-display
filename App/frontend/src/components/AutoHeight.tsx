import { motion } from "motion/react";
import { type ReactNode, useEffect, useRef, useState } from "react";

/** Anima a altura do contêiner quando o conteúdo muda de tamanho. */
export function AutoHeight({ children }: { children: ReactNode }) {
	const ref = useRef<HTMLDivElement>(null);
	const [height, setHeight] = useState<number>();

	useEffect(() => {
		const element = ref.current;
		if (!element || typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(() => setHeight(element.offsetHeight));
		observer.observe(element);
		return () => observer.disconnect();
	}, []);

	// -m-1/p-1: folga para o anel de foco dos campos não ser cortado pelo overflow.
	return (
		<motion.div
			className="-m-1 overflow-hidden p-1"
			initial={false}
			animate={height === undefined ? undefined : { height: height + 8 }}
			transition={{ duration: 0.35, ease: "easeInOut" }}
		>
			<div ref={ref}>{children}</div>
		</motion.div>
	);
}
