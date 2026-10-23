import type { RefObject } from "react";
import { FERROFLUID } from "./ferrofluid";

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
				id={FERROFLUID.filterId}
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
					values={FERROFLUID.thresholdMatrix}
					result="goo"
				/>
				<feGaussianBlur
					in="goo"
					stdDeviation={FERROFLUID.softBlur}
					result="soft"
				/>
				<feSpecularLighting
					in="soft"
					surfaceScale={FERROFLUID.surfaceScale}
					specularConstant={FERROFLUID.specularConstant}
					specularExponent={FERROFLUID.specularExponent}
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
