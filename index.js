
const {
  Client,
  GatewayIntentBits,
  EmbedBuilder
} = require("discord.js");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

const PREFIX = "!";

client.once("ready", () => {
  console.log(`Logged in as ${client.user.tag}`);
  client.user.setActivity("your server", {
    type: 3
  });
});

client.on("messageCreate", async (message) => {
  if (message.author.bot || !message.content.startsWith(PREFIX)) return;

  const args = message.content.slice(PREFIX.length).trim().split(/ +/);
  const command = args.shift().toLowerCase();

  if (command === "ping") {
    return message.reply(`Pong! ${client.ws.ping}ms`);
  }

  if (command === "help") {
    const embed = new EmbedBuilder()
      .setTitle("Bot Commands")
      .setColor(0x5865F2)
      .setDescription(
        [
          "`!ping` - Check bot latency",
          "`!help` - Show commands",
          "`!server` - Server information",
          "`!user` - Your user information"
        ].join("\n")
      );

    return message.reply({ embeds: [embed] });
  }

  if (command === "server") {
    const embed = new EmbedBuilder()
      .setTitle(message.guild.name)
      .setColor(0x5865F2)
      .addFields(
        { name: "Members", value: `${message.guild.memberCount}`, inline: true },
        { name: "Server ID", value: message.guild.id, inline: true }
      );

    return message.reply({ embeds: [embed] });
  }

  if (command === "user") {
    const embed = new EmbedBuilder()
      .setTitle("User Information")
      .setColor(0x5865F2)
      .setThumbnail(message.author.displayAvatarURL())
      .addFields(
        { name: "Username", value: message.author.username },
        { name: "User ID", value: message.author.id }
      );

    return message.reply({ embeds: [embed] });
  }
});

client.login(process.env.DISCORD_TOKEN);
