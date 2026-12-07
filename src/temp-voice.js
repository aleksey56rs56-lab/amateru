// src/temp-voice.js
// Модуль временных голосовых каналов.
// Не трогает логику логирования и другие модули бота.

const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  Events,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  TextInputBuilder,
  TextInputStyle,
} = require("discord.js");

const config = require("./config");
const { botLog } = require("./logger");

// channelId -> { ownerId, createdAt }
const tempVoiceOwners = new Map();

// Проверка на ответственного (чтобы админы тоже могли управлять)
function isResponsible(member) {
  if (!member) return false;
  if (member.permissions?.has(PermissionFlagsBits.ManageGuild)) return true;
  if (config.responsibleRoleId && member.roles?.cache?.has(config.responsibleRoleId)) return true;
  return false;
}

function isTempVoice(channelId) {
  return tempVoiceOwners.has(channelId);
}

function buildControlPanel(channelId, ownerId) {
  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`voice_lock:${channelId}`)
      .setLabel("🔒 Закрыть")
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId(`voice_unlock:${channelId}`)
      .setLabel("🔓 Открыть")
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`voice_limit:${channelId}`)
      .setLabel("👥 Лимит")
      .setStyle(ButtonStyle.Primary)
  );

  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`voice_kick:${channelId}`)
      .setLabel("🔪 Кикнуть всех")
      .setStyle(ButtonStyle.Secondary)
  );

  return {
    content: [
      `**Управление комнатой** — <@${ownerId}>`,
      "",
      "🔒 **Закрыть** - никто, кроме тебя, зайти не может",
      "🔓 **Открыть** - войти смогут все",
      "👥 **Лимит** - установить максимум участников (0 = без лимита)",
      "🔪 **Кикнуть всех** - отключить всех, кроме владельца",
    ].join("\n"),
    components: [row1, row2],
  };
}

async function createTempVoice(state) {
  const guild = state.guild;
  const member = state.member;
  const parentId = state.channel?.parentId || null;

  const tempChannel = await guild.channels.create({
    name: `🐱 ${member.displayName}`,
    type: 2, // GuildVoice
    parent: parentId,
    permissionOverwrites: [
      {
        id: member.id,
        allow: [
          PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.MoveMembers,
          PermissionFlagsBits.Connect,
          PermissionFlagsBits.Speak,
        ],
      },
      {
        id: guild.roles.everyone.id,
        allow: [PermissionFlagsBits.Connect],
      },
    ],
  });

  tempVoiceOwners.set(tempChannel.id, {
    ownerId: member.id,
    createdAt: Date.now(),
  });

  // Перемещаем пользователя
  try {
    await member.voice.setChannel(tempChannel);
  } catch (err) {
    botLog("WARN", `Не удалось переместить ${member.user.tag} в ${tempChannel.name}: ${err.message}`);
  }

  // Панель управления (Text in Voice) — если недоступна, просто пропускаем
  try {
    await tempChannel.send(buildControlPanel(tempChannel.id, member.id));
  } catch (err) {
    botLog("INFO", `Панель управления не отправлена в ${tempChannel.name}: ${err.message}`);
  }

  botLog("INFO", `[temp-voice] Создан канал ${tempChannel.name} (${tempChannel.id}) для ${member.user.tag}`);
}

async function deleteIfEmpty(channel) {
  if (!channel) return;
  if (!isTempVoice(channel.id)) return;

  const fresh = await channel.guild.channels.fetch(channel.id).catch(() => null);
  if (!fresh) {
    tempVoiceOwners.delete(channel.id);
    return;
  }

  if (fresh.members.size === 0) {
    try {
      tempVoiceOwners.delete(fresh.id);
      await fresh.delete("Временный канал опустел");
      botLog("INFO", `[temp-voice] Удалён канал ${fresh.name} (${fresh.id})`);
    } catch (err) {
      botLog("WARN", `Не удалось удалить временный канал ${fresh.id}: ${err.message}`);
    }
  }
}

async function onVoiceStateUpdate(oldState, newState) {
  const triggerId = config.createVoiceChannelId;
  if (!triggerId) return;

  if (!newState.guild || newState.guild.id !== config.guildId) return;

  const member = newState.member || oldState.member;
  if (!member || member.user.bot) return;

  const oldChannelId = oldState.channelId;
  const newChannelId = newState.channelId;

  if (oldChannelId === newChannelId) return;

  if (newChannelId === triggerId) {
    try {
      await createTempVoice(newState);
    } catch (err) {
      botLog("ERROR", `[temp-voice] Ошибка создания канала для ${member.user.tag}: ${err.stack || err.message}`);
    }
    return;
  }

  if (oldChannelId && oldChannelId !== triggerId) {
    await deleteIfEmpty(oldState.channel);
  }
}

// Проверка, что пользователь — владелец канала (или ответственный)
function checkOwner(interaction, channelId) {
  const meta = tempVoiceOwners.get(channelId);
  if (!meta) {
    return { ok: false, reason: "Канал больше не является временным (бот перезапускался или канал удалён)." };
  }
  if (interaction.user.id !== meta.ownerId && !isResponsible(interaction.member)) {
    return { ok: false, reason: "Управлять комнатой может только её создатель." };
  }
  return { ok: true, meta };
}

async function handleButton(interaction) {
  const id = interaction.customId;

  // ---------- ЗАКРЫТЬ ----------
  if (id.startsWith("voice_lock:")) {
    const channelId = id.split(":")[1];
    const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
    if (!channel) {
      await interaction.reply({ content: "Канал уже удалён.", flags: MessageFlags.Ephemeral });
      return true;
    }
    const check = checkOwner(interaction, channelId);
    if (!check.ok) {
      await interaction.reply({ content: check.reason, flags: MessageFlags.Ephemeral });
      return true;
    }
    await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, { Connect: false });
    await interaction.reply({ content: "🔒 Комната закрыта.", flags: MessageFlags.Ephemeral });
    return true;
  }

  // ---------- ОТКРЫТЬ ----------
  if (id.startsWith("voice_unlock:")) {
    const channelId = id.split(":")[1];
    const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
    if (!channel) {
      await interaction.reply({ content: "Канал уже удалён.", flags: MessageFlags.Ephemeral });
      return true;
    }
    const check = checkOwner(interaction, channelId);
    if (!check.ok) {
      await interaction.reply({ content: check.reason, flags: MessageFlags.Ephemeral });
      return true;
    }
    await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, { Connect: true });
    await interaction.reply({ content: "🔓 Комната открыта.", flags: MessageFlags.Ephemeral });
    return true;
  }

  // ---------- ЛИМИТ (открывает модалку) ----------
  if (id.startsWith("voice_limit:")) {
    const channelId = id.split(":")[1];
    const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
    if (!channel) {
      await interaction.reply({ content: "Канал уже удалён.", flags: MessageFlags.Ephemeral });
      return true;
    }
    const check = checkOwner(interaction, channelId);
    if (!check.ok) {
      await interaction.reply({ content: check.reason, flags: MessageFlags.Ephemeral });
      return true;
    }

    const modal = new ModalBuilder()
      .setCustomId(`voice_limit_modal:${channelId}`)
      .setTitle("Лимит участников");

    const input = new TextInputBuilder()
      .setCustomId("limit_value")
      .setLabel("Сколько человек максимум? (0 = без лимита)")
      .setStyle(TextInputStyle.Short)
      .setMinLength(1)
      .setMaxLength(2)
      .setRequired(true)
      .setPlaceholder("Например: 5");
    if (typeof channel.userLimit === "number" && channel.userLimit > 0) {
      input.setValue(String(channel.userLimit));
    }

    modal.addComponents(new ActionRowBuilder().addComponents(input));
    await interaction.showModal(modal);
    return true;
  }

  // ---------- КИКНУТЬ ВСЕХ ----------
  if (id.startsWith("voice_kick:")) {
    const channelId = id.split(":")[1];
    const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
    if (!channel) {
      await interaction.reply({ content: "Канал уже удалён.", flags: MessageFlags.Ephemeral });
      return true;
    }
    const check = checkOwner(interaction, channelId);
    if (!check.ok) {
      await interaction.reply({ content: check.reason, flags: MessageFlags.Ephemeral });
      return true;
    }

    const targets = channel.members.filter((m) => m.id !== check.meta.ownerId);
    for (const [, m] of targets) {
      await m.voice.disconnect("Кикнут владельцем комнаты").catch(() => null);
    }

    await interaction.reply({
      content: `🔪  Отключено: **${targets.size}**.`,
      flags: MessageFlags.Ephemeral,
    });
    return true;
  }

  return false;
}

// ---------- ОБРАБОТКА МОДАЛКИ ЛИМИТА ----------
async function handleModal(interaction) {
  const id = interaction.customId;
  if (!id.startsWith("voice_limit_modal:")) return false;

  const channelId = id.split(":")[1];
  const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
  if (!channel) {
    await interaction.reply({ content: "Канал уже удалён.", flags: MessageFlags.Ephemeral });
    return true;
  }

  const check = checkOwner(interaction, channelId);
  if (!check.ok) {
    await interaction.reply({ content: check.reason, flags: MessageFlags.Ephemeral });
    return true;
  }

  const raw = interaction.fields.getTextInputValue("limit_value").trim();
  const value = Number.parseInt(raw, 10);

  if (!Number.isFinite(value) || value < 0 || value > 99) {
    await interaction.reply({
      content: "Не понял число. Введи от `0` до `99` (0 — без лимита).",
      flags: MessageFlags.Ephemeral,
    });
    return true;
  }

  try {
    await channel.setUserLimit(value);
  } catch (err) {
    botLog("WARN", `[temp-voice] Не удалось установить лимит ${value} на ${channel.id}: ${err.message}`);
    await interaction.reply({
      content: "Не удалось установить лимит. Проверь права бота (`Manage Channels`).",
      flags: MessageFlags.Ephemeral,
    });
    return true;
  }

  await interaction.reply({
    content: value === 0
      ? "👥 Лимит снят — теперь комната без ограничений."
      : `👥 Установлен лимит: **${value}** участников.`,
    flags: MessageFlags.Ephemeral,
  });
  return true;
}

// Инициализация: вешает свои собственные листенеры, ничего в index.js не трогает
function initTempVoice(client) {
  if (!config.createVoiceChannelId) {
    botLog("INFO", "[temp-voice] CREATE_VOICE_CHANNEL_ID не задан — модуль выключен.");
    return;
  }

  client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
    try {
      await onVoiceStateUpdate(oldState, newState);
    } catch (err) {
      botLog("ERROR", `[temp-voice] VoiceStateUpdate: ${err.stack || err.message}`);
    }
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      if (interaction.isButton() && interaction.customId.startsWith("voice_")) {
        await handleButton(interaction);
        return;
      }
      if (interaction.isModalSubmit() && interaction.customId.startsWith("voice_limit_modal:")) {
        await handleModal(interaction);
        return;
      }
    } catch (err) {
      botLog("ERROR", `[temp-voice] Interaction: ${err.stack || err.message}`);
      if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: "Ошибка управления комнатой.", flags: MessageFlags.Ephemeral }).catch(() => null);
      }
    }
  });

  botLog("INFO", `[temp-voice] Модуль подключён. Триггер: ${config.createVoiceChannelId}`);
}

module.exports = {
  initTempVoice,
  tempVoiceOwners,
};