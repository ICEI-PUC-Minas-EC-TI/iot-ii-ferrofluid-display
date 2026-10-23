import { useCallback, useMemo, useRef, useState } from "react";
import type { CarouselItem } from "../../components/CircularCarousel";
import { errorMessage } from "../../services/errorMessages";
import { getHistory, type HistoryEntry } from "../../services/frames";
import { unflattenFrame } from "../../services/sendFrame";
import { frameToSvgUrl } from "../display-control/frameSvg";

const dateFormat = new Intl.DateTimeFormat("pt-BR", {
	day: "2-digit",
	month: "2-digit",
	hour: "2-digit",
	minute: "2-digit",
});

/**
 * Busca o histórico a cada abertura e entrega os cards do carrossel. A imagem de cada quadro é
 * gerada uma vez por `id` (e proporção) e guardada.
 */
export function useHistory(
	aspectRatio: number,
	onError: (message: string) => void,
) {
	const [entries, setEntries] = useState<HistoryEntry[]>([]);
	const [loading, setLoading] = useState(false);
	const images = useRef(new Map<string, string>());
	const request = useRef(0);
	const onErrorRef = useRef(onError);
	onErrorRef.current = onError;

	const load = useCallback(async () => {
		const id = ++request.current;
		setLoading(true);
		try {
			const items = await getHistory();
			if (id !== request.current) return;
			setEntries(items);
		} catch (e) {
			if (id !== request.current) return;
			setEntries([]);
			onErrorRef.current(errorMessage(e));
		} finally {
			if (id === request.current) setLoading(false);
		}
	}, []);

	const items = useMemo<CarouselItem[]>(
		() =>
			entries.map((entry) => {
				const key = `${entry.id}:${aspectRatio}`;
				let src = images.current.get(key);
				if (!src) {
					src = frameToSvgUrl(
						unflattenFrame(entry.data, entry.rows, entry.columns),
						{ aspectRatio },
					);
					images.current.set(key, src);
				}
				return {
					src,
					alt: `Quadro de ${dateFormat.format(new Date(entry.createdAt))}`,
				};
			}),
		[entries, aspectRatio],
	);

	return { entries, items, loading, load };
}
