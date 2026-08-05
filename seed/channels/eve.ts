import { zoChannelAuth } from "@zocomputer/agent-sdk/channel-auth";
import { eveChannel } from "eve/channels/eve";

export default eveChannel({ auth: [...zoChannelAuth()] });
