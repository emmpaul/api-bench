export function treatUnreadableBodyAsMissing(
  _error: unknown,
  _request: unknown,
  _response: unknown,
  next: () => void,
) {
  next();
}
