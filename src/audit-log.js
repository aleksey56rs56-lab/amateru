// src/audit-log.js
// Модуль аудит-лога: пересылает события модерации в отдельный канал.

const { Events, AuditLogEvent, EmbedBuilder } = require("discord.js");
const config = require("./config");
const { botLog } = require("./logger");

const ACTION_LABELS = {
  [AuditLogEvent.MemberKick]: "👢 Кик участника",
  [AuditLogEvent.MemberBanAdd]: "🔨 Бан участника",
  [AuditLogEvent.MemberBanRemove]: "🔓 Разбан участника",
  [AuditLogEvent.MemberRoleUpdate]: "🎭 Изменение ролей",
  [AuditLogEvent.MemberUpdate]: "✏️ Изменение участника",
  [AuditLogEvent.ChannelCreate]: "📁 Создание канала",
  [AuditLogEvent.ChannelDelete]: "🗑 Удаление канала",
  [AuditLogEvent.ChannelUpdate]: "✏️ Изменение канала",
  [AuditLogEvent.MessageDelete]: "🗑 Удаление сообщения",
  [AuditLogEvent.MessageBulkDelete]: "🗑 Массовое удаление сообщений",
  [AuditLogEvent.MessageUpdate]: "✏️ Изменение сообщения",
  [AuditLogEvent.MessagePin]: "📌 Закрепление сообщения",
  [AuditLogEvent.MessageUnpin]: "📌 Открепление сообщения",
  [AuditLogEvent.GuildUpdate]: "⚙️ Изменение сервера",
  [AuditLogEvent.InviteCreate]: "🔗 Создание инвайта",
  [AuditLogEvent.InviteDelete]: "🔗 Удаление инвайта",
  [AuditLogEvent.RoleCreate]: "🎭 Создание роли",
  [AuditLogEvent.RoleDelete]: "🗑 Удаление роли",
  [AuditLogEvent.RoleUpdate]: "✏️ Изменение роли",
  [AuditLogEvent.EmojiCreate]: "😀 Создание эмодзи",
  [AuditLogEvent.EmojiDelete]: "🗑 Удаление эмодзи",
  [AuditLogEvent.EmojiUpdate]: "✏️ Изменение эмодзи",
  [AuditLogEvent.WebhookCreate]: "🪝 Создание вебхука",
  [AuditLogEvent.WebhookDelete]: "🗑 Удаление вебхука",
};

const COLOR_MAP = {
  kick: 0xffa500,
  ban: 0xff0000,
  unban: 0x00ff00,
  delete: 0xff0000,
  create: 0x00ff00,
  update: 0x5865f2,
  default: 0x95a5a6,
};

function pickColor(action) {
  if (action === AuditLogEvent.MemberKick) return COLOR_MAP.kick;
  if (action === AuditLogEvent.MemberBanAdd) return COLOR_MAP.ban;
  if (action === AuditLogEvent.MemberBanRemove) return COLOR_MAP.unban;
  if (action === AuditLogEvent.MessageDelete) return COLOR_MAP.delete;
  if (action === AuditLogEvent.ChannelCreate) return COLOR_MAP.create;
  return COLOR_MAP.default;
}

function isIgnoredChannel(channelId) {
  if (!channelId) return false;
  return channelId === config.auditLogChannelId;
}

async function sendAuditEmbed(entry) {
  const channelId = config.auditLogChannelId;
  if (!channelId) return;

  const executor = entry.executor;
  if (executor?.bot) return;

  if (entry.target?.id && isIgnoredChannel(entry.target.id)) return;

  const guild = entry.guild;
  if (!guild || guild.id !== config.guildId) return;

  const logChannel = await guild.channels.fetch(channelId).catch(() => null);
  if (!logChannel?.isTextBased()) return;

  const label = ACTION_LABELS[entry.action] || `Действие (${entry.action})`;
  const embed = new EmbedBuilder()
    .setColor(pickColor(entry.action))
    .setTitle(label)
    .setTimestamp(entry.createdAt || new Date());

  if (executor) {
    embed.setAuthor({
      name: executor.tag || executor.username || String(executor.id),
      iconURL: executor.displayAvatarURL?.({ extension: "png", size: 64 }),
    });
    embed.addFields({ name: "Кто", value: `${executor}`, inline: true });
  }

  if (entry.target) {
    const targetText = entry.target.tag
      ? `${entry.target} (${entry.target.id})`
      : `${entry.target}`;
    embed.addFields({ name: "Цель", value: targetText, inline: true });
  } else if (entry.targetId) {
    embed.addFields({ name: "Цель (ID)", value: `\`${entry.targetId}\``, inline: true });
  }

  if (entry.reason) {
    embed.addFields({ name: "Причина", value: entry.reason, inline: false });
  }

  const extra = [];
  if (entry.extra?.channel) extra.push(`Канал: ${entry.extra.channel}`);
  if (entry.extra?.role) extra.push(`Роль: ${entry.extra.role}`);
  if (entry.extra?.invite) extra.push(`Инвайт: \`${entry.extra.invite.code || entry.extra.invite}\``);
  if (entry.extra?.count) extra.push(`Удалено сообщений: ${entry.extra.count}`);
  if (extra.length) {
    embed.addFields({ name: "Детали", value: extra.join("\n"), inline: false });
  }

  embed.setFooter({ text: "AMATERU • Аудит лог" });

  await logChannel.send({ embeds: [embed] }).catch((err) => {
    botLog("WARN", `[audit-log] Не удалось отправить лог: ${err.message}`);
  });
}

function initAuditLog(client) {
  if (!config.auditLogChannelId) {
    return;
  }

  client.on(Events.GuildAuditLogEntryCreate, async (entry) => {
    try {
      await sendAuditEmbed(entry);
    } catch (err) {
      botLog("ERROR", `[audit-log] Ошибка обработки: ${err.stack || err.message}`);
    }
  });
}

module.exports = { initAuditLog };