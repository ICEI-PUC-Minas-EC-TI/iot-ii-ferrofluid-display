import { createFrame } from "../features/display-control/frame";
import { installFakeApi } from "../test/fakeApi";
import { flattenFrame, sendFrame, unflattenFrame } from "./sendFrame";

afterEach(() => vi.unstubAllGlobals());

describe("flattenFrame", () => {
	it("achata em ordem de linha com 0 e 1", () => {
		expect(
			flattenFrame([
				[true, false, false],
				[false, true, true],
			]),
		).toEqual([1, 0, 0, 0, 1, 1]);
	});
});

describe("unflattenFrame", () => {
	it("remonta o quadro em ordem de linha", () => {
		expect(unflattenFrame([1, 0, 0, 0, 1, 1], 2, 3)).toEqual([
			[true, false, false],
			[false, true, true],
		]);
	});

	it("é o inverso de flattenFrame", () => {
		const frame = createFrame(3, 4);
		frame[0][3] = true;
		frame[2][1] = true;
		expect(unflattenFrame(flattenFrame(frame), 3, 4)).toEqual(frame);
	});
});

describe("sendFrame", () => {
	it("posta {rows, columns, data}", async () => {
		const api = installFakeApi({ display: { rows: 2, columns: 3 } });
		const frame = createFrame(2, 3);
		frame[0][1] = true;
		await sendFrame(frame, 2, 3);
		expect(api.frames).toEqual([
			{ rows: 2, columns: 3, data: [0, 1, 0, 0, 0, 0] },
		]);
	});

	it("dimensão diferente da do display rejeita com dimensions_mismatch", async () => {
		installFakeApi({ display: { rows: 9, columns: 16 } });
		await expect(sendFrame(createFrame(2, 2), 2, 2)).rejects.toMatchObject({
			code: "dimensions_mismatch",
			status: 422,
		});
	});
});
