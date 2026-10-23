import { validateLogin, validateSignup } from "./validation";

const signup = {
	email: "ana@exemplo.com",
	username: "ana",
	password: "segredo123",
	confirm: "segredo123",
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

	it.each(["ab", "ana silva", "ana@x", "a".repeat(33), "ana!"])(
		"rejeita usuário %j",
		(username) => {
			expect(validateSignup({ ...signup, username }).username).toBeDefined();
		},
	);

	it("aceita usuário com maiúsculas, que o backend normaliza", () => {
		expect(validateSignup({ ...signup, username: "Ana_S.1-x" })).toEqual({});
	});

	it("rejeita senha curta ou maior que 72 bytes", () => {
		const curta = "1234567";
		expect(
			validateSignup({ ...signup, password: curta, confirm: curta }).password,
		).toBeDefined();
		const longa = "é".repeat(37);
		expect(
			validateSignup({ ...signup, password: longa, confirm: longa }).password,
		).toBeDefined();
		const limite = "a".repeat(72);
		expect(
			validateSignup({ ...signup, password: limite, confirm: limite }),
		).toEqual({});
	});

	it("exige todos os campos", () => {
		expect(
			Object.keys(
				validateSignup({ email: "", username: "", password: "", confirm: "" }),
			),
		).toHaveLength(4);
	});
});
