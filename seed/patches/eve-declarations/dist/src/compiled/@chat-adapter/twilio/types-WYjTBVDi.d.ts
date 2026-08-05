import { TwilioCredential } from './api.js';

type TwilioHeaderValue = readonly string[] | string | null | undefined;
type TwilioHeaders = Headers | Iterable<readonly [string, string]> | Record<string, TwilioHeaderValue>;
type TwilioWebhookUrl = string | ((request: Request) => Promise<string> | string);
type TwilioWebhookVerifier = (request: Request, body: string) => Promise<boolean | string> | boolean | string;
interface TwilioVerifyOptions {
    authToken?: TwilioCredential;
    webhookUrl?: TwilioWebhookUrl;
    webhookVerifier?: TwilioWebhookVerifier;
}
interface TwilioReadOptions extends TwilioVerifyOptions {
}
interface TwilioVerifiedRequest {
    body: string;
    params: URLSearchParams;
}
interface TwilioTextPayload {
    accountSid?: string;
    body: string;
    from: string;
    media: TwilioMediaPayload[];
    messageSid?: string;
    raw: URLSearchParams;
    to: string;
}
interface TwilioStatusPayload {
    accountSid?: string;
    from?: string;
    messageSid?: string;
    messageStatus: string;
    raw: URLSearchParams;
    to?: string;
}
interface TwilioUnsupportedPayload {
    kind: "unsupported";
    raw: URLSearchParams;
}
interface TwilioMediaPayload {
    contentType?: string;
    url: string;
}
type TwilioWebhookPayload = ({
    kind: "status";
} & TwilioStatusPayload) | ({
    kind: "text";
} & TwilioTextPayload) | TwilioUnsupportedPayload;
declare class TwilioWebhookError extends Error {
    constructor(message: string);
}
declare class TwilioWebhookParseError extends TwilioWebhookError {
    constructor(message: string);
}
declare class TwilioWebhookVerificationError extends TwilioWebhookError {
    constructor(message: string);
}

export { type TwilioWebhookPayload as T, type TwilioWebhookUrl as a, type TwilioWebhookVerifier as b, type TwilioMediaPayload as c, type TwilioVerifyOptions as d, type TwilioVerifiedRequest as e, type TwilioReadOptions as f, type TwilioHeaderValue as g, type TwilioHeaders as h, type TwilioStatusPayload as i, type TwilioTextPayload as j, type TwilioUnsupportedPayload as k, TwilioWebhookError as l, TwilioWebhookParseError as m, TwilioWebhookVerificationError as n };
