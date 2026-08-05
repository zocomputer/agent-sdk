// The Zo built-in sandbox: eve's native sandbox slot, backed by the control
// plane. The runtime holds no provider key — zoSandbox() asks apps/api
// (ZO_API_URL) for a scoped, short-lived SSH session, authenticated by the
// runtime's Vercel OIDC credential (legacy ZO_AGENT_TOKEN only as a fallback).
// One sandbox per eve session, reattached on reply. See
// plans/rc2/sandbox-per-session.md.
import { zoSandbox } from "@zocomputer/agent-sdk/sandbox";

export default zoSandbox();
