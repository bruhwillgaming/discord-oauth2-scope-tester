const { Client, GatewayIntentBits, Events, REST, Routes, SlashCommandBuilder } = require("discord.js");
function startBot(token, clientId) {
  if (!token) { console.log("[bot] DISCORD_BOT_TOKEN not set; bot process is disabled."); return null; }
  const client = new Client({ intents: [GatewayIntentBits.Guilds] });
  const commands = [new SlashCommandBuilder().setName("ping").setDescription("Check whether the OAuth2 tester bot is online.").toJSON()];
  client.once(Events.ClientReady, async readyClient => {
    console.log(`[bot] Logged in as ${readyClient.user.tag}`);
    if (clientId) try {
      const rest = new REST({ version: "10" }).setToken(token);
      await rest.put(Routes.applicationCommands(clientId), { body: commands });
      console.log("[bot] Registered /ping.");
    } catch (error) { console.error("[bot] Could not register slash commands:", error.message); }
  });
  client.on(Events.InteractionCreate, async interaction => {
    if (interaction.isChatInputCommand() && interaction.commandName === "ping")
      await interaction.reply({ content: "Pong! OAuth2 dashboard is separate from bot authorization.", ephemeral: true });
  });
  client.login(token).catch(error => console.error("[bot] Login failed:", error.message));
  return client;
}
module.exports = { startBot };
