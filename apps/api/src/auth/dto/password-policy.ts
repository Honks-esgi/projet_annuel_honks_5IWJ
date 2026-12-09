// cnil policy bcrypt limit
export const PASSWORD_PATTERN =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{12,72}$/;

export const PASSWORD_MESSAGE =
  'password must be 12-72 characters with a lowercase, an uppercase, a digit and a symbol';
