/**
 * @agentarmy/connectors
 * Social platform connectors for posting content.
 */

// Errors
export {
  ConnectorAuthError,
  ConnectorRateLimitError,
  ConnectorUnavailableError,
  ConnectorValidationError,
} from "./errors.js";

// LinkedIn
export { postTextToOrganization, postTextAsMember } from "./linkedin.js";
export type {
  LinkedInPostRequest,
  LinkedInPostResult,
  LinkedInMemberPostRequest,
  LinkedInMemberPostResult,
} from "./linkedin.js";

// Facebook
export { postTextToFacebookPage } from "./facebook.js";
export type {
  FacebookPagePostRequest,
  FacebookPagePostResult,
} from "./facebook.js";
