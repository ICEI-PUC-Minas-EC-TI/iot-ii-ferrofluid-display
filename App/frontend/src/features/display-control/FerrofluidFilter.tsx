import type { RefObject } from "react";

type FerrofluidFilterProps = {
	lightRef: RefObject<SVGFEPointLightElement | null>;
	blurRef: RefObject<SVGFEGaussianBlurElement | null>;
};

/**
 * Funde os blobs vizinhos numa mancha só (desfoque + limiar no alfa) e acende a superfície com uma
 * luz pontual: a luz e o desfoque são ajustados por `useFerrofluidLight`, sem passar pelo React.
 */
export function FerrofluidFilter({ lightRef, blurRef }: FerrofluidFilterProps) {
	return (
		<svg aria-hidden="true" width="0" height="0" className="absolute">
			<filter
				id="ferrofluid-goo"
				x="-5%"
				y="-5%"
				width="110%"
				height="110%"
				colorInterpolationFilters="sRGB"
			>
				<feGaussianBlur
					id="ferrofluid-blur"
					ref={blurRef}
					in="SourceGraphic"
					stdDeviation="7"
					result="blur"
				/>
				<feColorMatrix
					in="blur"
					type="matrix"
					values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"
					result="goo"
				/>
				<feGaussianBlur in="goo" stdDeviation="2.5" result="soft" />
				<feSpecularLighting
					in="soft"
					surfaceScale="6"
					specularConstant="0.8"
					specularExponent="36"
					lightingColor="#ffffff"
					result="spec"
				>
					<fePointLight
						id="ferrofluid-light"
						ref={lightRef}
						x="0"
						y="0"
						z="200"
					/>
				</feSpecularLighting>
				<feComposite in="spec" in2="goo" operator="in" result="specIn" />
				<feComposite
					in="goo"
					in2="specIn"
					operator="arithmetic"
					k1="0"
					k2="1"
					k3="1"
					k4="0"
				/>
			</filter>
		</svg>
	);
}
