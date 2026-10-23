import { validateLogin, validateSignup } from "./validation";

const signup = {
	email: "ana@exemplo.com",
	username: "ana",
	password: "segredo",
	confirm: "segredo",
};

describe("validateLogin", () => {
	it("aceita os dois campos preenchidos", () => {
		expect(validateLogin({ identifier: "ana", password: "x" })).toEqual({});
	});

	it("exige os dois campos, ignorando espaços no login", () => {
		expect(validateLogin({ identifier: "  ", password: "" })).toEqual({
			identifier: expect.any(String),
			password: expect.any(String),
		});
	});
});

describe("validateSignup", () => {
	it("aceita dados válidos", () => {
		expect(validateSignup(signup)).toEqual({});
	});

	it("rejeita email sem formato de email", () => {
		expect(
			validateSignup({ ...signup, email: "ana@exemplo" }).email,
		).toBeDefined();
		expect(validateSignup({ ...signup, email: "ana" }).email).toBeDefined();
	});

	it("rejeita confirmação diferente da senha", () => {
		expect(
			validateSignup({ ...signup, confirm: "outra" }).confirm,
		).toBeDefined();
	});

	it("exige todos os campos", () => {
		expect(
			Object.keys(
				validateSignup({ email: "", username: "", password: "", confirm: "" }),
			),
		).toHaveLength(4);
	});
});
