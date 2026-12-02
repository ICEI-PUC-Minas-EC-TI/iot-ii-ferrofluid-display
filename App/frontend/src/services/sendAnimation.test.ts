import { apiFetch } from "./api";
import { sendAnimation } from "./sendAnimation";

vi.mock("./api", () => ({ apiFetch: vi.fn() }));

const a = [true, false];
const b = [false, true];

beforeEach(() => vi.mocked(apiFetch).mockReset());

describe("sendAnimation", () => {
	it("posta {rows, columns, frame_ms, repeat, frames} com auth", async () => {
		vi.mocked(apiFetch).mockResolvedValue(undefined);
		await sendAnimation(
			{
				frames: [
					[a, b],
					[b, a],
				],
				frameMs: 500,
				repeat: 3,
			},
			2,
			2,
		);
		expect(apiFetch).toHaveBeenCalledWith("/animations", {
			method: "POST",
			auth: true,
			body: {
				rows: 2,
				columns: 2,
				frame_ms: 500,
				repeat: 3,
				frames: [
					[1, 0, 0, 1],
					[0, 1, 1, 0],
				],
			},
		});
	});

	it("preserva repeat null (até o limite)", async () => {
		vi.mocked(apiFetch).mockResolvedValue(undefined);
		await sendAnimation({ frames: [[a, b]], frameMs: 200, repeat: null }, 2, 2);
		expect(vi.mocked(apiFetch).mock.calls[0][1]?.body).toMatchObject({
			repeat: null,
		});
	});

	it("propaga a rejeição", async () => {
		vi.mocked(apiFetch).mockRejectedValueOnce(new Error("falhou"));
		const envio = sendAnimation(
			{ frames: [[a, b]], frameMs: 200, repeat: 1 },
			2,
			2,
		);
		await expect(envio).rejects.toThrow("falhou");
	});
});
