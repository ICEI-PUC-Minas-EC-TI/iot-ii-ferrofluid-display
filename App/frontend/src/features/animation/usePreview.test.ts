import { act, renderHook } from "@testing-library/react";
import { createFrame } from "../display-control/frame";
import { usePreview } from "./usePreview";

const frames = (n: number) =>
	Array.from({ length: n }, () => createFrame(2, 2));

describe("usePreview", () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it("começa parado", () => {
		const { result } = renderHook(() => usePreview(frames(2), 200, 2));
		expect(result.current).toMatchObject({ index: null, playing: false });
	});

	it("percorre 2 quadros x 2 repetições e volta a null no tempo total", () => {
		const { result } = renderHook(() => usePreview(frames(2), 200, 2));
		act(() => result.current.start());
		const vistos: (number | null)[] = [result.current.index];
		expect(result.current.playing).toBe(true);
		for (let i = 0; i < 3; i++) {
			act(() => {
				vi.advanceTimersByTime(200);
			});
			vistos.push(result.current.index);
		}
		expect(vistos).toEqual([0, 1, 0, 1]);
		act(() => {
			vi.advanceTimersByTime(199);
		});
		expect(result.current.playing).toBe(true);
		act(() => {
			vi.advanceTimersByTime(1);
		});
		expect(result.current).toMatchObject({ index: null, playing: false });
		expect(vi.getTimerCount()).toBe(0);
	});

	it("stop interrompe e limpa o timer", () => {
		const { result } = renderHook(() => usePreview(frames(2), 200, 2));
		act(() => result.current.start());
		act(() => {
			vi.advanceTimersByTime(200);
		});
		act(() => result.current.stop());
		expect(result.current).toMatchObject({ index: null, playing: false });
		expect(vi.getTimerCount()).toBe(0);
	});

	it("start de novo recomeça do zero", () => {
		const { result } = renderHook(() => usePreview(frames(2), 200, 2));
		act(() => result.current.start());
		act(() => {
			vi.advanceTimersByTime(200);
		});
		expect(result.current.index).toBe(1);
		act(() => result.current.start());
		expect(result.current.index).toBe(0);
		act(() => {
			vi.advanceTimersByTime(200);
		});
		expect(result.current.index).toBe(1);
		act(() => {
			vi.advanceTimersByTime(600);
		});
		expect(result.current.playing).toBe(false);
	});

	it("desmontar durante a prévia cancela o timer", () => {
		const { result, unmount } = renderHook(() => usePreview(frames(2), 200, 2));
		act(() => result.current.start());
		expect(vi.getTimerCount()).toBe(1);
		unmount();
		expect(vi.getTimerCount()).toBe(0);
	});

	it("funciona com 1 quadro", () => {
		const { result } = renderHook(() => usePreview(frames(1), 200, 1));
		act(() => result.current.start());
		expect(result.current).toMatchObject({ index: 0, playing: true });
		act(() => {
			vi.advanceTimersByTime(200);
		});
		expect(result.current).toMatchObject({ index: null, playing: false });
	});

	it("repeat null toca até o limite de 30 s", () => {
		const { result } = renderHook(() => usePreview(frames(1), 10_000, null));
		act(() => result.current.start());
		act(() => {
			vi.advanceTimersByTime(29_999);
		});
		expect(result.current.playing).toBe(true);
		act(() => {
			vi.advanceTimersByTime(1);
		});
		expect(result.current.playing).toBe(false);
	});

	it("trocar frames, frameMs ou repeat durante a prévia a interrompe", () => {
		const { result, rerender } = renderHook(
			({ f, ms }) => usePreview(f, ms, 2),
			{ initialProps: { f: frames(2), ms: 200 } },
		);
		act(() => result.current.start());
		rerender({ f: frames(3), ms: 200 });
		expect(result.current).toMatchObject({ index: null, playing: false });
		expect(vi.getTimerCount()).toBe(0);
	});

	it("start com frameMs 0 e repeat null não trava e não toca", () => {
		const { result } = renderHook(() => usePreview(frames(2), 0, null));
		act(() => result.current.start());
		expect(result.current).toMatchObject({ index: null, playing: false });
		expect(vi.getTimerCount()).toBe(0);
	});

	it("trocar frameMs durante a prévia a interrompe", () => {
		const { result, rerender } = renderHook(
			({ ms }) => usePreview(frames(2), ms, 2),
			{ initialProps: { ms: 200 } },
		);
		act(() => result.current.start());
		rerender({ ms: 300 });
		expect(result.current).toMatchObject({ index: null, playing: false });
		expect(vi.getTimerCount()).toBe(0);
	});

	it("trocar repeat durante a prévia a interrompe", () => {
		const { result, rerender } = renderHook(
			({ r }) => usePreview(frames(2), 200, r),
			{ initialProps: { r: 2 as number | null } },
		);
		act(() => result.current.start());
		rerender({ r: null });
		expect(result.current).toMatchObject({ index: null, playing: false });
		expect(vi.getTimerCount()).toBe(0);
	});

	it("depois do stop, index segue null mesmo passando tempo", () => {
		const { result } = renderHook(() => usePreview(frames(2), 200, 2));
		act(() => result.current.start());
		act(() => result.current.stop());
		act(() => {
			vi.advanceTimersByTime(5000);
		});
		expect(result.current).toMatchObject({ index: null, playing: false });
	});
});
