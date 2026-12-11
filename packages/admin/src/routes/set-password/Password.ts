export const MIN_LENGTH = 16;

function hasSymbol(value: string): boolean {
	return /[\^&$()?,!£*@~#]{1,}/.test(value);
}

function hasCapital(value: string): boolean {
	return /[A-Z]/.test(value);
}

function hasNumber(value: string): boolean {
	return /[1-9]/.test(value);
}

function isLongEnough(value: string): boolean {
	return value.length >= MIN_LENGTH;
}

function isValid(value: string): boolean {
	return hasSymbol(value) && hasCapital(value) && hasNumber(value) && isLongEnough(value);
}

const Password = {
	hasSymbol,
	hasCapital,
	hasNumber,
	isLongEnough,
	isValid
};

export default Password;
