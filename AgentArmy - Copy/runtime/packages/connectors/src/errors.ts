/**
 * Typed errors for @agentarmy/connectors.
 */

export class ConnectorAuthError extends Error {
  constructor(platform: string, message?: string) {
    super(message ?? `${platform} connector not authenticated`);
    this.name = "ConnectorAuthError";
    Object.setPrototypeOf(this, ConnectorAuthError.prototype);
  }
}

export class ConnectorRateLimitError extends Error {
  readonly retryAfter?: number;
  constructor(platform: string, retryAfter?: number) {
    super(`${platform} rate limit exceeded${retryAfter ? `, retry after ${retryAfter}s` : ""}`);
    this.name = "ConnectorRateLimitError";
    this.retryAfter = retryAfter;
    Object.setPrototypeOf(this, ConnectorRateLimitError.prototype);
  }
}

export class ConnectorUnavailableError extends Error {
  constructor(platform: string, message?: string) {
    super(message ?? `${platform} connector unavailable`);
    this.name = "ConnectorUnavailableError";
    Object.setPrototypeOf(this, ConnectorUnavailableError.prototype);
  }
}

export class ConnectorValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConnectorValidationError";
    Object.setPrototypeOf(this, ConnectorValidationError.prototype);
  }
}
