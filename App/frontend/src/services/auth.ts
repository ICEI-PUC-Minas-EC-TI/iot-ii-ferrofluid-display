export type SignupData = { email: string; username: string; password: string };

export type Login = (identifier: string, password: string) => Promise<void>;
export type Signup = (data: SignupData) => Promise<void>;

export const AUTH_DELAY_MS = 500;

// Mocks: ainda não há backend; a única validação é feita pelos formulários (campos preenchidos).
export const login: Login = () =>
	new Promise((resolve) => setTimeout(resolve, AUTH_DELAY_MS));

export const signup: Signup = () =>
	new Promise((resolve) => setTimeout(resolve, AUTH_DELAY_MS));
