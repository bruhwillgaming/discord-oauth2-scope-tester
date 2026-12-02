// `bot` is deliberately excluded. Some scopes are restricted, legacy, or
// only useful with Discord's local RPC; authorization does not guarantee
// that every API endpoint will be available to every application.
const SCOPES = [
  { name: "identify", description: "Read the authorizing user's basic profile.", group: "User" },
  { name: "email", description: "Request the user's verified email address.", group: "User" },
  { name: "connections", description: "Read linked accounts.", group: "User" },
  { name: "guilds", description: "List servers the user belongs to.", group: "Guilds" },
  { name: "guilds.members.read", description: "Read the user's member record in a server.", group: "Guilds" },
  { name: "guilds.join", description: "Add the user to a server with a valid access token and server authorization.", group: "Guilds" },
  { name: "gdm.join", description: "Join a group DM (restricted availability).", group: "Messaging" },
  { name: "webhook.incoming", description: "Create an incoming webhook during authorization.", group: "Webhooks" },
  { name: "applications.commands", description: "Authorize application commands.", group: "Applications" },
  { name: "applications.commands.update", description: "Update application command permissions (availability may be restricted).", group: "Applications" },
  { name: "applications.store.update", description: "Application store update access (restricted).", group: "Applications" },
  { name: "applications.entitlements", description: "Read application entitlements.", group: "Applications" },
  { name: "activities.read", description: "Read activity information (restricted/local RPC context).", group: "Activities & RPC" },
  { name: "activities.write", description: "Write activity information (restricted/local RPC context).", group: "Activities & RPC" },
  { name: "relationships.read", description: "Read relationships (restricted/local RPC context).", group: "Activities & RPC" },
  { name: "rpc", description: "Connect to the local Discord RPC interface (not a normal web API permission).", group: "Activities & RPC" },
  { name: "rpc.notifications.read", description: "Read local RPC notifications (restricted).", group: "Activities & RPC" },
  { name: "messages.read", description: "Read messages through local RPC (restricted).", group: "Activities & RPC" },
  { name: "voice", description: "Access local voice features through RPC (restricted).", group: "Activities & RPC" }
];
const SCOPE_NAMES = new Set(SCOPES.map(scope => scope.name));
module.exports = { SCOPES, SCOPE_NAMES };
