import type { ExternalStateDeclaration } from "../../src/state.ts";
import {
  createStateSqlClient,
  requestStateSqlHandle,
  type StateSqlClient,
  type StateSqlCloudClient,
  type StateSqlCloudHandle,
  type StateSqlEngine,
  type StateSqlFetch,
  type StateSqlHandle,
  type StateSqlLocalRequestAuth,
} from "../../src/state-sql.ts";
import { AGENT_TOKEN_ENV } from "../runtime-auth/index.ts";
import {
  type AmbientSessionParent,
  ambientEveSessionId,
  ambientSessionCapability,
  ambientSessionParent,
} from "./ambient";

const DEFAULT_API_URL = "http://api.zo.localhost:4000";

/** Options for opening a declaration-bound provider-neutral SQL client. */
export interface ZoStateSqlOptions {
  readonly apiBaseUrl?: string;
  readonly fetch?: StateSqlFetch;
  readonly agentToken?: string;
  readonly ambientParent?: () => AmbientSessionParent | null;
  readonly ambientSessionId?: () => string | null;
  readonly ambientCapability?: () => string | undefined;
  readonly createCloudClient?: (handle: StateSqlCloudHandle) => StateSqlCloudClient;
  readonly now?: () => Date;
  readonly refreshWindowMs?: number;
}

/**
 * Open a named SQL declaration. The client hides whether the binding resolves
 * to Turso Cloud or a dedicated Daytona database and latches the root session
 * identity across handle refreshes.
 */
export function zoStateSql(
  declaration: ExternalStateDeclaration,
  options: ZoStateSqlOptions = {},
): StateSqlClient {
  if (declaration.interface !== "sql") {
    throw new Error(
      `zoStateSql: declaration "${declaration.name}" has interface "${declaration.interface}" — only "sql" declarations are supported`,
    );
  }
  const engine = sqlEngine(declaration.suggestedDefaults?.engine);
  const partition = declaration.suggestedDefaults?.partition ?? "none";
  if (partition !== "none" && partition !== "user") {
    throw new Error(`zoStateSql: SQL declarations do not support partition "${partition}"`);
  }
  if (engine === "sandbox-daytona" && partition !== "none") {
    throw new Error(`zoStateSql: Daytona SQL currently requires partition "none"`);
  }
  const fetcher = options.fetch ?? fetch;
  const readAmbientParent = options.ambientParent ?? ambientSessionParent;
  const readAmbientSessionId = options.ambientSessionId ?? ambientEveSessionId;
  const readAmbientCapability = options.ambientCapability ?? ambientSessionCapability;

  let latchedSessionKey: string | null =
    readAmbientParent()?.rootSessionId ?? readAmbientSessionId();
  const brokerSessionKey = (): string | null => {
    latchedSessionKey ??= readAmbientParent()?.rootSessionId ?? readAmbientSessionId();
    return latchedSessionKey;
  };
  let latchedCapability: string | undefined = readAmbientCapability();
  const brokerSessionCapability = (): string | undefined => {
    latchedCapability ??= readAmbientCapability();
    return latchedCapability;
  };
  const agentToken = (options.agentToken ?? process.env[AGENT_TOKEN_ENV])?.trim() || undefined;
  let currentRequestAuth: StateSqlLocalRequestAuth = {};
  const resolveRequestAuth = (): StateSqlLocalRequestAuth => {
    const sessionKey = brokerSessionKey();
    const sessionCapability = brokerSessionCapability();
    return {
      ...(agentToken === undefined ? {} : { agentToken }),
      ...(sessionKey === null ? {} : { eveSessionKey: sessionKey }),
      ...(sessionCapability === undefined ? {} : { sessionCapability }),
    };
  };

  const loadHandle = async (): Promise<StateSqlHandle> => {
    currentRequestAuth = resolveRequestAuth();
    return await requestStateSqlHandle({
      fetch: fetcher,
      apiBaseUrl: options.apiBaseUrl ?? process.env.ZO_API_URL ?? DEFAULT_API_URL,
      declarationName: declaration.name,
      access: declaration.access,
      ...currentRequestAuth,
      suggestedDefaults: { engine, partition },
    });
  };

  return createStateSqlClient({
    loadHandle,
    fetch: fetcher,
    localRequestAuth: () => currentRequestAuth,
    ...(options.createCloudClient === undefined ? {} : { createCloudClient: options.createCloudClient }),
    ...(options.now === undefined ? {} : { now: options.now }),
    ...(options.refreshWindowMs === undefined ? {} : { refreshWindowMs: options.refreshWindowMs }),
  });
}

function sqlEngine(value: string | undefined): StateSqlEngine {
  if (value === undefined) return "turso-cloud";
  if (value === "turso-cloud" || value === "sandbox-daytona") return value;
  throw new Error(`zoStateSql: unsupported SQL engine "${value}"`);
}
