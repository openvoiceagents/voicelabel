// A problem with what someone sent: its message is shown to them, with this HTTP status.
export class InputError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}
