export type ErrorType = string | object;
type Ok<T> = { ok: T; err: null };
type Err<E extends ErrorType> = { ok: null; err: E };
export type Result<T, E extends ErrorType> = Ok<T> | Err<E>;

function Err(error: ErrorType): void {
	throw new Error(error.toString());
}

function Ok<T>(result: T): T {
	return result;
}

export async function tryCatchAsync<T, E extends ErrorType>(
	fn: (ok: typeof Ok, err: typeof Err) => Promise<T>
): Promise<Result<T, E>> {
	try {
		const result = await fn(Ok, Err);
		return { ok: result, err: null };
	} catch (err) {
		return { ok: null, err: err as E };
	}
}
