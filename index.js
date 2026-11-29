
const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  PermissionsBitField,
  ChannelType,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  SlashCommandBuilder,
  REST,
  Routes
} = require("discord.js");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers
  ]
});

const PREFIX = "!";
const economy = new Map();
const levels = new Map();
const cooldowns = new Map();

const commands = [
  new SlashCommandBuilder().setName("help").setDescription("Show bot commands"),
  new SlashCommandBuilder().setName("ping").setDescription("Check bot latency"),
  new SlashCommandBuilder().setName("server").setDescription("Server information"),
  new SlashCommandBuilder().setName("user").setDescription("User information"),
  new SlashCommandBuilder().setName("balance").setDescription("Check your balance"),
  new SlashCommandBuilder().setName("daily").setDescription("Claim daily coins"),
  new SlashCommandBuilder().setName("work").setDescription("Work for coins"),
  new SlashCommandBuilder().setName("leaderboard").setDescription("Show XP leaderboard"),
  new SlashCommandBuilder().setName("ban").setDescription("Ban a member")
    .addUserOption(o => o.setName("user").setDescription("Member to ban").setRequired(true))
    .addStringOption(o => o.setName("reason").setDescription("Reason")),
  new SlashCommandBuilder().setName("kick").setDescription("Kick a member")
    .addUserOption(o => o.setName("user").setDescription("Member to kick").setRequired(true))
    .addStringOption(o => o.setName("reason").setDescription("Reason")),
  new SlashCommandBuilder().setName("timeout").setDescription("Timeout a member")
    .addUserOption(o => o.setName("user").setDescription("Member to timeout").setRequired(true))
    .addIntegerOption(o => o.setName("minutes").setDescription("Duration in minutes").setRequired(true).setMinValue(1).setMaxValue(40320)),
  new SlashCommandBuilder().setName("clear").setDescription("Delete messages")
    .addIntegerOption(o => o.setName("amount").setDescription("Number of messages").setRequired(true).setMinValue(1).setMaxValue(100)),
  new SlashCommandBuilder().setName("announce").setDescription("Send an announcement")
    .addStringOption(o => o.setName("message").setDescription("Announcement text").setRequired(true)),
  new SlashCommandBuilder().setName("lock").setDescription("Lock this channel"),
  new SlashCommandBuilder().setName("unlock").setDescription("Unlock this channel"),
  new SlashCommandBuilder().setName("ticketpanel").setDescription("Create a ticket panel")
].map(c => c.toJSON());

function getAccount(id) {
  if (!economy.has(id)) {
    economy.set(id, { coins: 0, lastDaily: 0 });
  }
  return economy.get(id);
}

function getLevel(id) {
  if (!levels.has(id)) {
    levels.set(id, { xp: 0, level: 0 });
  }
  return levels.get(id);
}

function isAdmin(member) {
  return member.permissions.has(PermissionsBitField.Flags.Administrator);
}

function helpEmbed() {
  return new EmbedBuilder()
    .setTitle("My Discord Bot | Commands")
    .setColor(0x5865F2)
    .addFields(
      { name: "General", value: "`!help` `!ping` `!server` `!user`" },
      { name: "Moderation", value: "`!ban @user` `!kick @user` `!timeout @user minutes` `!clear amount`" },
      { name: "Economy", value: "`!balance` `!daily` `!work`" },
      { name: "Leveling", value: "`!level` `!leaderboard`" },
      { name: "Administration", value: "`!announce message` `!lock` `!unlock`" },
      { name: "Tickets", value: "`!ticketpanel`" },
      { name: "Slash Commands", value: "Use `/` to see the slash command list." }
    )
    .setFooter({ text: "My Discord Bot" });
}

async function registerCommands() {
  const token = process.env.DISCORD_TOKEN;
  const clientId = process.env.CLIENT_ID;
  const guildId = process.env.GUILD_ID;

  if (!token || !clientId) {
    console.log("Missing DISCORD_TOKEN or CLIENT_ID. Slash commands not registered.");
    return;
  }

  const rest = new REST({ version: "10" }).setToken(token);

  try {
    if (guildId) {
      await rest.put(
        Routes.applicationGuildCommands(clientId, guildId),
        { body: commands }
      );
      console.log("Guild slash commands registered.");
    } else {
      await rest.put(
        Routes.applicationCommands(clientId),
        { body: commands }
      );
      console.log("Global slash commands registered. They may take time to appear.");
    }
  } catch (error) {
    console.error("Slash registration failed:", error);
  }
}

client.once("ready", async () => {
  console.log(`Bot online as ${client.user.tag}`);
  client.user.setActivity("your server | !help");
  await registerCommands();
});

// WELCOME AND AUTO ROLE

client.on("guildMemberAdd", async member => {
  const welcomeChannelId = process.env.WELCOME_CHANNEL_ID;
  const autoRoleId = process.env.AUTO_ROLE_ID;

  if (autoRoleId) {
    try {
      await member.roles.add(autoRoleId);
    } catch (error) {
      console.error("Auto role error:", error);
    }
  }

  if (welcomeChannelId) {
    const channel = member.guild.channels.cache.get(welcomeChannelId);

    if (channel) {
      channel.send(`Welcome ${member} to **${member.guild.name}**!`);
    }
  }
});

// LEVELING

client.on("messageCreate", async message => {
  if (message.author.bot || !message.guild) return;

  const userLevel = getLevel(message.author.id);
  const now = Date.now();
  const cooldownKey = `xp_${message.author.id}`;

  if (!cooldowns.has(cooldownKey) || now - cooldowns.get(cooldownKey) > 60000) {
    cooldowns.set(cooldownKey, now);
    userLevel.xp += Math.floor(Math.random() * 11) + 10;

    const requiredXP = (userLevel.level + 1) * 100;

    if (userLevel.xp >= requiredXP) {
      userLevel.xp -= requiredXP;
      userLevel.level++;

      message.channel.send(
        `${message.author}, congratulations! You reached level ${userLevel.level}!`
      );
    }
  }

  if (!message.content.startsWith(PREFIX)) return;

  const args = message.content.slice(PREFIX.length).trim().split(/\s+/);
  const command = args.shift().toLowerCase();

  try {
    switch (command) {
      case "help":
        return message.reply({ embeds: [helpEmbed()] });

      case "ping":
        return message.reply(`Pong! ${client.ws.ping}ms`);

      case "server": {
        const embed = new EmbedBuilder()
          .setTitle(message.guild.name)
          .setColor(0x5865F2)
          .addFields(
            { name: "Members", value: `${message.guild.memberCount}`, inline: true },
            { name: "Server ID", value: message.guild.id, inline: true }
          );
        return message.reply({ embeds: [embed] });
      }

      case "user": {
        const user = message.mentions.users.first() || message.author;
        const embed = new EmbedBuilder()
          .setTitle("User Information")
          .setThumbnail(user.displayAvatarURL())
          .setColor(0x5865F2)
          .addFields(
            { name: "Username", value: user.username },
            { name: "User ID", value: user.id }
          );
        return message.reply({ embeds: [embed] });
      }

      case "balance": {
        const account = getAccount(message.author.id);
        return message.reply(`You have **${account.coins} coins**.`);
      }

      case "daily": {
        const account = getAccount(message.author.id);
        const day = 86400000;

        if (Date.now() - account.lastDaily < day) {
          return message.reply("You already claimed your daily reward. Try again tomorrow.");
        }

        account.coins += 500;
        account.lastDaily = Date.now();
        return message.reply("You received **500 coins**!");
      }

      case "work": {
        const account = getAccount(message.author.id);
        const reward = Math.floor(Math.random() * 201) + 100;
        account.coins += reward;
        return message.reply(`You worked and earned **${reward} coins**!`);
      }

      case "level": {
        const data = getLevel(message.author.id);
        return message.reply(`Your level is **${data.level}** with ${data.xp} XP.`);
      }

      case "leaderboard": {
        const sorted = [...levels.entries()]
          .sort((a, b) => b[1].level - a[1].level || b[1].xp - a[1].xp)
          .slice(0, 10);

        const description = sorted.length
          ? sorted.map(([id, data], i) =>
              `**${i + 1}.** <@${id}> — Level ${data.level} (${data.xp} XP)`
            ).join("\n")
          : "No levels yet.";

        return message.reply({
          embeds: [new EmbedBuilder().setTitle("XP Leaderboard").setColor(0x5865F2).setDescription(description)]
        });
      }

      case "ban": {
        if (!message.member.permissions.has(PermissionsBitField.Flags.BanMembers))
          return message.reply("You need the Ban Members permission.");

        const member = message.mentions.members.first();
        if (!member) return message.reply("Mention a member to ban.");

        if (!member.bannable) return message.reply("I cannot ban this member.");

        await member.ban({ reason: args.slice(1).join(" ") || "No reason provided" });
        return message.reply(`Banned ${member.user.tag}.`);
      }

      case "kick": {
        if (!message.member.permissions.has(PermissionsBitField.Flags.KickMembers))
          return message.reply("You need the Kick Members permission.");

        const member = message.mentions.members.first();
        if (!member) return message.reply("Mention a member to kick.");

        if (!member.kickable) return message.reply("I cannot kick this member.");

        await member.kick(args.slice(1).join(" ") || "No reason provided");
        return message.reply(`Kicked ${member.user.tag}.`);
      }

      case "timeout": {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers))
          return message.reply("You need the Moderate Members permission.");

        const member = message.mentions.members.first();
        const minutes = parseInt(args[1]);

        if (!member || !minutes || minutes < 1 || minutes > 40320)
          return message.reply("Usage: !timeout @user minutes (maximum 40320).");

        if (!member.moderatable) return message.reply("I cannot timeout this member.");

        await member.timeout(minutes * 60000);
        return message.reply(`Timed out ${member.user.tag} for ${minutes} minutes.`);
      }

      case "clear": {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages))
          return message.reply("You need Manage Messages permission.");

        const amount = parseInt(args[0]);

        if (!amount || amount < 1 || amount > 100)
          return message.reply("Usage: !clear 1-100");

        const deleted = await message.channel.bulkDelete(amount, true);
        return message.channel.send(`Deleted ${deleted.size} messages.`);
      }

      case "announce": {
        if (!isAdmin(message.member))
          return message.reply("Administrator permission required.");

        const text = args.join(" ");
        if (!text) return message.reply("Write an announcement.");

        const embed = new EmbedBuilder()
          .setTitle("Announcement")
          .setDescription(text)
          .setColor(0x5865F2)
          .setTimestamp();

        return message.channel.send({ embeds: [embed] });
      }

      case "lock": {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels))
          return message.reply("You need Manage Channels permission.");

        await message.channel.permissionOverwrites.edit(
          message.guild.roles.everyone,
          { SendMessages: false }
        );

        return message.reply("Channel locked.");
      }

      case "unlock": {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels))
          return message.reply("You need Manage Channels permission.");

        await message.channel.permissionOverwrites.edit(
          message.guild.roles.everyone,
          { SendMessages: null }
        );

        return message.reply("Channel unlocked.");
      }

      case "ticketpanel": {
        if (!isAdmin(message.member))
          return message.reply("Administrator permission required.");

        const embed = new EmbedBuilder()
          .setTitle("Support Tickets")
          .setDescription("Press the button below to open a private support ticket.")
          .setColor(0x5865F2);

        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId("open_ticket")
            .setLabel("Create Ticket")
            .setStyle(ButtonStyle.Primary)
        );

        return message.channel.send({ embeds: [embed], components: [row] });
      }
    }
  } catch (error) {
    console.error(error);
    return message.reply("Something went wrong while running this command.");
  }
});

// SLASH COMMANDS AND BUTTONS

client.on("interactionCreate", async interaction => {
  try {
    if (interaction.isButton()) {
      if (interaction.customId === "open_ticket") {
        const existing = interaction.guild.channels.cache.find(
          c => c.name === `ticket-${interaction.user.id}`
        );

        if (existing) {
          return interaction.reply({
            content: `You already have a ticket: ${existing}`,
            ephemeral: true
          });
        }

        const channel = await interaction.guild.channels.create({
          name: `ticket-${interaction.user.id}`,
          type: ChannelType.GuildText,
          permissionOverwrites: [
            {
              id: interaction.guild.roles.everyone.id,
              deny: [PermissionsBitField.Flags.ViewChannel]
            },
            {
              id: interaction.user.id,
              allow: [
                PermissionsBitField.Flags.ViewChannel,
                PermissionsBitField.Flags.SendMessages,
                PermissionsBitField.Flags.ReadMessageHistory
              ]
            },
            {
              id: client.user.id,
              allow: [
                PermissionsBitField.Flags.ViewChannel,
                PermissionsBitField.Flags.SendMessages,
                PermissionsBitField.Flags.ManageChannels
              ]
            }
          ]
        });

        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId("close_ticket")
            .setLabel("Close Ticket")
            .setStyle(ButtonStyle.Danger)
        );

        await channel.send({
          content: `${interaction.user} Welcome! Explain your issue here.`,
          components: [row]
        });

        return interaction.reply({
          content: `Your ticket has been created: ${channel}`,
          ephemeral: true
        });
      }

      if (interaction.customId === "close_ticket") {
        if (
          !interaction.memberPermissions.has(PermissionsBitField.Flags.ManageChannels) &&
          !interaction.channel.name.startsWith("ticket-")
        ) {
          return interaction.reply({ content: "You cannot close this ticket.", ephemeral: true });
        }

        await interaction.reply("Ticket will close in 3 seconds.");
        setTimeout(() => interaction.channel.delete().catch(console.error), 3000);
        return;
      }
    }

    if (!interaction.isChatInputCommand()) return;

    const { commandName, options, member, user, guild } = interaction;

    switch (commandName) {
      case "help":
        return interaction.reply({ embeds: [helpEmbed()], ephemeral: true });

      case "ping":
        return interaction.reply(`Pong! ${client.ws.ping}ms`);

      case "server":
        return interaction.reply({
          embeds: [
            new EmbedBuilder()
              .setTitle(guild.name)
              .setColor(0x5865F2)
              .addFields(
                { name: "Members", value: `${guild.memberCount}`, inline: true },
                { name: "Server ID", value: guild.id, inline: true }
              )
          ]
        });

      case "user": {
        const target = options.getUser("user") || user;
        return interaction.reply({
          embeds: [
            new EmbedBuilder()
              .setTitle("User Information")
              .setThumbnail(target.displayAvatarURL())
              .setColor(0x5865F2)
              .addFields(
                { name: "Username", value: target.username },
                { name: "User ID", value: target.id }
              )
          ]
        });
      }

      case "balance":
        return interaction.reply(`You have **${getAccount(user.id).coins} coins**.`);

      case "daily": {
        const account = getAccount(user.id);

        if (Date.now() - account.lastDaily < 86400000)
          return interaction.reply({ content: "You already claimed your daily reward.", ephemeral: true });

        account.coins += 500;
        account.lastDaily = Date.now();
        return interaction.reply("You received **500 coins**!");
      }

      case "work": {
        const account = getAccount(user.id);
        const reward = Math.floor(Math.random() * 201) + 100;
        account.coins += reward;
        return interaction.reply(`You earned **${reward} coins**!`);
      }

      case "leaderboard": {
        const sorted = [...levels.entries()]
          .sort((a, b) => b[1].level - a[1].level || b[1].xp - a[1].xp)
          .slice(0, 10);

        const description = sorted.length
          ? sorted.map(([id, data], i) =>
              `**${i + 1}.** <@${id}> — Level ${data.level} (${data.xp} XP)`
            ).join("\n")
          : "No levels yet.";

        return interaction.reply({
          embeds: [new EmbedBuilder().setTitle("XP Leaderboard").setColor(0x5865F2).setDescription(description)]
        });
      }

      case "ban": {
        if (!member.permissions.has(PermissionsBitField.Flags.BanMembers))
          return interaction.reply({ content: "You need Ban Members permission.", ephemeral: true });

        const target = await guild.members.fetch(options.getUser("user").id);
        if (!target.bannable) return interaction.reply({ content: "I cannot ban that member.", ephemeral: true });

        await target.ban({ reason: options.getString("reason") || "No reason provided" });
        return interaction.reply(`Banned ${target.user.tag}.`);
      }

      case "kick": {
        if (!member.permissions.has(PermissionsBitField.Flags.KickMembers))
          return interaction.reply({ content: "You need Kick Members permission.", ephemeral: true });

        const target = await guild.members.fetch(options.getUser("user").id);
        if (!target.kickable) return interaction.reply({ content: "I cannot kick that member.", ephemeral: true });

        await target.kick(options.getString("reason") || "No reason provided");
        return interaction.reply(`Kicked ${target.user.tag}.`);
      }

      case "timeout": {
        if (!member.permissions.has(PermissionsBitField.Flags.ModerateMembers))
          return interaction.reply({ content: "You need Moderate Members permission.", ephemeral: true });

        const target = await guild.members.fetch(options.getUser("user").id);
        const minutes = options.getInteger("minutes");

        if (!target.moderatable)
          return interaction.reply({ content: "I cannot timeout that member.", ephemeral: true });

        await target.timeout(minutes * 60000);
        return interaction.reply(`Timed out ${target.user.tag} for ${minutes} minutes.`);
      }

      case "clear": {
        if (!member.permissions.has(PermissionsBitField.Flags.ManageMessages))
          return interaction.reply({ content: "You need Manage Messages permission.", ephemeral: true });

        const amount = options.getInteger("amount");
        const deleted = await interaction.channel.bulkDelete(amount, true);

        return interaction.reply({ content: `Deleted ${deleted.size} messages.`, ephemeral: true });
      }

      case "announce": {
        if (!isAdmin(member))
          return interaction.reply({ content: "Administrator permission required.", ephemeral: true });

        const text = options.getString("message");

        await interaction.channel.send({
          embeds: [
            new EmbedBuilder()
              .setTitle("Announcement")
              .setDescription(text)
              .setColor(0x5865F2)
              .setTimestamp()
          ]
        });

        return interaction.reply({ content: "Announcement sent.", ephemeral: true });
      }

      case "lock":
      case "unlock": {
        if (!member.permissions.has(PermissionsBitField.Flags.ManageChannels))
          return interaction.reply({ content: "You need Manage Channels permission.", ephemeral: true });

        await interaction.channel.permissionOverwrites.edit(
          guild.roles.everyone,
          { SendMessages: commandName === "lock" ? false : null }
        );

        return interaction.reply(`Channel ${commandName === "lock" ? "locked" : "unlocked"}.`);
      }

      case "ticketpanel": {
        if (!isAdmin(member))
          return interaction.reply({ content: "Administrator permission required.", ephemeral: true });

        const embed = new EmbedBuilder()
          .setTitle("Support Tickets")
          .setDescription("Press below to open a private support ticket.")
          .setColor(0x5865F2);

        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId("open_ticket")
            .setLabel("Create Ticket")
            .setStyle(ButtonStyle.Primary)
        );

        await interaction.channel.send({ embeds: [embed], components: [row] });
        return interaction.reply({ content: "Ticket panel created.", ephemeral: true });
      }
    }
  } catch (error) {
    console.error(error);

    if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: "An error occurred. Check the bot logs.",
        ephemeral: true
      }).catch(() => {});
    }
  }
});

client.login(process.env.DISCORD_TOKEN);
