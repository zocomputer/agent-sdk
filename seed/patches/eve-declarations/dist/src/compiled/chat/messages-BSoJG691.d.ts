import { WORKFLOW_SERIALIZE, WORKFLOW_DESERIALIZE } from './_workflow-serde.js';
import { Root } from './_mdast.js';
import { Q as ChatElement, C as CardElement, a8 as ModalElement, ag as SelectOptionElement } from './jsx-runtime-_JEEAotp.js';

/**
 * Message class with serialization support for workflow engines.
 */

/**
 * Input data for creating a Message instance.
 * Use this interface when constructing Message objects.
 */
interface MessageData<TRawMessage = unknown> {
    /** Attachments */
    attachments: Attachment[];
    /** Message author */
    author: Author;
    /** Structured formatting as an AST (mdast Root) */
    formatted: FormattedContent;
    /** Unique message ID */
    id: string;
    /** Whether the bot is @-mentioned in this message */
    isMention?: boolean;
    /** Links found in the message */
    links?: LinkPreview[];
    /** Message metadata */
    metadata: MessageMetadata;
    /** Platform-specific raw payload (escape hatch) */
    raw: TRawMessage;
    /** Plain text content (all formatting stripped) */
    text: string;
    /** Thread this message belongs to */
    threadId: string;
}
/**
 * Serialized message data for passing to external systems (e.g., workflow engines).
 * Dates are converted to ISO strings, and non-serializable fields are omitted.
 */
interface SerializedMessage {
    _type: "chat:Message";
    attachments: Array<{
        type: "image" | "file" | "video" | "audio";
        url?: string;
        name?: string;
        mimeType?: string;
        size?: number;
        width?: number;
        height?: number;
        fetchMetadata?: Record<string, string>;
    }>;
    author: {
        userId: string;
        userName: string;
        fullName: string;
        isBot: boolean | "unknown";
        isMe: boolean;
    };
    formatted: Root;
    id: string;
    isMention?: boolean;
    links?: Array<{
        url: string;
        title?: string;
        description?: string;
        imageUrl?: string;
        siteName?: string;
    }>;
    metadata: {
        dateSent: string;
        edited: boolean;
        editedAt?: string;
    };
    raw: unknown;
    text: string;
    threadId: string;
}
/**
 * A chat message with serialization support for workflow engines.
 *
 * @example
 * ```typescript
 * // Create a message
 * const message = new Message({
 *   id: "msg-1",
 *   threadId: "slack:C123:1234.5678",
 *   text: "Hello world",
 *   formatted: parseMarkdown("Hello world"),
 *   raw: {},
 *   author: { userId: "U123", userName: "user", fullName: "User", isBot: false, isMe: false },
 *   metadata: { dateSent: new Date(), edited: false },
 *   attachments: [],
 * });
 *
 * // Serialize for workflow
 * const serialized = message.toJSON();
 * ```
 */
declare class Message<TRawMessage = unknown> {
    /** Unique message ID */
    readonly id: string;
    /** Thread this message belongs to */
    readonly threadId: string;
    /** Plain text content (all formatting stripped) */
    text: string;
    /**
     * Structured formatting as an AST (mdast Root).
     * This is the canonical representation - use this for processing.
     * Use `stringifyMarkdown(message.formatted)` to get markdown string.
     */
    formatted: FormattedContent;
    /** Platform-specific raw payload (escape hatch) */
    raw: TRawMessage;
    /** Message author */
    author: Author;
    /** Message metadata */
    metadata: MessageMetadata;
    /** Attachments */
    attachments: Attachment[];
    /**
     * Whether the bot is @-mentioned in this message.
     *
     * This is set by the Chat SDK before passing the message to handlers.
     * It checks for `@username` in the message text using the adapter's
     * configured `userName` and optional `botUserId`.
     *
     * @example
     * ```typescript
     * chat.onSubscribedMessage(async (thread, message) => {
     *   if (message.isMention) {
     *     await thread.post("You mentioned me!");
     *   }
     * });
     * ```
     */
    isMention?: boolean;
    /**
     * Cross-platform user key for this message's author.
     *
     * Set by the Chat SDK before passing the message to handlers, when
     * `ChatConfig.identity` is configured. `undefined` if no resolver is
     * configured; `undefined` (i.e. absent) when the resolver returned null.
     *
     * Used by the Transcripts API to look up / append per-user transcripts.
     */
    userKey?: string;
    /** Links found in the message */
    links: LinkPreview[];
    private _subjectPromise?;
    get subject(): Promise<MessageSubject | null>;
    constructor(data: MessageData<TRawMessage>);
    /**
     * Serialize the message to a plain JSON object.
     * Use this to pass message data to external systems like workflow engines.
     *
     * Note: Attachment `data` (Buffer) and `fetchData` (function) are omitted
     * as they're not serializable.
     */
    toJSON(): SerializedMessage;
    /**
     * Reconstruct a Message from serialized JSON data.
     * Converts ISO date strings back to Date objects.
     */
    static fromJSON<TRawMessage = unknown>(json: SerializedMessage): Message<TRawMessage>;
    /**
     * Serialize a Message instance for @workflow/serde.
     * This static method is automatically called by workflow serialization.
     */
    static [WORKFLOW_SERIALIZE](instance: Message): SerializedMessage;
    /**
     * Deserialize a Message from @workflow/serde.
     * This static method is automatically called by workflow deserialization.
     */
    static [WORKFLOW_DESERIALIZE](data: SerializedMessage): Message;
}

interface ThreadHistoryConfig {
    /** Maximum messages to keep per thread (default: 100) */
    maxMessages?: number;
    /** TTL for cached history in milliseconds (default: 7 days) */
    ttlMs?: number;
}
/**
 * Persistent per-thread history cache backed by the StateAdapter.
 *
 * Used by adapters that lack server-side message history APIs (e.g. WhatsApp,
 * Telegram). Messages are atomically appended via `state.appendToList()`,
 * which is safe without holding a thread lock.
 *
 * Distinct from the cross-platform per-user {@link TranscriptsApi} (see
 * `transcripts.ts`) — this cache is keyed by thread, not user.
 */
declare class ThreadHistoryCache {
    private readonly state;
    private readonly maxMessages;
    private readonly ttlMs;
    constructor(state: StateAdapter, config?: ThreadHistoryConfig);
    /**
     * Atomically append a message to the history for a thread.
     * Trims to maxMessages (keeps newest) and refreshes TTL.
     */
    append(threadId: string, message: Message): Promise<void>;
    /**
     * Get messages for a thread in chronological order (oldest first).
     *
     * @param threadId - The thread ID
     * @param limit - Optional limit on number of messages to return (returns newest N)
     */
    getMessages(threadId: string, limit?: number): Promise<Message[]>;
}

/**
 * Serialized channel data for passing to external systems (e.g., workflow engines).
 */
interface SerializedChannel {
    _type: "chat:Channel";
    adapterName: string;
    channelVisibility?: ChannelVisibility;
    id: string;
    isDM: boolean;
}
/**
 * Config for creating a ChannelImpl with explicit adapter/state instances.
 */
interface ChannelImplConfigWithAdapter {
    adapter: Adapter;
    channelVisibility?: ChannelVisibility;
    id: string;
    isDM?: boolean;
    stateAdapter: StateAdapter;
    threadHistory?: ThreadHistoryCache;
}
/**
 * Config for creating a ChannelImpl with lazy adapter resolution.
 */
interface ChannelImplConfigLazy {
    adapterName: string;
    channelVisibility?: ChannelVisibility;
    id: string;
    isDM?: boolean;
}
type ChannelImplConfig = ChannelImplConfigWithAdapter | ChannelImplConfigLazy;
declare class ChannelImpl<TState = Record<string, unknown>> implements Channel<TState> {
    readonly id: string;
    readonly isDM: boolean;
    readonly channelVisibility: ChannelVisibility;
    private _adapter?;
    private readonly _adapterName?;
    private _stateAdapterInstance?;
    private _name;
    private readonly _threadHistory?;
    constructor(config: ChannelImplConfig);
    get adapter(): Adapter;
    private get _stateAdapter();
    get name(): string | null;
    get state(): Promise<TState | null>;
    setState(newState: Partial<TState>, options?: {
        replace?: boolean;
    }): Promise<void>;
    /**
     * Iterate messages newest first (backward from most recent).
     * Uses adapter.fetchChannelMessages if available, otherwise falls back
     * to adapter.fetchMessages with the channel ID.
     */
    get messages(): AsyncIterable<Message>;
    /**
     * Iterate threads in this channel, most recently active first.
     */
    threads(): AsyncIterable<ThreadSummary>;
    fetchMetadata(): Promise<ChannelInfo>;
    post<T extends PostableObject>(message: T): Promise<T>;
    post(message: string | AdapterPostableMessage | AsyncIterable<string> | ChatElement): Promise<SentMessage>;
    private handlePostableObject;
    private postSingleMessage;
    postEphemeral(user: string | Author, message: AdapterPostableMessage | ChatElement, options: PostEphemeralOptions): Promise<EphemeralMessage | null>;
    schedule(message: AdapterPostableMessage | ChatElement, options: {
        postAt: Date;
    }): Promise<ScheduledMessage>;
    private processCallbackUrls;
    startTyping(status?: string): Promise<void>;
    mentionUser(userId: string): string;
    toJSON(): SerializedChannel;
    static fromJSON<TState = Record<string, unknown>>(json: SerializedChannel, adapter?: Adapter): ChannelImpl<TState>;
    static [WORKFLOW_SERIALIZE](instance: ChannelImpl): SerializedChannel;
    static [WORKFLOW_DESERIALIZE](data: SerializedChannel): ChannelImpl;
    private createSentMessage;
}
/**
 * Derive the channel ID from a thread ID.
 */
declare function deriveChannelId(adapter: Adapter, threadId: string): string;

/**
 * Logger types and implementations for chat-sdk
 */
type LogLevel = "debug" | "info" | "warn" | "error" | "silent";
interface Logger {
    /** Create a sub-logger with a prefix */
    child(prefix: string): Logger;
    debug(message: string, ...args: unknown[]): void;
    error(message: string, ...args: unknown[]): void;
    info(message: string, ...args: unknown[]): void;
    warn(message: string, ...args: unknown[]): void;
}
/**
 * Default console logger implementation.
 */
declare class ConsoleLogger implements Logger {
    private readonly prefix;
    private readonly level;
    constructor(level?: LogLevel, prefix?: string);
    private shouldLog;
    child(prefix: string): Logger;
    debug(message: string, ...args: unknown[]): void;
    info(message: string, ...args: unknown[]): void;
    warn(message: string, ...args: unknown[]): void;
    error(message: string, ...args: unknown[]): void;
}

/**
 * Context provided to a PostableObject after it has been posted.
 */
interface PostableObjectContext {
    adapter: Adapter;
    logger?: Logger;
    messageId: string;
    threadId: string;
}
/**
 * Base interface for objects that can be posted to threads/channels.
 * Examples: Plan, Poll, etc.
 *
 * @template TData - The data type returned by getPostData()
 */
interface PostableObject<TData = unknown> {
    /** Symbol identifying this as a postable object */
    readonly $$typeof: symbol;
    /**
     * Get a fallback text representation for adapters that don't support this object type.
     * This should return a human-readable string representation.
     */
    getFallbackText(): string;
    /** Get the data to send to the adapter */
    getPostData(): TData;
    /** Check if the adapter supports this object type */
    isSupported(adapter: Adapter): boolean;
    /** The kind of object - used by adapters to dispatch */
    readonly kind: string;
    /** Called after successful posting to bind the object to the thread */
    onPosted(context: PostableObjectContext): void;
}
/**
 * Type guard to check if a value is a PostableObject.
 */
declare function isPostableObject(value: unknown): value is PostableObject;

/**
 * Serialized thread data for passing to external systems (e.g., workflow engines).
 */
interface SerializedThread {
    _type: "chat:Thread";
    adapterName: string;
    channelId: string;
    channelVisibility?: ChannelVisibility;
    currentMessage?: SerializedMessage;
    id: string;
    isDM: boolean;
}
/**
 * Config for creating a ThreadImpl with explicit adapter/state instances.
 */
interface ThreadImplConfigWithAdapter {
    adapter: Adapter;
    channelId: string;
    channelVisibility?: ChannelVisibility;
    currentMessage?: Message;
    fallbackStreamingPlaceholderText?: string | null;
    id: string;
    initialMessage?: Message;
    isDM?: boolean;
    isSubscribedContext?: boolean;
    logger?: Logger;
    stateAdapter: StateAdapter;
    streamingUpdateIntervalMs?: number;
    threadHistory?: ThreadHistoryCache;
}
/**
 * Config for creating a ThreadImpl with lazy adapter resolution.
 * The adapter will be looked up from the Chat singleton on first access.
 */
interface ThreadImplConfigLazy {
    adapterName: string;
    channelId: string;
    channelVisibility?: ChannelVisibility;
    currentMessage?: Message;
    fallbackStreamingPlaceholderText?: string | null;
    id: string;
    initialMessage?: Message;
    isDM?: boolean;
    isSubscribedContext?: boolean;
    logger?: Logger;
    streamingUpdateIntervalMs?: number;
}
type ThreadImplConfig = ThreadImplConfigWithAdapter | ThreadImplConfigLazy;
declare class ThreadImpl<TState = Record<string, unknown>> implements Thread<TState> {
    readonly id: string;
    readonly channelId: string;
    readonly isDM: boolean;
    readonly channelVisibility: ChannelVisibility;
    /** Direct adapter instance (if provided) */
    private _adapter?;
    /** Adapter name for lazy resolution */
    private readonly _adapterName?;
    /** Direct state adapter instance (if provided) */
    private _stateAdapterInstance?;
    private _recentMessages;
    private readonly _isSubscribedContext;
    /** Current message context for streaming - provides userId/teamId */
    private readonly _currentMessage?;
    /** Update interval for fallback streaming */
    private readonly _streamingUpdateIntervalMs;
    /** Placeholder text for fallback streaming (post + edit) */
    private readonly _fallbackStreamingPlaceholderText;
    /** Cached channel instance */
    private _channel?;
    /** Thread history cache (set only for adapters with persistThreadHistory) */
    private readonly _threadHistory?;
    private readonly _logger?;
    constructor(config: ThreadImplConfig);
    /**
     * Get the adapter for this thread.
     * If created with lazy config, resolves from Chat singleton on first access.
     */
    get adapter(): Adapter;
    /**
     * Get the state adapter for this thread.
     * If created with lazy config, resolves from Chat singleton on first access.
     */
    private get _stateAdapter();
    get recentMessages(): Message[];
    set recentMessages(messages: Message[]);
    /**
     * Get the current thread state.
     * Returns null if no state has been set.
     */
    get state(): Promise<TState | null>;
    /**
     * Set the thread state. Merges with existing state by default.
     * State is persisted for 30 days.
     */
    setState(newState: Partial<TState>, options?: {
        replace?: boolean;
    }): Promise<void>;
    /**
     * Get the Channel containing this thread.
     * Lazy-created and cached.
     */
    get channel(): Channel<TState>;
    /**
     * Iterate messages newest first (backward from most recent).
     * Auto-paginates lazily.
     */
    get messages(): AsyncIterable<Message>;
    get allMessages(): AsyncIterable<Message>;
    getParticipants(): Promise<Author[]>;
    isSubscribed(): Promise<boolean>;
    subscribe(): Promise<void>;
    unsubscribe(): Promise<void>;
    post<T extends PostableObject>(message: T): Promise<T>;
    post(message: string | AdapterPostableMessage | AsyncIterable<string> | ChatElement): Promise<SentMessage>;
    private handlePostableObject;
    postEphemeral(user: string | Author, message: AdapterPostableMessage | ChatElement, options: PostEphemeralOptions): Promise<EphemeralMessage | null>;
    private processCallbackUrls;
    schedule(message: AdapterPostableMessage | ChatElement, options: {
        postAt: Date;
    }): Promise<ScheduledMessage>;
    /**
     * Handle streaming from an AsyncIterable.
     * Normalizes the stream (supports both textStream and fullStream from AI SDK),
     * then uses the adapter's stream implementation if available, otherwise falls back to post+edit.
     */
    private handleStream;
    /**
     * Slack payloads carry the workspace ID in a few different shapes depending on
     * the webhook type:
     * - Message events: `team_id` or `team` as a string
     * - `block_actions` payloads: `team.id` (object), with `user.team_id` as a fallback
     */
    private extractSlackRecipientTeamId;
    startTyping(status?: string): Promise<void>;
    /**
     * Fallback streaming implementation using post + edit.
     * Used when adapter doesn't support native streaming.
     * Uses recursive setTimeout to send updates every intervalMs (default 500ms).
     * Schedules next update only after current edit completes to avoid overwhelming slow services.
     */
    private fallbackStream;
    refresh(): Promise<void>;
    mentionUser(userId: string): string;
    /**
     * Serialize the thread to a plain JSON object.
     * Use this to pass thread data to external systems like workflow engines.
     *
     * @example
     * ```typescript
     * // Pass to a workflow
     * await workflow.start("my-workflow", {
     *   thread: thread.toJSON(),
     *   message: serializeMessage(message),
     * });
     * ```
     */
    toJSON(): SerializedThread;
    /**
     * Reconstruct a Thread from serialized JSON data.
     *
     * Reconstructs a ThreadImpl from serialized data.
     * Uses lazy resolution from Chat.getSingleton() for adapter and state.
     *
     * @param json - Serialized thread data
     * @requires Call `chat.registerSingleton()` before deserializing threads
     *
     * @example
     * ```typescript
     * const thread = ThreadImpl.fromJSON(serializedThread);
     * ```
     */
    static fromJSON<TState = Record<string, unknown>>(json: SerializedThread, adapter?: Adapter): ThreadImpl<TState>;
    /**
     * Serialize a ThreadImpl instance for @workflow/serde.
     * This static method is automatically called by workflow serialization.
     */
    static [WORKFLOW_SERIALIZE](instance: ThreadImpl): SerializedThread;
    /**
     * Deserialize a ThreadImpl from @workflow/serde.
     * Uses lazy adapter resolution from Chat.getSingleton().
     * Requires chat.registerSingleton() to have been called.
     */
    static [WORKFLOW_DESERIALIZE](data: SerializedThread): ThreadImpl;
    private createSentMessage;
    createSentMessageFromMessage(message: Message): SentMessage;
}

/**
 * Represents the visibility scope of a channel.
 *
 * - `private`: Channel is only visible to invited members (e.g., private Slack channels)
 * - `workspace`: Channel is visible to all workspace members (e.g., public Slack channels)
 * - `external`: Channel is shared with external organizations (e.g., Slack Connect)
 * - `unknown`: Visibility cannot be determined
 */
type ChannelVisibility = "private" | "workspace" | "external" | "unknown";

/**
 * Chat configuration with type-safe adapter inference.
 * @template TAdapters - Record of adapter name to adapter instance
 */
interface ChatConfig<TAdapters extends Record<string, Adapter> = Record<string, Adapter>> {
    /** Map of adapter name to adapter instance */
    adapters: TAdapters;
    /**
     * How to handle messages that arrive while a handler is already
     * processing on the same thread.
     *
     * - `'drop'` (default) — discard the message (throw `LockError`)
     * - `'queue'` — queue the message; when the current handler finishes,
     *   process only the latest queued message with `context.skipped` containing
     *   all intermediate messages
     * - `'debounce'` — messages inside the debounce window replace the pending
     *   message; only the final message in that window is processed
     * - `'burst'` — wait once before the first handler, then process the
     *   latest message with `context.skipped` containing earlier burst messages
     * - `'concurrent'` — no locking; all messages processed in parallel
     * - `ConcurrencyConfig` — fine-grained control over strategy and parameters
     */
    concurrency?: ConcurrencyStrategy | ConcurrencyConfig;
    /**
     * TTL for message deduplication entries in milliseconds.
     * Defaults to 300000 (5 minutes). Increase if your webhook cold starts
     * cause platform retries that arrive after the default TTL expires.
     */
    dedupeTtlMs?: number;
    /**
     * Placeholder text for fallback streaming (post + edit) adapters.
     * Defaults to `"..."`.
     *
     * Set to `null` to avoid posting an initial placeholder message and instead
     * wait until some real text has been streamed before creating the message.
     */
    fallbackStreamingPlaceholderText?: string | null;
    /**
     * Resolves a stable cross-platform user key from inbound messages.
     *
     * Required when `transcripts` is configured. Called once per inbound
     * message during dispatch; the result is attached to the Message
     * instance as `message.userKey` for handlers to use.
     */
    identity?: IdentityResolver;
    /**
     * Lock scope determines which messages contend for the same lock.
     *
     * - `'thread'`: lock per threadId (default for most adapters)
     * - `'channel'`: lock per channelId (default for WhatsApp, Telegram)
     * - function: resolve scope dynamically per message (async supported)
     *
     * When not set, falls back to the adapter's `lockScope` property,
     * then to `'thread'`.
     */
    lockScope?: LockScope | ((context: LockScopeContext) => LockScope | Promise<LockScope>);
    /**
     * Logger instance or log level.
     * Pass "silent" to disable all logging.
     */
    logger?: Logger | LogLevel;
    /**
     * @deprecated Renamed to {@link ChatConfig.threadHistory}. Both fields are
     * read for backwards compatibility; `threadHistory` takes precedence when
     * both are set.
     */
    messageHistory?: {
        maxMessages?: number;
        ttlMs?: number;
    };
    /**
     * @deprecated Use `concurrency` instead.
     *
     * Behavior when a thread lock cannot be acquired (another handler is processing).
     * - `'drop'` (default) — throw `LockError`, preserving current behavior
     * - `'force'` — force-release the existing lock and re-acquire
     * - callback — custom logic receiving `(threadId, message)`, return `'force'` or `'drop'`
     *
     * When `'force'` is used, the previous handler continues executing — only the lock
     * is released, not the handler itself. This means two handlers may run concurrently
     * on the same thread. The old handler's `releaseLock()` call becomes a no-op since
     * the token no longer matches.
     */
    onLockConflict?: "force" | "drop" | ((threadId: string, message: Message) => "force" | "drop" | Promise<"force" | "drop">);
    /** State adapter for subscriptions and locking */
    state: StateAdapter;
    /**
     * Update interval for fallback streaming (post + edit) in milliseconds.
     * Defaults to 500ms. Lower values provide smoother updates but may hit rate limits.
     */
    streamingUpdateIntervalMs?: number;
    /**
     * Configuration for persistent per-thread message history backfill.
     *
     * Only used by adapters that set `persistThreadHistory: true` (e.g.
     * Telegram, WhatsApp). Distinct from `transcripts` (the cross-platform
     * per-user Transcripts API).
     */
    threadHistory?: {
        /** Maximum messages to store per thread (default: 100) */
        maxMessages?: number;
        /** TTL for cached history in milliseconds (default: 7 days) */
        ttlMs?: number;
    };
    /**
     * Cross-platform per-user message persistence.
     *
     * When set, `chat.transcripts` is available for append/list/count/delete
     * keyed by a resolved cross-platform user key.
     *
     * Requires `identity` to also be set; the constructor throws otherwise.
     */
    transcripts?: TranscriptsConfig;
    /** Default bot username across all adapters */
    userName: string;
}
/**
 * Options for webhook handling.
 */
interface WebhookOptions {
    /**
     * Override the default modal-opening behavior to handle it inline
     * within the current webhook response cycle.
     * When provided, called instead of adapter.openModal().
     * Used by Teams to return modal content in the HTTP invoke response.
     *
     * The returned `viewId` is platform-specific (e.g. Slack's view ID).
     * Adapters that don't produce a view ID may return void.
     */
    onOpenModal?: (modal: ModalElement, contextId: string) => Promise<{
        viewId: string;
    } | undefined>;
    /**
     * Function to run message handling in the background.
     * Use this to ensure fast webhook responses while processing continues.
     *
     * @example
     * // Next.js App Router
     * import { after } from "next/server";
     * chat.webhooks.slack(request, { waitUntil: (p) => after(() => p) });
     *
     * @example
     * // Vercel Functions
     * import { waitUntil } from "@vercel/functions";
     * chat.webhooks.slack(request, { waitUntil });
     */
    waitUntil?: (task: Promise<unknown>) => void;
}
/**
 * Adapter interface with generics for platform-specific types.
 * @template TThreadId - Platform-specific thread ID data type
 * @template TRawMessage - Platform-specific raw message type
 */
interface Adapter<TThreadId = unknown, TRawMessage = unknown> {
    /** Add a reaction to a message */
    addReaction(threadId: string, messageId: string, emoji: EmojiValue | string): Promise<void>;
    /** Bot user ID for platforms that use IDs in mentions (e.g., Slack's <@U123>) */
    readonly botUserId?: string;
    /**
     * Derive channel ID from a thread ID.
     * Default fallback: first two colon-separated parts (e.g., "slack:C123").
     * Adapters with different structures should override this.
     */
    channelIdFromThreadId(threadId: string): string;
    /** Decode thread ID string back to platform-specific data */
    decodeThreadId(threadId: string): TThreadId;
    /** Delete a message */
    deleteMessage(threadId: string, messageId: string): Promise<void>;
    /** Cleanup hook called when Chat instance is shutdown */
    disconnect?(): Promise<void>;
    /** Edit an existing message */
    editMessage(threadId: string, messageId: string, message: AdapterPostableMessage): Promise<RawMessage<TRawMessage>>;
    /**
     * Edit a previously posted object (Plan, Poll, etc.).
     * If not implemented, object updates will throw PlanNotSupportedError.
     *
     * @param threadId - The thread containing the message
     * @param messageId - The message ID to edit
     * @param kind - The object kind (e.g., "plan")
     * @param data - The object data (type depends on kind)
     */
    editObject?(threadId: string, messageId: string, kind: string, data: unknown): Promise<RawMessage<TRawMessage>>;
    /** Encode platform-specific data into a thread ID string */
    encodeThreadId(platformData: TThreadId): string;
    /**
     * Fetch channel info/metadata.
     */
    fetchChannelInfo?(channelId: string): Promise<ChannelInfo>;
    /**
     * Fetch channel-level messages (top-level, not thread replies).
     * For example, Slack's conversations.history vs conversations.replies.
     */
    fetchChannelMessages?(channelId: string, options?: FetchOptions): Promise<FetchResult<TRawMessage>>;
    /**
     * Fetch a single message by ID.
     * Optional - adapters that don't implement this will return null.
     *
     * @param threadId - The thread ID containing the message
     * @param messageId - The platform-specific message ID
     * @returns The message, or null if not found/not supported
     */
    fetchMessage?(threadId: string, messageId: string): Promise<Message<TRawMessage> | null>;
    /**
     * Fetch messages from a thread.
     *
     * **Direction behavior:**
     * - `backward` (default): Fetches the most recent messages. Use this for loading
     *   a chat view. The `nextCursor` points to older messages.
     * - `forward`: Fetches the oldest messages first. Use this for iterating through
     *   message history. The `nextCursor` points to newer messages.
     *
     * **Message ordering:**
     * Messages within each page are always returned in chronological order (oldest first),
     * regardless of direction. This is the natural reading order for chat messages.
     *
     * @example
     * ```typescript
     * // Load most recent 50 messages for display
     * const recent = await adapter.fetchMessages(threadId, { limit: 50 });
     * // recent.messages: [older, ..., newest] in chronological order
     *
     * // Paginate backward to load older messages
     * const older = await adapter.fetchMessages(threadId, {
     *   limit: 50,
     *   cursor: recent.nextCursor,
     * });
     *
     * // Iterate through all history from the beginning
     * const history = await adapter.fetchMessages(threadId, {
     *   limit: 100,
     *   direction: 'forward',
     * });
     * ```
     */
    fetchMessages(threadId: string, options?: FetchOptions): Promise<FetchResult<TRawMessage>>;
    fetchSubject?(raw: TRawMessage): Promise<MessageSubject | null>;
    /** Fetch thread metadata */
    fetchThread(threadId: string): Promise<ThreadInfo>;
    /**
     * Get the visibility scope of a channel containing the thread.
     *
     * This distinguishes between private channels, workspace-visible channels,
     * and externally shared channels (e.g., Slack Connect).
     *
     * @param threadId - The thread ID to check
     * @returns The channel visibility scope
     */
    getChannelVisibility?(threadId: string): ChannelVisibility;
    /**
     * Look up user information by user ID.
     * Optional — not all platforms support this.
     *
     * @param userId - Platform-specific user ID
     * @returns User info, or null if user not found
     */
    getUser?(userId: string): Promise<UserInfo | null>;
    /** Handle incoming webhook request */
    handleWebhook(request: Request, options?: WebhookOptions): Promise<Response>;
    /** Called when Chat instance is created (internal use) */
    initialize(chat: ChatInstance): Promise<void>;
    /**
     * Check if a thread is a direct message conversation.
     *
     * @param threadId - The thread ID to check
     * @returns True if the thread is a DM, false otherwise
     */
    isDM?(threadId: string): boolean;
    /**
     * List threads in a channel.
     */
    listThreads?(channelId: string, options?: ListThreadsOptions): Promise<ListThreadsResult<TRawMessage>>;
    /**
     * Default lock scope for this adapter.
     * - `'thread'` (default): lock per threadId
     * - `'channel'`: lock per channelId (for channel-based platforms like WhatsApp, Telegram)
     *
     * Can be overridden by `ChatConfig.lockScope`.
     */
    readonly lockScope?: LockScope;
    /** Unique name for this adapter (e.g., "slack", "teams") */
    readonly name: string;
    /**
     * Optional hook called when a thread is subscribed to.
     * Adapters can use this to set up platform-specific subscriptions
     * (e.g., Google Chat Workspace Events).
     */
    onThreadSubscribe?(threadId: string): Promise<void>;
    /**
     * Open a direct message conversation with a user.
     *
     * @param userId - The platform-specific user ID
     * @returns The thread ID for the DM conversation
     *
     * @example
     * ```typescript
     * const dmThreadId = await adapter.openDM("U123456");
     * await adapter.postMessage(dmThreadId, "Hello!");
     * ```
     */
    openDM?(userId: string): Promise<string>;
    /**
     * Open a modal/dialog form.
     *
     * @param triggerId - Platform-specific trigger ID from the action event
     * @param modal - The modal element to display
     * @param contextId - Optional context ID for server-side stored thread/message context
     * @returns The view/dialog ID
     */
    openModal?(triggerId: string, modal: ModalElement, contextId?: string): Promise<{
        viewId: string;
    }>;
    /** Parse platform message format to normalized format */
    parseMessage(raw: TRawMessage): Message<TRawMessage>;
    /**
     * @deprecated Renamed to {@link Adapter.persistThreadHistory}. Both flags
     * are read for backwards compatibility; either being `true` enables
     * persistence.
     */
    readonly persistMessageHistory?: boolean;
    /**
     * When true, the SDK persists per-thread message history in the state
     * adapter for this platform. Use for platforms that lack server-side
     * message history APIs (e.g. WhatsApp, Telegram).
     */
    readonly persistThreadHistory?: boolean;
    /**
     * Post a message to channel top-level (not in a thread).
     */
    postChannelMessage?(channelId: string, message: AdapterPostableMessage): Promise<RawMessage<TRawMessage>>;
    /**
     * Post an ephemeral message visible only to a specific user.
     *
     * This is optional - if not implemented, Thread.postEphemeral will
     * fall back to openDM + postMessage when fallbackToDM is true.
     *
     * @param threadId - The thread to post in
     * @param userId - The user who should see the message
     * @param message - The message content
     * @returns EphemeralMessage with usedFallback: false
     */
    postEphemeral?(threadId: string, userId: string, message: AdapterPostableMessage): Promise<EphemeralMessage<TRawMessage>>;
    /** Post a message to a thread */
    postMessage(threadId: string, message: AdapterPostableMessage): Promise<RawMessage<TRawMessage>>;
    /**
     * Post a special object (Plan, Poll, etc.) as a single message.
     * If not implemented, posting such objects will throw PlanNotSupportedError.
     *
     * @param threadId - The thread to post to
     * @param kind - The object kind (e.g., "plan")
     * @param data - The object data (type depends on kind)
     */
    postObject?(threadId: string, kind: string, data: unknown): Promise<RawMessage<TRawMessage>>;
    /**
     * Reconstruct fetchData on an attachment after deserialization.
     * Called during message rehydration for queue/debounce strategies.
     * Uses fetchMetadata and adapter auth context to rebuild the download closure.
     */
    rehydrateAttachment?(attachment: Attachment): Attachment;
    /** Remove a reaction from a message */
    removeReaction(threadId: string, messageId: string, emoji: EmojiValue | string): Promise<void>;
    /** Render formatted content to platform-specific string */
    renderFormatted(content: FormattedContent): string;
    /**
     * Schedule a message for future delivery.
     *
     * Optional — only supported by adapters with native scheduling APIs (e.g., Slack).
     * Thread.schedule() will throw NotImplementedError if this method is absent.
     *
     * @param threadId - The thread to post in
     * @param message - The message content
     * @param options - Scheduling options including the target delivery time
     * @returns A ScheduledMessage with cancel() capability
     */
    scheduleMessage?(threadId: string, message: AdapterPostableMessage, options: {
        postAt: Date;
    }): Promise<ScheduledMessage<TRawMessage>>;
    /** Show typing indicator */
    startTyping(threadId: string, status?: string): Promise<void>;
    /**
     * Stream a message using platform-native streaming APIs.
     *
     * The adapter consumes the async iterable and handles the entire streaming lifecycle.
     * Available on platforms with native streaming or preview APIs.
     * Adapters may return `null` before consuming any chunks to delegate back to
     * Chat SDK's built-in post+edit fallback for the current thread.
     *
     * The stream can yield plain strings (text chunks) or {@link StreamChunk} objects
     * for rich content like task progress cards. Adapters that don't support structured
     * chunks will extract text from `markdown_text` chunks and ignore other types.
     *
     * @param threadId - The thread to stream to
     * @param textStream - Async iterable of text chunks or structured StreamChunk objects
     * @param options - Platform-specific streaming options
     * @returns The raw message after streaming completes, or `null` to use core fallback
     */
    stream?(threadId: string, textStream: AsyncIterable<string | StreamChunk>, options?: StreamOptions): Promise<RawMessage<TRawMessage> | null>;
    /** Bot username (can override global userName) */
    readonly userName: string;
}
/**
 * A structured streaming chunk for platform-native rich content.
 *
 * On Slack, these map directly to streaming chunk types:
 * - `markdown_text`: Streamed text content
 * - `task_update`: Tool/step progress cards (pending → in_progress → complete → error)
 * - `plan_update`: Plan title updates
 *
 * Adapters that don't support structured chunks will extract `text` from
 * `markdown_text` chunks and ignore other types gracefully.
 */
type StreamChunk = MarkdownTextChunk | TaskUpdateChunk | PlanUpdateChunk;
interface MarkdownTextChunk {
    text: string;
    type: "markdown_text";
}
interface TaskUpdateChunk {
    details?: string;
    id: string;
    output?: string;
    status: "pending" | "in_progress" | "complete" | "error";
    title: string;
    type: "task_update";
}
interface PlanUpdateChunk {
    title: string;
    type: "plan_update";
}
/**
 * Options for streaming messages.
 * Platform-specific options are passed through to the adapter.
 */
interface StreamOptions {
    /** Slack: The team/workspace ID */
    recipientTeamId?: string;
    /** Slack: The user ID to stream to (for AI assistant context) */
    recipientUserId?: string;
    /** Block Kit elements to attach when stopping the stream (Slack only, via chat.stopStream) */
    stopBlocks?: unknown[];
    /**
     * Slack: Controls how task_update chunks are displayed.
     * - `"timeline"` — individual task cards shown inline with text (default)
     * - `"plan"` — all tasks grouped into a single plan block
     */
    taskDisplayMode?: "timeline" | "plan";
    /** Minimum interval between updates in ms (default: 1000). Used for fallback mode (GChat/Teams). */
    updateIntervalMs?: number;
}
/** Internal interface for Chat instance passed to adapters */
interface ChatInstance {
    /** Get the configured logger, optionally with a child prefix */
    getLogger(prefix?: string): Logger;
    getState(): StateAdapter;
    getUserName(): string;
    /**
     * @deprecated Use processMessage instead. This method is for internal use.
     */
    handleIncomingMessage(adapter: Adapter, threadId: string, message: Message): Promise<void>;
    /**
     * Process an incoming action event (button click) from an adapter.
     * Handles waitUntil registration and error catching internally.
     *
     * @param event - The action event (without thread field, will be added)
     * @param options - Webhook options including waitUntil
     */
    processAction(event: Omit<ActionEvent, "thread" | "openModal"> & {
        adapter: Adapter;
    }, options: WebhookOptions | undefined): Promise<void>;
    processAppContextChanged(event: AppContextChangedEvent, options?: WebhookOptions): void;
    processAppHomeOpened(event: AppHomeOpenedEvent, options?: WebhookOptions): void;
    processAssistantContextChanged(event: AssistantContextChangedEvent, options?: WebhookOptions): void;
    processAssistantThreadStarted(event: AssistantThreadStartedEvent, options?: WebhookOptions): void;
    processMemberJoinedChannel(event: MemberJoinedChannelEvent, options?: WebhookOptions): void;
    /**
     * Process an incoming message from an adapter.
     * Handles waitUntil registration and error catching internally.
     *
     * @param adapter - The adapter that received the message
     * @param threadId - The thread ID
     * @param message - Either a parsed message, or a factory function for lazy async parsing
     * @param options - Webhook options including waitUntil
     */
    processMessage(adapter: Adapter, threadId: string, message: Message | (() => Promise<Message>), options?: WebhookOptions): Promise<void>;
    /**
     * Process a modal close event from an adapter.
     *
     * @param event - The modal close event (without relatedThread/relatedMessage/relatedChannel)
     * @param contextId - Context ID for retrieving stored thread/message/channel context
     * @param options - Webhook options
     */
    processModalClose(event: Omit<ModalCloseEvent, "relatedThread" | "relatedMessage" | "relatedChannel">, contextId?: string, options?: WebhookOptions): void;
    /**
     * Process a modal submit event from an adapter.
     *
     * @param event - The modal submit event (without relatedThread/relatedMessage/relatedChannel)
     * @param contextId - Context ID for retrieving stored thread/message/channel context
     * @param options - Webhook options
     */
    processModalSubmit(event: Omit<ModalSubmitEvent, "relatedThread" | "relatedMessage" | "relatedChannel">, contextId?: string, options?: WebhookOptions): Promise<ModalResponse | undefined>;
    /**
     * Process an interactive options load event from an adapter.
     * Returns normalized select options for the adapter to render.
     */
    processOptionsLoad(event: OptionsLoadEvent, options?: WebhookOptions): Promise<OptionsLoadResult | undefined>;
    /**
     * Process an incoming reaction event from an adapter.
     * Handles waitUntil registration and error catching internally.
     *
     * @param event - The reaction event (without adapter field, will be added)
     * @param options - Webhook options including waitUntil
     */
    processReaction(event: Omit<ReactionEvent, "adapter" | "thread"> & {
        adapter?: Adapter;
    }, options?: WebhookOptions): void;
    /**
     * Process an incoming slash command from an adapter.
     * Handles waitUntil registration and error catching internally.
     *
     * @param event - The slash command event
     * @param options - Webhook options including waitUntil
     */
    processSlashCommand(event: Omit<SlashCommandEvent, "channel" | "openModal"> & {
        adapter: Adapter;
        channelId: string;
    }, options: WebhookOptions | undefined): void;
    /**
     * Cross-platform per-user transcript store. Throws on access when
     * `transcripts` is not configured on the Chat instance — callers should
     * check `ChatConfig.transcripts` if they need a no-throw guard.
     */
    readonly transcripts: TranscriptsApi;
}
/** Lock scope determines which messages contend for the same lock. */
type LockScope = "thread" | "channel";
/** Context provided to the lockScope resolver function. */
interface LockScopeContext {
    adapter: Adapter;
    channelId: string;
    isDM: boolean;
    threadId: string;
}
/** Concurrency strategy for overlapping messages on the same thread. */
type ConcurrencyStrategy = "drop" | "queue" | "debounce" | "burst" | "concurrent";
/** Fine-grained concurrency configuration. */
interface ConcurrencyConfig {
    /** Debounce window in milliseconds (debounce/burst strategies). Default: 1500. */
    debounceMs?: number;
    /** Max concurrent handlers per thread (concurrent strategy). Default: Infinity. */
    maxConcurrent?: number;
    /** Max queued messages per thread (queue/burst strategy). Default: 10. */
    maxQueueSize?: number;
    /** What to do when queue is full. Default: 'drop-oldest'. */
    onQueueFull?: "drop-oldest" | "drop-newest";
    /** TTL for queued entries in milliseconds. Default: 90000 (90s). */
    queueEntryTtlMs?: number;
    /** The concurrency strategy to use. */
    strategy: ConcurrencyStrategy;
}
/**
 * An entry in the per-thread message queue.
 * Used by the `queue`, `debounce`, and `burst` concurrency strategies.
 */
interface QueueEntry {
    /** When this entry was enqueued (Unix ms). */
    enqueuedAt: number;
    /** When this entry expires (Unix ms). Stale entries are discarded on dequeue. */
    expiresAt: number;
    /** The queued message. */
    message: Message;
}
/**
 * Context provided to message handlers when messages were queued
 * while a previous handler was running or while waiting for burst.
 */
interface MessageContext {
    /**
     * Messages that arrived while the previous handler was running,
     * in chronological order, excluding the current message (which is the latest).
     */
    skipped: Message[];
    /** Total messages received since last handler ran (skipped.length + 1). */
    totalSinceLastHandler: number;
}
interface StateAdapter {
    /** Acquire a lock on a thread (returns null if already locked) */
    acquireLock(threadId: string, ttlMs: number): Promise<Lock | null>;
    /** Atomically append a value to a list. Trims to maxLength (keeping newest). Refreshes TTL. */
    appendToList(key: string, value: unknown, options?: {
        maxLength?: number;
        ttlMs?: number;
    }): Promise<void>;
    /** Connect to the state backend */
    connect(): Promise<void>;
    /** Delete a cached value */
    delete(key: string): Promise<void>;
    /** Pop the next message from the thread's queue. Returns null if empty. */
    dequeue(threadId: string): Promise<QueueEntry | null>;
    /** Disconnect from the state backend */
    disconnect(): Promise<void>;
    /** Atomically append a message to the thread's pending queue. Returns new queue depth. */
    enqueue(threadId: string, entry: QueueEntry, maxSize: number): Promise<number>;
    /** Extend a lock's TTL */
    extendLock(lock: Lock, ttlMs: number): Promise<boolean>;
    /**
     * Force-release a lock on a thread, regardless of ownership token.
     * The previous lock holder's handler continues running — only the lock is released.
     * The old handler's `releaseLock()` becomes a no-op (token mismatch).
     */
    forceReleaseLock(threadId: string): Promise<void>;
    /** Get a cached value by key */
    get<T = unknown>(key: string): Promise<T | null>;
    /** Read all values from a list in insertion order. Returns empty array if key does not exist. */
    getList<T = unknown>(key: string): Promise<T[]>;
    /** Check if subscribed to a thread */
    isSubscribed(threadId: string): Promise<boolean>;
    /** Get the current queue depth for a thread. */
    queueDepth(threadId: string): Promise<number>;
    /** Release a lock */
    releaseLock(lock: Lock): Promise<void>;
    /** Set a cached value with optional TTL in milliseconds */
    set<T = unknown>(key: string, value: T, ttlMs?: number): Promise<void>;
    /** Atomically set a value only if the key does not already exist. Returns true if set, false if key existed. */
    setIfNotExists(key: string, value: unknown, ttlMs?: number): Promise<boolean>;
    /** Subscribe to a thread (persists across restarts) */
    subscribe(threadId: string): Promise<void>;
    /** Unsubscribe from a thread */
    unsubscribe(threadId: string): Promise<void>;
}
interface Lock {
    expiresAt: number;
    threadId: string;
    token: string;
}
/**
 * Base interface for entities that can receive messages.
 * Both Thread and Channel extend this interface.
 *
 * @template TState - Custom state type stored per entity
 * @template TRawMessage - Platform-specific raw message type
 */
interface Postable<TState = Record<string, unknown>, TRawMessage = unknown> {
    /** The adapter this entity belongs to */
    readonly adapter: Adapter;
    /** The visibility scope of this channel */
    readonly channelVisibility: ChannelVisibility;
    /** Unique ID */
    readonly id: string;
    /** Whether this is a direct message conversation */
    readonly isDM: boolean;
    /**
     * Get a platform-specific mention string for a user.
     */
    mentionUser(userId: string): string;
    /**
     * Iterate messages newest first (backward from most recent).
     * Auto-paginates lazily — only fetches pages as consumed.
     */
    readonly messages: AsyncIterable<Message<TRawMessage>>;
    /**
     * Post a message.
     */
    post<T extends PostableObject>(message: T): Promise<T>;
    post(message: string | PostableMessage | ChatElement): Promise<SentMessage<TRawMessage>>;
    /**
     * Post an ephemeral message visible only to a specific user.
     */
    postEphemeral(user: string | Author, message: AdapterPostableMessage | ChatElement, options: PostEphemeralOptions): Promise<EphemeralMessage<TRawMessage> | null>;
    /**
     * Schedule a message for future delivery.
     *
     * Currently only supported by the Slack adapter. Other adapters
     * will throw NotImplementedError.
     *
     * @param message - The message content (streaming not supported)
     * @param options - Scheduling options including the target delivery time
     * @returns A ScheduledMessage with cancel() capability
     *
     * @example
     * ```typescript
     * const scheduled = await thread.schedule("Reminder: standup!", {
     *   postAt: new Date("2026-03-09T09:00:00Z"),
     * });
     *
     * // Cancel before it's sent
     * await scheduled.cancel();
     * ```
     */
    schedule(message: AdapterPostableMessage | ChatElement, options: {
        postAt: Date;
    }): Promise<ScheduledMessage<TRawMessage>>;
    /**
     * Set the state. Merges with existing state by default.
     */
    setState(state: Partial<TState>, options?: {
        replace?: boolean;
    }): Promise<void>;
    /** Show typing indicator */
    startTyping(status?: string): Promise<void>;
    /**
     * Get the current state.
     * Returns null if no state has been set.
     */
    readonly state: Promise<TState | null>;
}
/**
 * Represents a channel/conversation container that holds threads.
 * Extends Postable for message posting capabilities.
 *
 * @template TState - Custom state type stored per channel
 * @template TRawMessage - Platform-specific raw message type
 */
interface Channel<TState = Record<string, unknown>, TRawMessage = unknown> extends Postable<TState, TRawMessage> {
    /** Fetch channel metadata from the platform */
    fetchMetadata(): Promise<ChannelInfo>;
    /** Channel name (e.g., "#general"). Null until fetchInfo() is called. */
    readonly name: string | null;
    /**
     * Iterate threads in this channel, most recently active first.
     * Returns ThreadSummary (lightweight) for efficiency.
     * Empty iterable on threadless platforms.
     */
    threads(): AsyncIterable<ThreadSummary<TRawMessage>>;
    /**
     * Serialize the channel to a plain JSON object.
     * Use this to pass channel data to external systems like workflow engines.
     */
    toJSON(): SerializedChannel;
}
/**
 * Lightweight summary of a thread within a channel.
 */
interface ThreadSummary<TRawMessage = unknown> {
    /** Full thread ID */
    id: string;
    /** Timestamp of most recent reply */
    lastReplyAt?: Date;
    /** Reply count (if available) */
    replyCount?: number;
    /** Root/first message of the thread */
    rootMessage: Message<TRawMessage>;
}
/**
 * Channel metadata returned by fetchInfo().
 */
interface ChannelInfo {
    /** The visibility scope of this channel */
    channelVisibility?: ChannelVisibility;
    id: string;
    isDM?: boolean;
    memberCount?: number;
    metadata: Record<string, unknown>;
    name?: string;
}
/**
 * Options for listing threads in a channel.
 */
interface ListThreadsOptions {
    cursor?: string;
    limit?: number;
}
/**
 * Result of listing threads in a channel.
 */
interface ListThreadsResult<TRawMessage = unknown> {
    nextCursor?: string;
    threads: ThreadSummary<TRawMessage>[];
}
/** Default TTL for thread state (30 days in milliseconds) */
declare const THREAD_STATE_TTL_MS: number;
/**
 * Thread interface with support for custom state.
 * Extends Postable for shared message posting capabilities.
 *
 * @template TState - Custom state type stored per-thread (default: Record<string, unknown>)
 * @template TRawMessage - Platform-specific raw message type
 */
interface Thread<TState = Record<string, unknown>, TRawMessage = unknown> extends Postable<TState, TRawMessage> {
    /**
     * Async iterator for all messages in the thread.
     * Messages are yielded in chronological order (oldest first).
     * Automatically handles pagination.
     */
    allMessages: AsyncIterable<Message<TRawMessage>>;
    /** Get the Channel containing this thread */
    readonly channel: Channel<TState, TRawMessage>;
    /** Channel/conversation ID */
    readonly channelId: string;
    /**
     * Wrap a Message object as a SentMessage with edit/delete capabilities.
     * Used internally for reconstructing messages from serialized data.
     */
    createSentMessageFromMessage(message: Message<TRawMessage>): SentMessage<TRawMessage>;
    /**
     * Get the unique human participants in this thread.
     *
     * Scans all messages in the thread and returns deduplicated authors,
     * excluding the bot itself. Useful for deciding whether to subscribe
     * based on how many humans are participating — subscribe when it's a
     * 1:1 conversation, unsubscribe when others join so humans can talk
     * without the bot replying to every message.
     *
     * @returns Array of unique non-bot authors
     *
     * @example
     * ```typescript
     * // Subscribe only when one person is talking to the bot
     * bot.onNewMention(async (thread, message) => {
     *   const participants = await thread.getParticipants();
     *   if (participants.length === 1) {
     *     await thread.subscribe();
     *     await thread.post("I'm here to help!");
     *   }
     * });
     *
     * // Unsubscribe when the thread becomes a group conversation
     * bot.onSubscribedMessage(async (thread, message) => {
     *   const participants = await thread.getParticipants();
     *   if (participants.length > 1) {
     *     await thread.unsubscribe();
     *     return;
     *   }
     *   await thread.post("Still here to help!");
     * });
     * ```
     */
    getParticipants(): Promise<Author[]>;
    /**
     * Check if this thread is currently subscribed.
     *
     * In subscribed message handlers, this is optimized to return true immediately
     * without a state lookup, since we already know we're in a subscribed context.
     *
     * @returns Promise resolving to true if subscribed, false otherwise
     */
    isSubscribed(): Promise<boolean>;
    /**
     * Get a platform-specific mention string for a user.
     * Use this to @-mention a user in a message.
     * @example
     * await thread.post(`Hey ${thread.mentionUser(userId)}, check this out!`);
     */
    mentionUser(userId: string): string;
    /**
     * Post a message to this thread.
     *
     * Supports text, markdown, cards, and streaming from async iterables.
     * When posting a stream (e.g., from AI SDK), uses adapter-native streaming
     * when available, or falls back to post + edit with throttling.
     *
     * @param message - String, PostableMessage, JSX Card, or AsyncIterable<string>
     * @returns A SentMessage with methods to edit, delete, or add reactions
     *
     * @example
     * ```typescript
     * // Simple string
     * await thread.post("Hello!");
     *
     * // Markdown
     * await thread.post({ markdown: "**Bold** and _italic_" });
     *
     * // With emoji
     * await thread.post(`${emoji.thumbs_up} Great job!`);
     *
     * // JSX Card (with @jsxImportSource chat)
     * await thread.post(
     *   <Card title="Welcome!">
     *     <Text>Hello world</Text>
     *   </Card>
     * );
     *
     * // Stream from AI SDK
     * const result = await agent.stream({ prompt: message.text });
     * await thread.post(result.textStream);
     *
     * // Stream with options via StreamingPlan PostableObject
     * const stream = new StreamingPlan(result.fullStream, {
     *   groupTasks: "plan",
     *   endWith: [feedbackBlocks],
     * });
     * await thread.post(stream);
     *
     * // Plan with live updates
     * const plan = new Plan({ initialMessage: "Working..." });
     * await thread.post(plan);
     * await plan.addTask({ title: "Step 1" });
     * await plan.complete({ completeMessage: "Done!" });
     * ```
     */
    post<T extends PostableObject>(message: T): Promise<T>;
    post(message: string | PostableMessage | ChatElement): Promise<SentMessage<TRawMessage>>;
    /**
     * Post an ephemeral message visible only to a specific user.
     *
     * **Platform Behavior:**
     * - **Slack**: Native ephemeral (session-dependent, disappears on reload)
     * - **Google Chat**: Native private message (persists, only target user sees it)
     * - **Discord**: No native support - requires fallbackToDM: true
     * - **Teams**: No native support - requires fallbackToDM: true
     *
     * @param user - User ID string or Author object (from message.author or event.user)
     * @param message - Message content (string, markdown, card, etc.). Streaming is not supported.
     * @param options.fallbackToDM - Required. If true, falls back to DM when native
     *   ephemeral is not supported. If false, returns null when unsupported.
     * @returns EphemeralMessage with `usedFallback: true` if DM was used, or null
     *   if native ephemeral not supported and fallbackToDM is false
     *
     * @example
     * ```typescript
     * // Always send (DM fallback on Discord/Teams)
     * await thread.postEphemeral(user, 'Only you can see this!', { fallbackToDM: true })
     *
     * // Only send if native ephemeral supported (Slack/GChat)
     * const result = await thread.postEphemeral(user, 'Secret!', { fallbackToDM: false })
     * if (!result) {
     *   // Platform doesn't support native ephemeral - handle accordingly
     * }
     * ```
     */
    postEphemeral(user: string | Author, message: AdapterPostableMessage | ChatElement, options: PostEphemeralOptions): Promise<EphemeralMessage<TRawMessage> | null>;
    /** Recently fetched messages (cached) */
    recentMessages: Message<TRawMessage>[];
    /**
     * Refresh `recentMessages` from the API.
     *
     * Fetches the latest 50 messages and updates `recentMessages`.
     */
    refresh(): Promise<void>;
    /**
     * Show typing indicator in the thread.
     *
     * Some platforms support persistent typing indicators, others just send once.
     * Optional status (e.g. "Typing...", "Searching documents...") is shown where supported.
     */
    startTyping(status?: string): Promise<void>;
    /**
     * Subscribe to future messages in this thread.
     *
     * Once subscribed, messages in non-DM threads trigger `onSubscribedMessage`
     * handlers. DM threads route to `onDirectMessage` first when a direct
     * message handler is registered.
     * The initial message that triggered subscription will NOT fire the handler.
     *
     * @example
     * ```typescript
     * chat.onNewMention(async (thread, message) => {
     *   await thread.subscribe();  // Subscribe to follow-up messages
     *   await thread.post("I'm now watching this thread!");
     * });
     * ```
     */
    subscribe(): Promise<void>;
    /**
     * Serialize the thread to a plain JSON object.
     * Use this to pass thread data to external systems like workflow engines.
     */
    toJSON(): SerializedThread;
    /**
     * Unsubscribe from this thread.
     *
     * Future messages will no longer trigger `onSubscribedMessage` handlers.
     */
    unsubscribe(): Promise<void>;
}

interface MessageSubject {
    assignee?: {
        id: string;
        name: string;
    };
    author?: {
        id: string;
        name: string;
    };
    description?: string;
    id: string;
    labels?: string[];
    raw: unknown;
    status?: string;
    title?: string;
    type: string;
    url?: string;
}
interface ThreadInfo {
    channelId: string;
    channelName?: string;
    /** The visibility scope of this channel */
    channelVisibility?: ChannelVisibility;
    id: string;
    /** Whether this is a direct message conversation */
    isDM?: boolean;
    /** Platform-specific metadata */
    metadata: Record<string, unknown>;
}
/**
 * Direction for fetching messages.
 *
 * - `backward`: Fetch most recent messages first. Pagination moves toward older messages.
 *   This is the default, suitable for loading a chat view (show latest messages first).
 *
 * - `forward`: Fetch oldest messages first. Pagination moves toward newer messages.
 *   Suitable for iterating through message history from the beginning.
 *
 * In both directions, messages within each page are returned in chronological order
 * (oldest first), which is the natural reading order for chat messages.
 *
 * @example
 * ```typescript
 * // Load most recent 50 messages (default)
 * const recent = await adapter.fetchMessages(threadId, { limit: 50 });
 * // recent.messages: [older, ..., newest] (chronological within page)
 * // recent.nextCursor: points to older messages
 *
 * // Iterate through all history from beginning
 * const history = await adapter.fetchMessages(threadId, {
 *   limit: 50,
 *   direction: 'forward',
 * });
 * // history.messages: [oldest, ..., newer] (chronological within page)
 * // history.nextCursor: points to even newer messages
 * ```
 */
type FetchDirection = "forward" | "backward";
/**
 * Options for fetching messages from a thread.
 */
interface FetchOptions {
    /**
     * Pagination cursor for fetching the next page of messages.
     * Pass the `nextCursor` from a previous `FetchResult`.
     */
    cursor?: string;
    /**
     * Direction to fetch messages.
     *
     * - `backward` (default): Fetch most recent messages. Cursor moves to older messages.
     * - `forward`: Fetch oldest messages. Cursor moves to newer messages.
     *
     * Messages within each page are always returned in chronological order (oldest first).
     */
    direction?: FetchDirection;
    /** Maximum number of messages to fetch. Default varies by adapter (50-100). */
    limit?: number;
}
/**
 * Result of fetching messages from a thread.
 */
interface FetchResult<TRawMessage = unknown> {
    /**
     * Messages in chronological order (oldest first within this page).
     *
     * For `direction: 'backward'` (default): These are the N most recent messages.
     * For `direction: 'forward'`: These are the N oldest messages (or next N after cursor).
     */
    messages: Message<TRawMessage>[];
    /**
     * Cursor for fetching the next page.
     * Pass this as `cursor` in the next `fetchMessages` call.
     *
     * - For `direction: 'backward'`: Points to older messages.
     * - For `direction: 'forward'`: Points to newer messages.
     *
     * Undefined if there are no more messages in that direction.
     */
    nextCursor?: string;
}
/**
 * Formatted content using mdast AST.
 * This is the canonical representation of message formatting.
 */
type FormattedContent = Root;
/** Raw message returned from adapter (before wrapping as SentMessage) */
interface RawMessage<TRawMessage = unknown> {
    id: string;
    raw: TRawMessage;
    threadId: string;
}
interface Author {
    /** Display name */
    fullName: string;
    /** Whether the author is a bot */
    isBot: boolean | "unknown";
    /** Whether this message was sent by this bot/runtime */
    isMe: boolean;
    /** Unique user ID */
    userId: string;
    /** Username/handle for @-mentions */
    userName: string;
}
/** User information returned by adapter.getUser() */
interface UserInfo {
    /** URL to the user's avatar/profile image */
    avatarUrl?: string;
    /** User's email address (requires appropriate scopes on some platforms) */
    email?: string;
    /** User's display name / full name */
    fullName: string;
    /** Whether the user is a bot */
    isBot: boolean;
    /** Platform-specific user ID */
    userId: string;
    /** Username/handle */
    userName: string;
}
interface MessageMetadata {
    /** When the message was sent */
    dateSent: Date;
    /** Whether the message has been edited */
    edited: boolean;
    /** When the message was last edited */
    editedAt?: Date;
}
interface SentMessage<TRawMessage = unknown> extends Omit<Message<TRawMessage>, "subject"> {
    /** Add a reaction to this message */
    addReaction(emoji: EmojiValue | string): Promise<void>;
    /** Delete this message */
    delete(): Promise<void>;
    /** Edit this message with text, a PostableMessage, or a JSX Card element */
    edit(newContent: string | PostableMessage | ChatElement): Promise<SentMessage<TRawMessage>>;
    /** Remove a reaction from this message */
    removeReaction(emoji: EmojiValue | string): Promise<void>;
}
/**
 * Result of posting an ephemeral message.
 *
 * Ephemeral messages are visible only to a specific user and typically
 * cannot be edited or deleted (platform-dependent).
 */
interface EphemeralMessage<TRawMessage = unknown> {
    /** Message ID (may be empty for some platforms) */
    id: string;
    /** Platform-specific raw response */
    raw: TRawMessage;
    /** Thread ID where message was sent (or DM thread if fallback was used) */
    threadId: string;
    /** Whether this used native ephemeral or fell back to DM */
    usedFallback: boolean;
}
/**
 * Options for posting ephemeral messages.
 */
interface PostEphemeralOptions {
    /**
     * Controls behavior when native ephemeral is not supported by the platform.
     *
     * - `true`: Falls back to sending a DM to the user
     * - `false`: Returns `null` if native ephemeral is not supported
     */
    fallbackToDM: boolean;
}
/**
 * Result of scheduling a message for future delivery.
 *
 * Currently only supported by the Slack adapter via `chat.scheduleMessage`.
 * Other adapters will throw `NotImplementedError` when `schedule()` is called.
 */
interface ScheduledMessage<TRawMessage = unknown> {
    /** Cancel the scheduled message before it's sent */
    cancel(): Promise<void>;
    /** Channel ID where the message will be posted */
    channelId: string;
    /** When the message will be sent */
    postAt: Date;
    /** Platform-specific raw response */
    raw: TRawMessage;
    /** Platform-specific scheduled message ID */
    scheduledMessageId: string;
}
/**
 * Input type for adapter postMessage/editMessage methods.
 * This excludes streams since adapters handle content synchronously.
 */
type AdapterPostableMessage = string | PostableRaw | PostableMarkdown | PostableAst | PostableCard | CardElement;
/**
 * A message that can be posted to a thread.
 *
 * - `string` - Raw text, passed through as-is to the platform
 * - `{ raw: string }` - Explicit raw text, passed through as-is
 * - `{ markdown: string }` - Markdown text, converted to platform format
 * - `{ ast: Root }` - mdast AST, converted to platform format
 * - `{ card: CardElement }` - Rich card with buttons (Block Kit / Adaptive Cards / GChat Cards)
 * - `CardElement` - Direct card element
 * - `AsyncIterable<string>` - Streaming text (e.g., from AI SDK's textStream)
 * - `AsyncIterable<string | StreamEvent>` - AI SDK fullStream (auto-detected, extracts text with step separators)
 */
type PostableMessage = AdapterPostableMessage | AsyncIterable<string | StreamChunk | StreamEvent> | PostableObject;
/**
 * Duck-typed stream event compatible with AI SDK's `fullStream`.
 * - `text-delta` events are extracted as text output.
 * - `finish-step` events trigger paragraph separators between steps.
 * - All other event types (tool-call, tool-result, etc.) are silently skipped.
 */
type StreamEvent = {
    textDelta: string;
    type: "text-delta";
} | {
    type: "finish-step";
} | {
    type: string;
};
interface PostableRaw {
    /** File/image attachments */
    attachments?: Attachment[];
    /** Files to upload */
    files?: FileUpload[];
    /** Raw text passed through as-is to the platform */
    raw: string;
}
interface PostableMarkdown {
    /** File/image attachments */
    attachments?: Attachment[];
    /** Files to upload */
    files?: FileUpload[];
    /** Markdown text, converted to platform format */
    markdown: string;
}
interface PostableAst {
    /** mdast AST, converted to platform format */
    ast: Root;
    /** File/image attachments */
    attachments?: Attachment[];
    /** Files to upload */
    files?: FileUpload[];
}
interface PostableCard {
    /** Rich card element */
    card: CardElement;
    /** Fallback text for platforms/clients that can't render cards */
    fallbackText?: string;
    /** Files to upload */
    files?: FileUpload[];
}
interface Attachment {
    /** Binary data (for uploading or if already fetched) */
    data?: Buffer | Blob;
    /**
     * Fetch the attachment data.
     * For platforms that require authentication (like Slack private URLs),
     * this method handles the auth automatically.
     */
    fetchData?: () => Promise<Buffer>;
    /**
     * Platform-specific metadata needed to reconstruct fetchData after serialization.
     * Adapters store IDs here (e.g. WhatsApp mediaId, Telegram fileId) so that
     * fetchData can be rebuilt when a message is rehydrated from the queue.
     */
    fetchMetadata?: Record<string, string>;
    /** Image/video height (if applicable) */
    height?: number;
    /** MIME type */
    mimeType?: string;
    /** Filename */
    name?: string;
    /** File size in bytes */
    size?: number;
    /** Type of attachment */
    type: "image" | "file" | "video" | "audio";
    /** URL to the file (for linking/downloading) */
    url?: string;
    /** Image/video width (if applicable) */
    width?: number;
}
/**
 * A link found in a message, with optional unfurl metadata.
 *
 * On the initial message event, only `url` is available (unfurl metadata
 * arrives later via `message_changed`). The `fetchMessage` callback is
 * provided when the URL points to another chat message on the same platform.
 */
interface LinkPreview {
    /** Description from unfurl metadata (if available) */
    description?: string;
    /** If this links to a chat message, fetch the full Message */
    fetchMessage?: () => Promise<Message>;
    /** Preview image URL (if available) */
    imageUrl?: string;
    /** Site name (e.g., "Vercel") */
    siteName?: string;
    /** Title from unfurl metadata (if available) */
    title?: string;
    /** The URL */
    url: string;
}
/**
 * File to upload with a message.
 */
interface FileUpload {
    /** Binary data */
    data: Buffer | Blob | ArrayBuffer;
    /** Filename */
    filename: string;
    /** MIME type (optional, will be inferred from filename if not provided) */
    mimeType?: string;
}
/**
 * Handler for new @-mentions of the bot.
 *
 * **Important**: This handler is ONLY called for mentions in **unsubscribed** threads.
 * Once a thread is subscribed (via `thread.subscribe()`), subsequent messages
 * including @-mentions go to `onSubscribedMessage` handlers instead.
 *
 * To detect mentions in subscribed threads, check `message.isMention`:
 *
 * @example
 * ```typescript
 * // Handle new mentions (unsubscribed threads only)
 * chat.onNewMention(async (thread, message) => {
 *   await thread.subscribe();  // Subscribe to follow-up messages
 *   await thread.post("Hello! I'll be watching this thread.");
 * });
 *
 * // Handle all messages in subscribed threads
 * chat.onSubscribedMessage(async (thread, message) => {
 *   if (message.isMention) {
 *     // User @-mentioned us in a thread we're already watching
 *     await thread.post("You mentioned me again!");
 *   }
 * });
 * ```
 */
type MentionHandler<TState = Record<string, unknown>> = (thread: Thread<TState>, message: Message, context?: MessageContext) => void | Promise<void>;
/**
 * Handler for direct messages (1:1 conversations with the bot).
 *
 * Registered via `chat.onDirectMessage(handler)`. Called for every message
 * received in a DM thread when at least one direct message handler is
 * registered. Direct message handlers run before `onSubscribedMessage`,
 * `onNewMention`, and pattern handlers.
 *
 * If no `onDirectMessage` handlers are registered, DMs continue through normal
 * routing. Unsubscribed DMs fall through to `onNewMention` for backward
 * compatibility.
 */
type DirectMessageHandler<TState = Record<string, unknown>> = (thread: Thread<TState>, message: Message, channel: Channel<TState>, context?: MessageContext) => void | Promise<void>;
/**
 * Handler for messages matching a regex pattern.
 *
 * Registered via `chat.onNewMessage(pattern, handler)`. Called when a message
 * matches the pattern in an unsubscribed thread.
 */
type MessageHandler<TState = Record<string, unknown>> = (thread: Thread<TState>, message: Message, context?: MessageContext) => void | Promise<void>;
/**
 * Handler for messages in subscribed threads.
 *
 * Called for all messages in threads that have been subscribed via `thread.subscribe()`.
 * This includes:
 * - Follow-up messages from users
 * - Messages that @-mention the bot (check `message.isMention`)
 *
 * Does NOT fire for:
 * - The message that triggered the subscription (e.g., the initial @mention)
 * - Messages sent by the bot itself
 *
 * @example
 * ```typescript
 * chat.onSubscribedMessage(async (thread, message) => {
 *   // Handle all follow-up messages
 *   if (message.isMention) {
 *     // User @-mentioned us in a subscribed thread
 *   }
 *   await thread.post(`Got your message: ${message.text}`);
 * });
 * ```
 */
type SubscribedMessageHandler<TState = Record<string, unknown>> = (thread: Thread<TState>, message: Message, context?: MessageContext) => void | Promise<void>;
/**
 * Well-known emoji that work across platforms (Slack and Google Chat).
 * These are normalized to a common format regardless of platform.
 */
type WellKnownEmoji = "thumbs_up" | "thumbs_down" | "clap" | "wave" | "pray" | "muscle" | "ok_hand" | "point_up" | "point_down" | "point_left" | "point_right" | "raised_hands" | "shrug" | "facepalm" | "heart" | "smile" | "laugh" | "thinking" | "sad" | "cry" | "angry" | "love_eyes" | "cool" | "wink" | "surprised" | "worried" | "confused" | "neutral" | "sleeping" | "sick" | "mind_blown" | "relieved" | "grimace" | "rolling_eyes" | "hug" | "zany" | "check" | "x" | "question" | "exclamation" | "warning" | "stop" | "info" | "100" | "fire" | "star" | "sparkles" | "lightning" | "boom" | "eyes" | "green_circle" | "yellow_circle" | "red_circle" | "blue_circle" | "white_circle" | "black_circle" | "rocket" | "party" | "confetti" | "balloon" | "gift" | "trophy" | "medal" | "lightbulb" | "gear" | "wrench" | "hammer" | "bug" | "link" | "lock" | "unlock" | "key" | "pin" | "memo" | "clipboard" | "calendar" | "clock" | "hourglass" | "bell" | "megaphone" | "speech_bubble" | "email" | "inbox" | "outbox" | "package" | "folder" | "file" | "chart_up" | "chart_down" | "coffee" | "pizza" | "beer" | "arrow_up" | "arrow_down" | "arrow_left" | "arrow_right" | "refresh" | "sun" | "cloud" | "rain" | "snow" | "rainbow";
/**
 * Platform-specific emoji formats for a single emoji.
 */
interface EmojiFormats {
    /** Google Chat unicode emoji, e.g., "👍", "❤️" */
    gchat: string | string[];
    /** Slack emoji name (without colons), e.g., "+1", "heart" */
    slack: string | string[];
}
/**
 * Emoji map type - can be extended by users to add custom emoji.
 *
 * @example
 * ```typescript
 * // Extend with custom emoji
 * declare module "chat" {
 *   interface CustomEmojiMap {
 *     "custom_emoji": EmojiFormats;
 *   }
 * }
 *
 * const myEmojiMap: EmojiMapConfig = {
 *   custom_emoji: { slack: "custom", gchat: "🎯" },
 * };
 * ```
 */
interface CustomEmojiMap {
}
/**
 * Full emoji type including well-known and custom emoji.
 */
type Emoji = WellKnownEmoji | keyof CustomEmojiMap;
/**
 * Configuration for emoji mapping.
 */
type EmojiMapConfig = Partial<Record<Emoji, EmojiFormats>>;
/**
 * Immutable emoji value object with object identity.
 *
 * These objects are singletons - the same emoji name always returns
 * the same frozen object instance, enabling `===` comparison.
 *
 * @example
 * ```typescript
 * // Object identity comparison works
 * if (event.emoji === emoji.thumbs_up) {
 *   console.log("User gave a thumbs up!");
 * }
 *
 * // Works in template strings via toString()
 * await thread.post(`${emoji.thumbs_up} Great job!`);
 * ```
 */
interface EmojiValue {
    /** The normalized emoji name (e.g., "thumbs_up") */
    readonly name: string;
    /** Returns the placeholder string (for JSON.stringify) */
    toJSON(): string;
    /** Returns the placeholder string for message formatting */
    toString(): string;
}
/**
 * Reaction event fired when a user adds or removes a reaction.
 */
interface ReactionEvent<TRawMessage = unknown> {
    /** The adapter that received the event */
    adapter: Adapter;
    /** Whether the reaction was added (true) or removed (false) */
    added: boolean;
    /** The normalized emoji as an EmojiValue singleton (enables `===` comparison) */
    emoji: EmojiValue;
    /** The message that was reacted to (if available) */
    message?: Message<TRawMessage>;
    /** The message ID that was reacted to */
    messageId: string;
    /** Platform-specific raw event data */
    raw: unknown;
    /** The raw platform-specific emoji (e.g., "+1" for Slack, "👍" for GChat) */
    rawEmoji: string;
    /**
     * The thread where the reaction occurred.
     * Use this to post replies or check subscription status.
     *
     * @example
     * ```typescript
     * chat.onReaction([emoji.thumbs_up], async (event) => {
     *   await event.thread.post(`Thanks for the ${event.emoji}!`);
     * });
     * ```
     */
    thread: Thread<TRawMessage>;
    /** The thread ID */
    threadId: string;
    /** The user who added/removed the reaction */
    user: Author;
}
/**
 * Handler for reaction events.
 *
 * @example
 * ```typescript
 * // Handle specific emoji
 * chat.onReaction(["thumbs_up", "heart"], async (event) => {
 *   console.log(`${event.user.userName} ${event.added ? "added" : "removed"} ${event.emoji}`);
 * });
 *
 * // Handle all reactions
 * chat.onReaction(async (event) => {
 *   // ...
 * });
 * ```
 */
type ReactionHandler = (event: ReactionEvent) => void | Promise<void>;
/**
 * Action event fired when a user clicks a button in a card.
 *
 * @example
 * ```typescript
 * chat.onAction("approve", async (event) => {
 *   await event.thread.post(`Order ${event.value} approved by ${event.user.userName}`);
 * });
 * ```
 */
interface ActionEvent<TRawMessage = unknown> {
    /** The action ID from the button (matches Button's `id` prop) */
    actionId: string;
    /** The adapter that received the event */
    adapter: Adapter;
    /** The message ID containing the card */
    messageId: string;
    /**
     * Open a modal/dialog form in response to this action.
     *
     * @param modal - The modal element to display (JSX or ModalElement)
     * @returns The view/dialog ID, or undefined if modals are not supported
     */
    openModal(modal: ModalElement | ChatElement): Promise<{
        viewId: string;
    } | undefined>;
    /** Platform-specific raw event data */
    raw: unknown;
    /** The thread where the action occurred (null for view-based actions like home tab buttons) */
    thread: Thread<TRawMessage> | null;
    /** The thread ID */
    threadId: string;
    /** Trigger ID for opening modals (required by some platforms, may expire quickly) */
    triggerId?: string;
    /** User who clicked the button */
    user: Author;
    /** Optional value/payload from the button */
    value?: string;
}
/**
 * Handler for action events (button clicks in cards).
 *
 * @example
 * ```typescript
 * // Handle specific action
 * chat.onAction("approve", async (event) => {
 *   await event.thread.post("Approved!");
 * });
 *
 * // Handle multiple actions
 * chat.onAction(["approve", "reject"], async (event) => {
 *   if (event.actionId === "approve") {
 *     // ...
 *   }
 * });
 *
 * // Handle all actions (catch-all)
 * chat.onAction(async (event) => {
 *   console.log(`Action: ${event.actionId}`);
 * });
 * ```
 */
type ActionHandler = (event: ActionEvent) => void | Promise<void>;
/**
 * Event emitted when an adapter needs dynamic options for an external select.
 */
interface OptionsLoadEvent {
    /** The action ID of the select requesting options */
    actionId: string;
    /** The adapter that received this event */
    adapter: Adapter;
    /** The current user-entered query text */
    query: string;
    /** Raw platform-specific payload */
    raw: unknown;
    /** The user requesting options */
    user: Author;
}
interface OptionsLoadGroup {
    label: string;
    options: SelectOptionElement[];
}
type OptionsLoadResult = SelectOptionElement[] | OptionsLoadGroup[];
type OptionsLoadHandler = (event: OptionsLoadEvent) => OptionsLoadResult | Promise<OptionsLoadResult | undefined> | undefined;
/**
 * Event emitted when a user submits a modal form.
 */
interface ModalSubmitEvent<TRawMessage = unknown> {
    /** The adapter that received this event */
    adapter: Adapter;
    /** The callback ID specified when creating the modal */
    callbackId: string;
    /**
     * The private metadata string set when the modal was created.
     * Use this to pass arbitrary context (e.g., JSON) through the modal lifecycle.
     */
    privateMetadata?: string;
    /** Raw platform-specific payload */
    raw: unknown;
    /**
     * The channel where the modal was originally triggered from.
     * Available when the modal was opened via SlashCommandEvent.openModal().
     */
    relatedChannel?: Channel<Record<string, unknown>, TRawMessage>;
    /**
     * The message that contained the action which opened the modal.
     * Available when the modal was opened from a message action via ActionEvent.openModal().
     * This is a SentMessage with edit/delete capabilities.
     */
    relatedMessage?: SentMessage<TRawMessage>;
    /**
     * The thread where the modal was originally triggered from.
     * Available when the modal was opened via ActionEvent.openModal().
     */
    relatedThread?: Thread<Record<string, unknown>, TRawMessage>;
    /** The user who submitted the modal */
    user: Author;
    /** Form field values keyed by input ID */
    values: Record<string, string>;
    /** Platform-specific view/dialog ID */
    viewId: string;
}
/**
 * Event emitted when a user closes/cancels a modal (requires notifyOnClose).
 */
interface ModalCloseEvent<TRawMessage = unknown> {
    /** The adapter that received this event */
    adapter: Adapter;
    /** The callback ID specified when creating the modal */
    callbackId: string;
    /**
     * The private metadata string set when the modal was created.
     * Use this to pass arbitrary context (e.g., JSON) through the modal lifecycle.
     */
    privateMetadata?: string;
    /** Raw platform-specific payload */
    raw: unknown;
    /**
     * The channel where the modal was originally triggered from.
     * Available when the modal was opened via SlashCommandEvent.openModal().
     */
    relatedChannel?: Channel<Record<string, unknown>, TRawMessage>;
    /**
     * The message that contained the action which opened the modal.
     * Available when the modal was opened from a message action via ActionEvent.openModal().
     * This is a SentMessage with edit/delete capabilities.
     */
    relatedMessage?: SentMessage<TRawMessage>;
    /**
     * The thread where the modal was originally triggered from.
     * Available when the modal was opened via ActionEvent.openModal().
     */
    relatedThread?: Thread<Record<string, unknown>, TRawMessage>;
    /** The user who closed the modal */
    user: Author;
    /** Platform-specific view/dialog ID */
    viewId: string;
}
interface ModalErrorsResponse {
    action: "errors";
    errors: Record<string, string>;
}
interface ModalUpdateResponse {
    action: "update";
    modal: ModalElement;
}
interface ModalPushResponse {
    action: "push";
    modal: ModalElement;
}
interface ModalCloseResponse {
    action: "close";
}
interface ModalClearResponse {
    action: "clear";
}
type ModalResponse = ModalCloseResponse | ModalClearResponse | ModalErrorsResponse | ModalUpdateResponse | ModalPushResponse;
type ModalSubmitHandler = (event: ModalSubmitEvent) => void | Promise<ModalResponse | void | undefined>;
type ModalCloseHandler = (event: ModalCloseEvent) => void | Promise<void>;
/**
 * Event emitted when a user invokes a slash command.
 *
 * Slash commands are triggered when a user types `/command` in the message composer.
 * The event provides access to the channel where the command was invoked, allowing
 * you to post responses using standard SDK methods.
 *
 * @example
 * ```typescript
 * chat.onSlashCommand("/help", async (event) => {
 *   // Post visible to everyone in the channel
 *   await event.channel.post("Here are the available commands...");
 * });
 *
 * chat.onSlashCommand("/secret", async (event) => {
 *   // Post ephemeral (only the invoking user sees it)
 *   await event.channel.postEphemeral(
 *     event.user,
 *     "This is just for you!",
 *     { fallbackToDM: false }
 *   );
 * });
 *
 * chat.onSlashCommand("/feedback", async (event) => {
 *   // Open a modal
 *   await event.openModal({
 *     type: "modal",
 *     callbackId: "feedback_modal",
 *     title: "Submit Feedback",
 *     children: [{ type: "text_input", id: "feedback", label: "Your feedback" }],
 *   });
 * });
 * ```
 */
interface SlashCommandEvent<TState = Record<string, unknown>> {
    /** The adapter that received this event */
    adapter: Adapter;
    /** The channel where the command was invoked */
    channel: Channel<TState>;
    /** The slash command name (e.g., "/help") */
    command: string;
    /**
     * Open a modal/dialog form in response to this slash command.
     *
     * @param modal - The modal element to display (JSX or ModalElement)
     * @returns The view/dialog ID, or undefined if modals are not supported
     */
    openModal(modal: ModalElement | ChatElement): Promise<{
        viewId: string;
    } | undefined>;
    /** Platform-specific raw payload */
    raw: unknown;
    /** Arguments text after the command (e.g., "topic search" from "/help topic search") */
    text: string;
    /** Trigger ID for opening modals (time-limited, typically ~3 seconds) */
    triggerId?: string;
    /** The user who invoked the command */
    user: Author;
}
/**
 * Handler for slash command events.
 *
 * @example
 * ```typescript
 * // Handle a specific command
 * chat.onSlashCommand("/status", async (event) => {
 *   await event.channel.post("All systems operational!");
 * });
 *
 * // Handle multiple commands
 * chat.onSlashCommand(["/help", "/info"], async (event) => {
 *   await event.channel.post(`You invoked ${event.command}`);
 * });
 *
 * // Catch-all handler
 * chat.onSlashCommand(async (event) => {
 *   console.log(`Command: ${event.command}, Args: ${event.text}`);
 * });
 * ```
 */
type SlashCommandHandler<TState = Record<string, unknown>> = (event: SlashCommandEvent<TState>) => void | Promise<void>;
interface AssistantThreadStartedEvent {
    adapter: Adapter;
    channelId: string;
    context: {
        channelId?: string;
        teamId?: string;
        enterpriseId?: string;
        threadEntryPoint?: string;
        forceSearch?: boolean;
    };
    threadId: string;
    threadTs: string;
    userId: string;
}
type AssistantThreadStartedHandler = (event: AssistantThreadStartedEvent) => void | Promise<void>;
interface AssistantContextChangedEvent {
    adapter: Adapter;
    channelId: string;
    context: {
        channelId?: string;
        teamId?: string;
        enterpriseId?: string;
        threadEntryPoint?: string;
        forceSearch?: boolean;
    };
    threadId: string;
    threadTs: string;
    userId: string;
}
type AssistantContextChangedHandler = (event: AssistantContextChangedEvent) => void | Promise<void>;
interface AppHomeOpenedEvent {
    adapter: Adapter;
    channelId: string;
    /** Folded active-view context (agent_view only); omitted otherwise. */
    entities?: AppContextEntity[];
    /**
     * The opened tab as reported by the platform (Slack: "home" or "messages").
     * Under agent_view the event fires for every tab, so use this to distinguish
     * a Home-tab open from the Messages-tab DM-open signal.
     */
    tab?: string;
    userId: string;
}
type AppHomeOpenedHandler = (event: AppHomeOpenedEvent) => void | Promise<void>;
interface AppContextEntityBase {
    enterpriseId?: string;
    teamId?: string;
}
interface AppContextChannelEntity extends AppContextEntityBase {
    channelId: string;
    kind: "channel";
}
interface AppContextCanvasEntity extends AppContextEntityBase {
    canvasId: string;
    kind: "canvas";
}
interface AppContextListEntity extends AppContextEntityBase {
    kind: "list";
    listId: string;
}
interface AppContextMessageEntity extends AppContextEntityBase {
    channelId: string;
    kind: "message";
    messageTs: string;
}
interface AppContextUnknownEntity extends AppContextEntityBase {
    kind: "unknown";
    type: string;
    value: unknown;
}
type AppContextEntity = AppContextChannelEntity | AppContextCanvasEntity | AppContextListEntity | AppContextMessageEntity | AppContextUnknownEntity;
/** Reports what the user is currently viewing (Slack `app_context_changed`, agent_view only). */
interface AppContextChangedEvent {
    adapter: Adapter;
    /** The agent conversation channel. */
    channelId: string;
    /** Entities the user is viewing, ordered by relevance. Empty when Slack sends `context: {}`. */
    entities: AppContextEntity[];
    /** Platform-specific raw payload (escape hatch). */
    raw: unknown;
    /** The user whose active view changed. */
    userId: string;
}
type AppContextChangedHandler = (event: AppContextChangedEvent) => void | Promise<void>;
interface MemberJoinedChannelEvent {
    adapter: Adapter;
    channelId: string;
    inviterId?: string;
    userId: string;
}
type MemberJoinedChannelHandler = (event: MemberJoinedChannelEvent) => void | Promise<void>;
/**
 * Resolves a stable, cross-platform user key from an inbound message context.
 *
 * Return `null` to skip persistence for this event (unknown user, system
 * message, or the bot itself). The SDK fails loudly rather than silently
 * falling back to a platform-specific ID.
 */
type IdentityResolver = (context: IdentityContext) => string | null | Promise<string | null>;
interface IdentityContext {
    /** Adapter name (e.g. "slack", "discord"). */
    adapter: string;
    author: Author;
    message: Message;
}
/**
 * Role tag on a stored message.
 *
 * - `user`: produced by the resolved end-user
 * - `assistant`: produced by this bot
 * - `system`: SDK-injected marker (handoff, summary). Adapters never produce it.
 */
type TranscriptRole = "user" | "assistant" | "system";
interface TranscriptEntry {
    /** mdast AST. Only present when `transcripts.storeFormatted` is true. */
    formatted?: FormattedContent;
    /**
     * UUID assigned by the SDK at append time. Opaque — not lexicographically
     * sortable. Entries are returned by `list()` in append order (the underlying
     * list semantics of `state.appendToList`); use `timestamp` to reason about
     * ordering across stores.
     */
    id: string;
    /** Originating adapter name. */
    platform: string;
    /** Platform-native message ID, when known. */
    platformMessageId?: string;
    role: TranscriptRole;
    /** Plain-text body — canonical field for prompt building. */
    text: string;
    /** Originating thread ID. */
    threadId: string;
    /** ms-since-epoch, set at append time on the SDK side. */
    timestamp: number;
    /** Cross-platform user key from the IdentityResolver. */
    userKey: string;
}
/** Duration shorthand: e.g. `"7d"`, `"30m"`, `"2h"`, `"45s"`. */
type DurationString = `${number}${"s" | "m" | "h" | "d"}`;
interface TranscriptsConfig {
    /** Hard cap; older messages evicted on append. Default 200. */
    maxPerUser?: number;
    /**
     * Default retention applied as the list TTL. Refreshed on every append
     * (matches `appendToList` semantics). Omit for no expiry.
     */
    retention?: number | DurationString;
    /** Persist `formatted` (mdast). Default false to keep storage small. */
    storeFormatted?: boolean;
}
/**
 * Input shape for appending a non-Message (e.g. an assistant reply you
 * just posted via `thread.post()`).
 */
interface AppendInput {
    formatted?: FormattedContent;
    platformMessageId?: string;
    role: TranscriptRole;
    text: string;
}
interface AppendOptions {
    /**
     * Required when appending an `AppendInput` (assistant/system role) — the
     * SDK has no Message instance from which to read the resolved key.
     *
     * Ignored when appending a Message; the Message's own `userKey` is used.
     */
    userKey?: string;
}
interface ListQuery {
    /** Newest N kept (still returned in chronological order). Default 50. */
    limit?: number;
    /** Filter to a subset of adapter names. */
    platforms?: string[];
    /** Filter to specific roles. Default: all. */
    roles?: TranscriptRole[];
    /** Filter to a single thread. */
    threadId?: string;
    userKey: string;
}
/**
 * Target for {@link TranscriptsApi.delete}. Wipes every stored message under
 * the given user key.
 */
interface DeleteTarget {
    userKey: string;
}
/** Query shape for {@link TranscriptsApi.count}. */
interface CountQuery {
    userKey: string;
}
/**
 * Cross-platform per-user message store.
 *
 * Distinct from the existing per-thread `threadHistory` config (which exists
 * to backfill thread context for adapters that lack server-side history APIs).
 * The Transcripts API is keyed by a resolved cross-platform user key and is
 * intended for transcript-style use cases (LLM context building, audit).
 */
interface TranscriptsApi {
    /**
     * Persist a Message (or AppendInput) under the user key.
     *
     * - For Message: `userKey` is read from the Message instance (set by the
     *   SDK during inbound dispatch via the configured IdentityResolver).
     *   No-op if the Message has no `userKey` (resolver returned null).
     * - For AppendInput: `options.userKey` is required.
     */
    append<TState = Record<string, unknown>, TRawMessage = unknown>(thread: Postable<TState, TRawMessage>, message: Message | AppendInput, options?: AppendOptions): Promise<TranscriptEntry | null>;
    /** Total stored count for a user key. */
    count(query: CountQuery): Promise<number>;
    /** GDPR / DSR delete — wipes every stored message under the user key. */
    delete(target: DeleteTarget): Promise<{
        deleted: number;
    }>;
    /**
     * Returns the most recent entries in chronological order (oldest first),
     * capped at `query.limit` (default 50).
     *
     * Pagination is intentionally not supported — the store keeps at most
     * `transcripts.maxPerUser` entries per user. To widen the window, raise
     * `maxPerUser`; to fetch a different slice, narrow with `threadId` /
     * `platforms` / `roles`.
     */
    list(query: ListQuery): Promise<TranscriptEntry[]>;
}

/** Filter can be EmojiValue objects, emoji names, or raw emoji formats */
type EmojiFilter = EmojiValue | string;
/**
 * Type-safe webhook handler that is available for each adapter.
 */
type WebhookHandler = (request: Request, options?: WebhookOptions) => Promise<Response>;
/**
 * Creates a type-safe webhooks object based on the adapter names.
 */
type Webhooks<TAdapters extends Record<string, Adapter>> = {
    [K in keyof TAdapters]: WebhookHandler;
};
/**
 * Main Chat class with type-safe adapter inference and custom thread state.
 *
 * @template TAdapters - Map of adapter names to Adapter instances
 * @template TState - Custom state type stored per-thread (default: Record<string, unknown>)
 *
 * @example
 * // Define custom thread state type
 * interface MyThreadState {
 *   aiMode?: boolean;
 *   userName?: string;
 * }
 *
 * const chat = new Chat<typeof adapters, MyThreadState>({
 *   userName: "mybot",
 *   adapters: {
 *     slack: createSlackAdapter({ ... }),
 *     teams: createTeamsAdapter({ ... }),
 *   },
 *   state: createMemoryState(),
 * });
 *
 * // Type-safe thread state
 * chat.onNewMention(async (thread, message) => {
 *   await thread.setState({ aiMode: true });
 *   const state = await thread.state; // Type: MyThreadState | null
 * });
 */
declare class Chat<TAdapters extends Record<string, Adapter> = Record<string, Adapter>, TState = Record<string, unknown>> implements ChatInstance {
    /**
     * Register this Chat instance as the global singleton.
     * Required for Thread deserialization via @workflow/serde.
     *
     * @example
     * ```typescript
     * const chat = new Chat({ ... });
     * chat.registerSingleton();
     *
     * // Now threads can be deserialized without passing chat explicitly
     * const thread = ThreadImpl.fromJSON(serializedThread);
     * ```
     */
    registerSingleton(): this;
    /**
     * Cross-platform per-user transcript store.
     *
     * Available only when `transcripts` is configured on the Chat instance
     * (and an `identity` resolver is set). Throws on access otherwise so
     * callers fail loudly rather than silently no-op'ing.
     */
    get transcripts(): TranscriptsApi;
    /**
     * Get the registered singleton Chat instance.
     * Throws if no singleton has been registered.
     */
    static getSingleton(): Chat;
    /**
     * Check if a singleton has been registered.
     */
    static hasSingleton(): boolean;
    private readonly adapters;
    private readonly _stateAdapter;
    private readonly userName;
    private readonly logger;
    private readonly _streamingUpdateIntervalMs;
    private readonly _fallbackStreamingPlaceholderText;
    private readonly _dedupeTtlMs;
    private readonly _onLockConflict;
    private readonly _threadHistory;
    private readonly _identity;
    private readonly _transcripts;
    private readonly _concurrencyStrategy;
    private readonly _concurrencyConfig;
    private readonly _concurrentSlots;
    private readonly _lockScope;
    private readonly mentionHandlers;
    private readonly directMessageHandlers;
    private readonly messagePatterns;
    private readonly subscribedMessageHandlers;
    private readonly reactionHandlers;
    private readonly actionHandlers;
    private readonly optionsLoadHandlers;
    private readonly modalSubmitHandlers;
    private readonly modalCloseHandlers;
    private readonly slashCommandHandlers;
    private readonly assistantThreadStartedHandlers;
    private readonly assistantContextChangedHandlers;
    private readonly appHomeOpenedHandlers;
    private readonly appContextChangedHandlers;
    private readonly memberJoinedChannelHandlers;
    /** Initialization state */
    private initPromise;
    private initialized;
    /**
     * Type-safe webhook handlers keyed by adapter name.
     * @example
     * chat.webhooks.slack(request, { backgroundTask: waitUntil });
     */
    readonly webhooks: Webhooks<TAdapters>;
    constructor(config: ChatConfig<TAdapters>);
    /**
     * Handle a webhook request for a specific adapter.
     * Automatically initializes adapters on first call.
     */
    private handleWebhook;
    /**
     * Ensure the chat instance is initialized.
     * This is called automatically before handling webhooks.
     */
    private ensureInitialized;
    private doInitialize;
    /**
     * Gracefully shut down the chat instance.
     */
    shutdown(): Promise<void>;
    /**
     * Initialize the chat instance and all adapters.
     * This is called automatically when handling webhooks, but can be called
     * manually for non-webhook use cases (e.g., Gateway listeners).
     */
    initialize(): Promise<void>;
    /**
     * Register a handler for new @-mentions of the bot.
     *
     * **Important**: This handler is ONLY called for mentions in **unsubscribed** threads.
     * Once a thread is subscribed (via `thread.subscribe()`), subsequent messages
     * including @-mentions go to `onSubscribedMessage` handlers instead.
     *
     * To detect mentions in subscribed threads, check `message.isMention`:
     *
     * @example
     * ```typescript
     * // Handle new mentions (unsubscribed threads only)
     * chat.onNewMention(async (thread, message) => {
     *   await thread.subscribe();  // Subscribe to follow-up messages
     *   await thread.post("Hello! I'll be watching this thread.");
     * });
     *
     * // Handle all messages in subscribed threads
     * chat.onSubscribedMessage(async (thread, message) => {
     *   if (message.isMention) {
     *     // User @-mentioned us in a thread we're already watching
     *     await thread.post("You mentioned me again!");
     *   }
     * });
     * ```
     */
    onNewMention(handler: MentionHandler<TState>): void;
    /**
     * Register a handler for direct messages.
     *
     * Called for every message received in a DM thread when at least one
     * direct message handler is registered. Direct message handlers run before
     * `onSubscribedMessage`, `onNewMention`, and pattern handlers.
     *
     * If no `onDirectMessage` handlers are registered, DMs continue through
     * normal routing. Unsubscribed DMs fall through to `onNewMention` for
     * backward compatibility.
     *
     * @param handler - Handler called for DM messages
     *
     * @example
     * ```typescript
     * chat.onDirectMessage(async (thread, message) => {
     *   await thread.subscribe();
     *   await thread.post("Thanks for the DM!");
     * });
     * ```
     */
    onDirectMessage(handler: DirectMessageHandler<TState>): void;
    /**
     * Register a handler for messages matching a regex pattern.
     *
     * @param pattern - Regular expression to match against message text
     * @param handler - Handler called when pattern matches
     *
     * @example
     * ```typescript
     * // Match messages starting with "!help"
     * chat.onNewMessage(/^!help/, async (thread, message) => {
     *   await thread.post("Available commands: !help, !status, !ping");
     * });
     * ```
     */
    onNewMessage(pattern: RegExp, handler: MessageHandler<TState>): void;
    /**
     * Register a handler for messages in subscribed threads.
     *
     * Called for all messages in threads that have been subscribed via `thread.subscribe()`.
     * This includes:
     * - Follow-up messages from users
     * - Messages that @-mention the bot (check `message.isMention`)
     *
     * Does NOT fire for:
     * - The message that triggered the subscription (e.g., the initial @mention)
     * - Messages sent by the bot itself
     *
     * @example
     * ```typescript
     * chat.onSubscribedMessage(async (thread, message) => {
     *   // Handle all follow-up messages
     *   if (message.isMention) {
     *     // User @-mentioned us in a subscribed thread
     *   }
     *   await thread.post(`Got your message: ${message.text}`);
     * });
     * ```
     */
    onSubscribedMessage(handler: SubscribedMessageHandler<TState>): void;
    /**
     * Register a handler for reaction events.
     *
     * @example
     * ```typescript
     * // Handle specific emoji using EmojiValue objects (recommended)
     * chat.onReaction([emoji.thumbs_up, emoji.heart], async (event) => {
     *   if (event.emoji === emoji.thumbs_up) {
     *     console.log("Thumbs up!");
     *   }
     * });
     *
     * // Handle all reactions
     * chat.onReaction(async (event) => {
     *   console.log(`${event.added ? "Added" : "Removed"} ${event.emoji.name}`);
     * });
     * ```
     *
     * @param emojiOrHandler - Either an array of emoji to filter (EmojiValue or string), or the handler
     * @param handler - The handler (if emoji filter is provided)
     */
    onReaction(handler: ReactionHandler): void;
    onReaction(emoji: EmojiFilter[], handler: ReactionHandler): void;
    /**
     * Register a handler for action events (button clicks in cards).
     *
     * @example
     * ```typescript
     * // Handle specific action
     * chat.onAction("approve", async (event) => {
     *   await event.thread.post("Approved!");
     * });
     *
     * // Handle multiple actions
     * chat.onAction(["approve", "reject"], async (event) => {
     *   if (event.actionId === "approve") {
     *     await event.thread.post("Approved!");
     *   } else {
     *     await event.thread.post("Rejected!");
     *   }
     * });
     *
     * // Handle all actions (catch-all)
     * chat.onAction(async (event) => {
     *   console.log(`Action: ${event.actionId}`);
     * });
     * ```
     *
     * @param actionIdOrHandler - Either an action ID, array of action IDs, or the handler
     * @param handler - The handler (if action ID filter is provided)
     */
    onAction(handler: ActionHandler): void;
    onAction(actionIds: string[] | string, handler: ActionHandler): void;
    /**
     * Register a handler for loading dynamic options for external selects.
     * Specific action IDs run before catch-all handlers.
     */
    onOptionsLoad(handler: OptionsLoadHandler): void;
    onOptionsLoad(actionIds: string[] | string, handler: OptionsLoadHandler): void;
    /**
     * Register a handler for modal form submissions.
     *
     * @example
     * ```typescript
     * // Handle specific modal
     * chat.onModalSubmit("settings-modal", async (event) => {
     *   const name = event.values["name"];
     *   await event.relatedThread?.post(`Updated name to ${name}`);
     * });
     *
     * // Handle all modal submissions
     * chat.onModalSubmit(async (event) => {
     *   console.log(`Modal ${event.callbackId} submitted`);
     * });
     * ```
     *
     * @param callbackIdOrHandler - Either a callback ID, array of callback IDs, or the handler
     * @param handler - The handler (if callback ID filter is provided)
     */
    onModalSubmit(handler: ModalSubmitHandler): void;
    onModalSubmit(callbackIds: string[] | string, handler: ModalSubmitHandler): void;
    /**
     * Register a handler for modal close/cancel events.
     * Only fires when the modal was created with `notifyOnClose: true`.
     *
     * @example
     * ```typescript
     * // Handle specific modal close
     * chat.onModalClose("settings-modal", async (event) => {
     *   console.log("User cancelled settings");
     * });
     *
     * // Handle all modal close events
     * chat.onModalClose(async (event) => {
     *   console.log(`Modal ${event.callbackId} closed`);
     * });
     * ```
     *
     * @param callbackIdOrHandler - Either a callback ID, array of callback IDs, or the handler
     * @param handler - The handler (if callback ID filter is provided)
     */
    onModalClose(handler: ModalCloseHandler): void;
    onModalClose(callbackIds: string[] | string, handler: ModalCloseHandler): void;
    /**
     * Register a handler for slash command events.
     *
     * Slash commands are triggered when a user types `/command` in the message composer.
     * Use `event.channel.post()` or `event.channel.postEphemeral()` to respond.
     *
     * @example
     * ```typescript
     * // Handle a specific command
     * chat.onSlashCommand("/help", async (event) => {
     *   await event.channel.post("Here are the available commands...");
     * });
     *
     * // Handle multiple commands
     * chat.onSlashCommand(["/status", "/health"], async (event) => {
     *   await event.channel.post("All systems operational!");
     * });
     *
     * // Handle all commands (catch-all)
     * chat.onSlashCommand(async (event) => {
     *   console.log(`Received command: ${event.command} ${event.text}`);
     * });
     *
     * // Open a modal from a slash command
     * chat.onSlashCommand("/feedback", async (event) => {
     *   await event.openModal({
     *     callbackId: "feedback_modal",
     *     title: "Submit Feedback",
     *     inputs: [{ id: "feedback", type: "text_input", label: "Your feedback" }],
     *   });
     * });
     * ```
     *
     * @param commandOrHandler - Either a command, array of commands, or the handler
     * @param handler - The handler (if command filter is provided)
     */
    onSlashCommand(handler: SlashCommandHandler<TState>): void;
    onSlashCommand(commands: string[] | string, handler: SlashCommandHandler<TState>): void;
    onAssistantThreadStarted(handler: AssistantThreadStartedHandler): void;
    onAssistantContextChanged(handler: AssistantContextChangedHandler): void;
    onAppHomeOpened(handler: AppHomeOpenedHandler): void;
    onAppContextChanged(handler: AppContextChangedHandler): void;
    onMemberJoinedChannel(handler: MemberJoinedChannelHandler): void;
    /**
     * Get an adapter by name with type safety.
     */
    getAdapter<K extends keyof TAdapters>(name: K): TAdapters[K];
    /**
     * Get a JSON.parse reviver function that automatically deserializes
     * chat:Thread and chat:Message objects.
     *
     * Use this when parsing JSON that contains serialized Thread or Message objects
     * (e.g., from workflow engine payloads).
     *
     * @returns A reviver function for JSON.parse
     *
     * @example
     * ```typescript
     * // Parse workflow payload with automatic deserialization
     * const data = JSON.parse(payload, chat.reviver());
     *
     * // data.thread is now a ThreadImpl instance
     * // data.message is now a Message object with Date fields restored
     * await data.thread.post("Hello from workflow!");
     * ```
     */
    reviver(): (key: string, value: unknown) => unknown;
    /**
     * Process an incoming message from an adapter.
     * Handles waitUntil registration and error catching internally.
     * Adapters should call this instead of handleIncomingMessage directly.
     */
    processMessage(adapter: Adapter, threadId: string, messageOrFactory: Message | (() => Promise<Message>), options?: WebhookOptions): Promise<void>;
    /**
     * Process an incoming reaction event from an adapter.
     * Handles waitUntil registration and error catching internally.
     */
    processReaction(event: Omit<ReactionEvent, "adapter" | "thread"> & {
        adapter?: Adapter;
    }, options?: WebhookOptions): void;
    /**
     * Process an incoming action event (button click) from an adapter.
     * Handles waitUntil registration and error catching internally.
     */
    processAction(event: Omit<ActionEvent, "thread" | "openModal"> & {
        adapter: Adapter;
    }, options: WebhookOptions | undefined): Promise<void>;
    processOptionsLoad(event: OptionsLoadEvent, _options?: WebhookOptions): Promise<OptionsLoadResult | undefined>;
    processModalSubmit(event: Omit<ModalSubmitEvent, "relatedThread" | "relatedMessage" | "relatedChannel">, contextId?: string, options?: WebhookOptions): Promise<ModalResponse | undefined>;
    processModalClose(event: Omit<ModalCloseEvent, "relatedThread" | "relatedMessage" | "relatedChannel">, contextId?: string, options?: WebhookOptions): void;
    /**
     * Process an incoming slash command from an adapter.
     * Handles waitUntil registration and error catching internally.
     */
    processSlashCommand(event: Omit<SlashCommandEvent, "channel" | "openModal"> & {
        adapter: Adapter;
        channelId: string;
    }, options: WebhookOptions | undefined): void;
    processAssistantThreadStarted(event: AssistantThreadStartedEvent, options?: WebhookOptions): void;
    processAssistantContextChanged(event: AssistantContextChangedEvent, options?: WebhookOptions): void;
    processAppHomeOpened(event: AppHomeOpenedEvent, options?: WebhookOptions): void;
    processAppContextChanged(event: AppContextChangedEvent, options?: WebhookOptions): void;
    processMemberJoinedChannel(event: MemberJoinedChannelEvent, options?: WebhookOptions): void;
    /**
     * Handle a slash command event internally.
     */
    private handleSlashCommandEvent;
    /**
     * Store modal context server-side with a context ID.
     * Called when opening a modal to preserve thread/message/channel for the submit handler.
     */
    private storeModalContext;
    /**
     * Retrieve and delete modal context from server-side storage.
     * Called when processing modal submit/close to reconstruct thread/message/channel.
     */
    private retrieveModalContext;
    /**
     * Handle an action event internally.
     */
    private handleActionEvent;
    /**
     * Handle a reaction event internally.
     */
    private handleReactionEvent;
    getState(): StateAdapter;
    getUserName(): string;
    getLogger(prefix?: string): Logger;
    /**
     * Open a direct message conversation with a user.
     *
     * Accepts either a user ID string or an Author object (from message.author or event.user).
     *
     * The adapter is automatically inferred from the userId format:
     * - Slack: `U...` (e.g., "U00FAKEUSER1")
     * - Teams: `29:...` (e.g., "29:198PbJuw...")
     * - Google Chat: `users/...` (e.g., "users/100000000000000000001")
     * - Discord: numeric snowflake (e.g., "1033044521375764530")
     *
     * @param user - Platform-specific user ID string, or an Author object
     * @returns A Thread that can be used to post messages
     *
     * @example
     * ```ts
     * // Using user ID directly
     * const dmThread = await chat.openDM("U123456");
     * await dmThread.post("Hello via DM!");
     *
     * // Using Author object from a message
     * chat.onSubscribedMessage(async (thread, message) => {
     *   const dmThread = await chat.openDM(message.author);
     *   await dmThread.post("Hello via DM!");
     * });
     * ```
     */
    openDM(user: string | Author): Promise<Thread<TState>>;
    /**
     * Look up user information by user ID.
     *
     * The adapter is automatically inferred from the user ID format.
     * Returns user details including email (where available — requires
     * appropriate scopes on some platforms, e.g. `users:read.email` on Slack).
     *
     * @param user - Platform-specific user ID string, or an Author object
     * @returns User info, or null if user not found
     *
     * @example
     * ```typescript
     * const user = await chat.getUser("U123456");
     * console.log(user?.email); // "alice@company.com"
     * ```
     */
    getUser(user: string | Author): Promise<UserInfo | null>;
    /**
     * Get a Channel by its channel ID.
     *
     * The adapter is automatically inferred from the channel ID prefix.
     *
     * @param channelId - Channel ID (e.g., "slack:C123ABC", "gchat:spaces/ABC123")
     * @returns A Channel that can be used to list threads, post messages, iterate messages, etc.
     *
     * @example
     * ```typescript
     * const channel = chat.channel("slack:C123ABC");
     *
     * // Iterate messages newest first
     * for await (const msg of channel.messages) {
     *   console.log(msg.text);
     * }
     *
     * // List threads
     * for await (const t of channel.threads()) {
     *   console.log(t.rootMessage.text, t.replyCount);
     * }
     *
     * // Post to channel
     * await channel.post("Hello channel!");
     * ```
     */
    channel(channelId: string): Channel<TState>;
    /**
     * Get a Thread handle by its thread ID.
     *
     * The adapter is automatically inferred from the thread ID prefix.
     *
     * @param threadId - Full thread ID (e.g., "slack:C123ABC:1234567890.123456")
     * @returns A Thread that can be used to post messages, subscribe, etc.
     *
     * @example
     * ```typescript
     * const thread = chat.thread("slack:C123ABC:1234567890.123456");
     * await thread.post("Hello from outside a webhook!");
     * ```
     */
    thread(threadId: string): Thread<TState>;
    /**
     * Infer which adapter to use based on the userId format.
     */
    private inferAdapterFromUserId;
    /**
     * Resolve the lock key for a message based on lock scope.
     * With 'thread' scope, returns threadId. With 'channel' scope,
     * returns channelId (derived via adapter.channelIdFromThreadId).
     */
    private getLockKey;
    /**
     * Handle an incoming message from an adapter.
     * This is called by adapters when they receive a webhook.
     *
     * The Chat class handles common concerns centrally:
     * - Deduplication: Same message may arrive multiple times (e.g., Slack sends
     *   both `message` and `app_mention` events, GChat sends direct webhook + Pub/Sub)
     * - Bot filtering: Messages from the bot itself are skipped
     * - Concurrency: Controlled by `concurrency` config (drop, queue, debounce, burst, concurrent)
     */
    handleIncomingMessage(adapter: Adapter, threadId: string, message: Message): Promise<void>;
    /**
     * Drop strategy: acquire lock or fail. Original behavior.
     */
    private handleDrop;
    /**
     * Queue/Debounce strategy: enqueue if lock is busy, drain after processing.
     */
    private handleQueueOrDebounce;
    /**
     * Debounce loop: wait for debounceMs, check if newer message arrived,
     * repeat until no new messages, then process the final message.
     */
    private debounceLoop;
    /**
     * Drain queue: collect all pending messages, dispatch the latest with
     * skipped context, then check for more.
     */
    private drainQueue;
    /**
     * Concurrent strategy: no locking, process immediately — but cap
     * simultaneous handlers per thread at `maxConcurrent` (default Infinity).
     */
    private handleConcurrent;
    private acquireConcurrentSlot;
    private releaseConcurrentSlot;
    /**
     * Dispatch a message to the appropriate handler chain based on
     * subscription status, mention detection, and pattern matching.
     */
    private dispatchToHandlers;
    private setMentionFlags;
    private createThread;
    /**
     * Detect if the bot was mentioned in the message.
     * All adapters normalize mentions to @name format, so we just check for @username.
     */
    private detectMention;
    private escapeRegex;
    /**
     * Reconstruct a proper Message instance from a dequeued entry.
     * After JSON roundtrip through the state adapter, the message is a plain
     * object (not a Message instance). This restores class invariants like
     * `links` defaulting to `[]` and `metadata.dateSent` being a Date.
     */
    private rehydrateMessage;
    private runHandlers;
}

/**
 * Content part types structurally identical to AI SDK's TextPart, ImagePart,
 * FilePart so that AiMessage[] is directly assignable to ModelMessage[].
 * @see https://ai-sdk.dev/docs/reference/ai-sdk-core/model-message
 */
/** Matches AI SDK's DataContent */
type DataContent = string | Uint8Array | ArrayBuffer | Buffer;
interface AiTextPart {
    text: string;
    type: "text";
}
interface AiImagePart {
    image: DataContent | URL;
    mediaType?: string;
    type: "image";
}
interface AiFilePart {
    data: DataContent | URL;
    filename?: string;
    mediaType: string;
    type: "file";
}
type AiMessagePart = AiTextPart | AiImagePart | AiFilePart;
/**
 * A message formatted for AI SDK consumption.
 *
 * This is a discriminated union matching AI SDK's ModelMessage type:
 * - User messages can have text, image, and file parts
 * - Assistant messages have string content only
 */
type AiMessage = AiUserMessage | AiAssistantMessage;
interface AiUserMessage {
    content: string | AiMessagePart[];
    role: "user";
}
interface AiAssistantMessage {
    content: string;
    role: "assistant";
}
/**
 * Options for converting messages to AI SDK format.
 */
interface ToAiMessagesOptions {
    /** When true, prefixes user messages with "[username]: " for multi-user context */
    includeNames?: boolean;
    /**
     * Called when an attachment type is not supported (video, audio).
     * Defaults to `console.warn`.
     */
    onUnsupportedAttachment?: (attachment: Attachment, message: Message) => void;
    /**
     * Called for each message after default processing (text, links, attachments).
     * Return the message (modified or as-is) to include it, or `null` to skip it.
     *
     * @param aiMessage - The processed AI message
     * @param source - The original chat Message
     * @returns The message to include, or null to skip
     */
    transformMessage?: (aiMessage: AiMessage, source: Message) => AiMessage | null | Promise<AiMessage | null>;
}
/**
 * Convert chat SDK messages to AI SDK conversation format.
 *
 * - Filters out messages with empty/whitespace-only text
 * - Maps `author.isMe === true` to `"assistant"`, otherwise `"user"`
 * - Uses `message.text` for content
 * - Appends link metadata when available
 * - Includes image attachments and text files as `FilePart`
 * - Uses `fetchData()` when available to include attachment data inline (base64)
 * - Warns on unsupported attachment types (video, audio)
 *
 * Works with `FetchResult.messages`, `thread.recentMessages`, or collected iterables.
 *
 * @example
 * ```typescript
 * const result = await thread.adapter.fetchMessages(thread.id, { limit: 20 });
 * const history = await toAiMessages(result.messages);
 * const response = await agent.stream({ prompt: history });
 * ```
 */
declare function toAiMessages(messages: Message[], options?: ToAiMessagesOptions): Promise<AiMessage[]>;

export { ConsoleLogger as $, type AiAssistantMessage as A, type AppContextMessageEntity as B, Chat as C, type AppContextUnknownEntity as D, type EmojiFormats as E, type AppHomeOpenedEvent as F, type AppHomeOpenedHandler as G, type AppendInput as H, type AppendOptions as I, type AssistantContextChangedEvent as J, type AssistantContextChangedHandler as K, type AssistantThreadStartedEvent as L, Message as M, type AssistantThreadStartedHandler as N, type Attachment as O, type PostableObject as P, type Author as Q, type Channel as R, type StreamChunk as S, type ToAiMessagesOptions as T, ChannelImpl as U, type ChannelInfo as V, type WellKnownEmoji as W, type ChatConfig as X, type ChatInstance as Y, type ConcurrencyConfig as Z, type ConcurrencyStrategy as _, type ChannelVisibility as a, type SlashCommandHandler as a$, type CountQuery as a0, type DeleteTarget as a1, type DirectMessageHandler as a2, type DurationString as a3, type Emoji as a4, type EphemeralMessage as a5, type FetchDirection as a6, type FetchOptions as a7, type FetchResult as a8, type FileUpload as a9, type ModalPushResponse as aA, type ModalResponse as aB, type ModalSubmitEvent as aC, type ModalSubmitHandler as aD, type ModalUpdateResponse as aE, type OptionsLoadEvent as aF, type OptionsLoadGroup as aG, type OptionsLoadHandler as aH, type OptionsLoadResult as aI, type PlanUpdateChunk as aJ, type PostEphemeralOptions as aK, type Postable as aL, type PostableAst as aM, type PostableCard as aN, type PostableMarkdown as aO, type PostableMessage as aP, type PostableRaw as aQ, type QueueEntry as aR, type RawMessage as aS, type ReactionEvent as aT, type ReactionHandler as aU, type ScheduledMessage as aV, type SentMessage as aW, type SerializedChannel as aX, type SerializedMessage as aY, type SerializedThread as aZ, type SlashCommandEvent as a_, type FormattedContent as aa, type IdentityContext as ab, type IdentityResolver as ac, type LinkPreview as ad, type ListQuery as ae, type ListThreadsOptions as af, type ListThreadsResult as ag, type Lock as ah, type LockScope as ai, type LockScopeContext as aj, type LogLevel as ak, type Logger as al, type MarkdownTextChunk as am, type MemberJoinedChannelEvent as an, type MemberJoinedChannelHandler as ao, type MentionHandler as ap, type MessageContext as aq, type MessageData as ar, type MessageHandler as as, type MessageMetadata as at, type MessageSubject as au, type ModalClearResponse as av, type ModalCloseEvent as aw, type ModalCloseHandler as ax, type ModalCloseResponse as ay, type ModalErrorsResponse as az, type AiFilePart as b, type StateAdapter as b0, type StreamOptions as b1, type SubscribedMessageHandler as b2, THREAD_STATE_TTL_MS as b3, type TaskUpdateChunk as b4, type Thread as b5, ThreadImpl as b6, type ThreadInfo as b7, type ThreadSummary as b8, type TranscriptEntry as b9, type TranscriptRole as ba, type TranscriptsApi as bb, type TranscriptsConfig as bc, type UserInfo as bd, type WebhookOptions as be, deriveChannelId as bf, isPostableObject as bg, type AiImagePart as c, type AiMessage as d, type AiMessagePart as e, type AiTextPart as f, type AiUserMessage as g, type Adapter as h, type PostableObjectContext as i, ThreadHistoryCache as j, type ThreadHistoryConfig as k, type StreamEvent as l, type EmojiMapConfig as m, type EmojiValue as n, type CustomEmojiMap as o, type AdapterPostableMessage as p, type ActionEvent as q, type ActionHandler as r, type AppContextCanvasEntity as s, toAiMessages as t, type AppContextChangedEvent as u, type AppContextChangedHandler as v, type AppContextChannelEntity as w, type AppContextEntity as x, type AppContextEntityBase as y, type AppContextListEntity as z };
