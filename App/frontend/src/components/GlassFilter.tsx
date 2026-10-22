export function GlassFilter() {
	return (
		<svg aria-hidden="true" width="0" height="0" className="absolute">
			<title>Filtro de refração do vidro</title>
			<filter id="liquid-glass" x="0%" y="0%" width="100%" height="100%">
				<feTurbulence
					type="fractalNoise"
					baseFrequency="0.008 0.012"
					numOctaves="2"
					seed="7"
					result="noise"
				/>
				<feGaussianBlur in="noise" stdDeviation="3" result="smooth" />
				<feDisplacementMap
					in="SourceGraphic"
					in2="smooth"
					scale="36"
					xChannelSelector="R"
					yChannelSelector="G"
				/>
			</filter>
		</svg>
	);
}
