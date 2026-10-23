import { type HTMLMotionProps, motion } from "motion/react";
import {
	Fragment,
	type ReactNode,
	useEffect,
	useId,
	useRef,
	useState,
} from "react";

type GlassSurfaceProps = {
	children: ReactNode;
	className?: string;
	borderRadius?: number;
	/** Força da curvatura na borda; negativo puxa a imagem para dentro. */
	distortionScale?: number;
	/** Largura da borda que curva a imagem, como fração do lado menor. */
	borderWidth?: number;
	/** Suavidade da transição entre a borda e o centro, em px. */
	blur?: number;
	/** Brilho do centro, em %; 50 não distorce. */
	brightness?: number;
	/** Quanto o centro segura a imagem parada, de 0 a 1. */
	opacity?: number;
	/** Desfoque da luz que atravessa o vidro. */
	displace?: number;
	redOffset?: number;
	greenOffset?: number;
	blueOffset?: number;
	/** Opacidade da película fosca sobre o vidro, de 0 a 1. */
	backgroundOpacity?: number;
	saturation?: number;
	/** Animação do próprio vidro (entrada/saída); opacity aqui, e não num ancestral, preserva a refração. */
	motionProps?: Omit<
		HTMLMotionProps<"div">,
		"ref" | "style" | "className" | "children"
	>;
};

type Size = { width: number; height: number };

function buildDisplacementMap(
	{ width, height }: Size,
	id: string,
	radius: number,
	borderWidth: number,
	blur: number,
	brightness: number,
	opacity: number,
) {
	const edge = Math.min(width, height) * (borderWidth * 0.5);
	const svg = `
		<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
			<defs>
				<linearGradient id="red-${id}" x1="100%" y1="0%" x2="0%" y2="0%">
					<stop offset="0%" stop-color="#0000"/>
					<stop offset="100%" stop-color="red"/>
				</linearGradient>
				<linearGradient id="blue-${id}" x1="0%" y1="0%" x2="0%" y2="100%">
					<stop offset="0%" stop-color="#0000"/>
					<stop offset="100%" stop-color="blue"/>
				</linearGradient>
				<filter id="soft-${id}" filterUnits="userSpaceOnUse" x="0" y="0" width="${width}" height="${height}" color-interpolation-filters="sRGB">
					<feGaussianBlur stdDeviation="${blur}" />
				</filter>
			</defs>
			<rect width="${width}" height="${height}" fill="black"/>
			<rect width="${width}" height="${height}" rx="${radius}" fill="url(#red-${id})"/>
			<rect width="${width}" height="${height}" rx="${radius}" fill="url(#blue-${id})" style="mix-blend-mode: difference"/>
			<rect x="${edge}" y="${edge}" width="${width - edge * 2}" height="${height - edge * 2}" rx="${radius}" fill="hsl(0 0% ${brightness}% / ${opacity})" filter="url(#soft-${id})"/>
		</svg>`;
	return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/**
 * Superfície de vidro: refração na borda via `backdrop-filter: url()` (Chromium) e vidro fosco nos
 * demais navegadores (a escolha é feita em CSS, em `.glass-surface`). Mantém altura automática.
 */
export function GlassSurface({
	children,
	className = "",
	borderRadius = 24,
	distortionScale = -120,
	borderWidth = 0.07,
	blur = 11,
	brightness = 50,
	opacity = 0.93,
	displace = 0.5,
	redOffset = 0,
	greenOffset = 10,
	blueOffset = 20,
	backgroundOpacity = 0.1,
	saturation = 1.4,
	motionProps,
}: GlassSurfaceProps) {
	const id = useId().replace(/:/g, "-");
	const filterId = `glass-surface-${id}`;
	const ref = useRef<HTMLDivElement>(null);
	const [size, setSize] = useState<Size | null>(null);

	useEffect(() => {
		const element = ref.current;
		if (!element || typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(() =>
			setSize({ width: element.offsetWidth, height: element.offsetHeight }),
		);
		observer.observe(element);
		return () => observer.disconnect();
	}, []);

	const map =
		size && size.width > 0 && size.height > 0
			? buildDisplacementMap(
					size,
					id,
					borderRadius,
					borderWidth,
					blur,
					brightness,
					opacity,
				)
			: undefined;

	return (
		<motion.div
			{...motionProps}
			ref={ref}
			className={`glass-surface ${className}`}
			style={
				{
					borderRadius,
					"--glass-frost": backgroundOpacity,
					"--glass-saturation": saturation,
					"--glass-filter": `url(#${filterId})`,
				} as React.CSSProperties
			}
		>
			<svg aria-hidden="true" className="glass-surface__filter">
				<title>Filtro de refração do vidro</title>
				<filter
					id={filterId}
					colorInterpolationFilters="sRGB"
					x="0%"
					y="0%"
					width="100%"
					height="100%"
				>
					<feImage
						href={map}
						x="0"
						y="0"
						width="100%"
						height="100%"
						preserveAspectRatio="none"
						result="map"
					/>
					{[
						{
							name: "red",
							offset: redOffset,
							row: "1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0",
						},
						{
							name: "green",
							offset: greenOffset,
							row: "0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0",
						},
						{
							name: "blue",
							offset: blueOffset,
							row: "0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0",
						},
					].map(({ name, offset, row }) => (
						<Fragment key={name}>
							<feDisplacementMap
								in="SourceGraphic"
								in2="map"
								scale={distortionScale + offset}
								xChannelSelector="R"
								yChannelSelector="G"
								result={`${name}-shift`}
							/>
							<feColorMatrix
								in={`${name}-shift`}
								type="matrix"
								values={row}
								result={name}
							/>
						</Fragment>
					))}
					<feBlend in="red" in2="green" mode="screen" result="rg" />
					<feBlend in="rg" in2="blue" mode="screen" result="output" />
					<feGaussianBlur in="output" stdDeviation={displace} />
				</filter>
			</svg>
			<span className="glass-surface__sheen" aria-hidden="true" />
			<div className="relative z-10 p-5 sm:p-7">{children}</div>
		</motion.div>
	);
}
