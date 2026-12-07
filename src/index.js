 const {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  Client,
  EmbedBuilder,
  Events,
  GatewayIntentBits,
  MessageFlags,
  ModalBuilder,
  Partials,
  PermissionFlagsBits,
  ActivityType,
  StringSelectMenuBuilder,
  UserSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle
} = require("discord.js");
const http = require("node:http");
const { attachConsoleLogger, botLog, readLog } = require("./logger");
const { generateBirthdayImage } = require("./birthday-image");
const {
  generateBirthdaysListImage,
  generateAnnouncementImage,
  generateContractImage,
  generateEventImage,
  generateEventResultImage,
  generateFamilyMembersImage,
  generateFamilyTopImage,
  generateGiveawayImage,
  generateGiveawayResultImage
} = require("./event-image");
const config = require("./config");
const { initTempVoice } = require("./temp-voice");
const { initAuditLog } = require("./audit-log");
const {
  addCleanupMessage,
  addBirthdayMessage,
  addEventParticipant,
  addFamilyMemberMessage,
  addGiveawayParticipant,
  addPollVote,
  addReportSubmission,
  clearPendingGiveawayProof,
  clearContractCooldown,
  clearPendingReport,
  createApplication,
  createContract,
  createEvent,
  createGiveaway,
  createPoll,
  createReport,
  createScheduledAnnouncement,
  findActiveApplicationByUser,
  findActiveContractByType,
  getApplication,
  getBirthdaySettings,
  getContract,
  getContractCooldown,
  getContractCooldownRecord,
  getContractTemplate,
  getFamilyMemberDisplayNames,
  getFamilyMemberStaticIds,
  getFamilyProfile,
  getFamilyWelcomeSettings,
  getEvent,
  getGiveaway,
  getGiveawayStats,
  getPoll,
  getAdminRecord,
  createReactionRolePanel,
  getReactionRolePanelByMessage,
  getMissingReportParticipants,
  getParticipantStats,
  getPendingReport,
  getPendingGiveawayProof,
  getReadyReportParticipantCount,
  getRequiredReportParticipants,
  getReport,
  getSystemDashboard,
  joinContract,
  leaveContract,
  listAcceptedReports,
  listAdminRecords,
  listActiveContractsByType,
  listActiveEvents,
  listBirthdayMessages,
  listBirthdays,
  listActiveGiveaways,
  listActivePolls,
  listContractCooldowns,
  listContractTemplates,
  listDueBirthdays,
  listContractsReadyForReport,
  listFamilyMemberMessages,
  listScheduledAnnouncements,
  listStartedContracts,
  markBirthdayCongratulated,
  ensureBirthdayMember,
  removeBirthday,
  removeBirthdayMessage,
  removeEventParticipant,
  removeFamilyMemberMeta,
  removeFamilyMemberMessage,
  syncBirthdayMembers,
  setBirthday,
  setFamilyMemberMeta,
  setPendingReport,
  setPendingGiveawayProof,
  setGiveawayProofSubmission,
  setContractCooldown,
  updateApplication,
  updateContract,
  updateContractCooldown,
  updateEvent,
  updateGiveaway,
  updatePoll,
  updateScheduledAnnouncement,
  updateReport,
  updateSystemDashboard,
  normalizeBirthdayDate,
  deleteAdminRecord
} = require("./storage");

attachConsoleLogger();
botLog("INFO", "Bot process starting.");

const contracts = {
  metallurgy: "Металлургия",
  ship_goods: "Товары с корабля"
};

function enabledContractTemplates() {
  const templates = listContractTemplates().filter((template) => template.enabled);
  return templates.length
    ? templates
    : Object.entries(contracts).map(([key, name]) => ({
      key,
      name,
      participantLimit: 5,
      requiredScreenshots: 5,
      description: "",
      mentionRoleId: "",
      imageTone: key === "metallurgy" ? "gold" : "cyan",
      imageSubtitle: ""
    }));
}

const statPeriods = {
  week: "за неделю",
  month: "за месяц",
  all: "за все время"
};

const gameReactionRoles = [
  { key: "gta", name: "GTA", roleId: "1371465865337376779", emojiName: "grand_theft_auto_v_logo_gta_5___" },
  { key: "cs", name: "CS", roleId: "1368603386668384256", emojiName: "game_csgo" },
  { key: "phasmophobia", name: "Phasmophobia", roleId: "1366778928508829886", emojiName: "Phasmophobia_Logo" },
  { key: "repo", name: "R.E.P.O", roleId: "1366785017098797176", emojiName: "cryinglaughing" }
];

const ids = {
  startPrefix: "contract_start:",
  joinPrefix: "contract_join:",
  leavePrefix: "contract_leave:",
  reportForPrefix: "contract_report_for:",
  reportAcceptPrefix: "contract_report_accept:",
  reportRejectPrefix: "contract_report_reject:",
  reportResendPrefix: "contract_report_resend:",
  reportOpen: "contract_report_open",
  reportSelect: "contract_report_select",
  announcementSubmitPrefix: "bot_announcement_submit:",
  announcementSendPrefix: "bot_announcement_send:",
  announcementEditPrefix: "bot_announcement_edit:",
  announcementCancelPrefix: "bot_announcement_cancel:",
  changelogSubmit: "bot_changelog_submit",
  pollVotePrefix: "poll_vote:",
  profilePrefix: "family_profile:",
  applicationOpen: "family_application_open",
  applicationSubmit: "family_application_submit",
  applicationTakePrefix: "family_application_take:",
  applicationAcceptPrefix: "family_application_accept:",
  applicationRejectPrefix: "family_application_reject:",
  applicationClosePrefix: "family_application_close:",
  familyMembersPrevPrefix: "family_members_prev:",
  familyMembersNextPrefix: "family_members_next:",
  birthdaysPrevPrefix: "birthdays_prev:",
  birthdaysNextPrefix: "birthdays_next:",
  giveawayJoinPrefix: "giveaway_join:",
  giveawayParticipantsPrefix: "giveaway_participants:",
  giveawayProofAcceptPrefix: "giveaway_proof_accept:",
  giveawayProofRejectPrefix: "giveaway_proof_reject:",
  eventJoinPrefix: "event_join:",
  eventLeavePrefix: "event_leave:",
  eventClosePrefix: "event_close:",
  eventParticipantsPrefix: "event_participants:",
  adminOverview: "admin:overview",
  adminDashboard: "admin:dashboard",
  adminRefreshLists: "admin:refresh_lists",
  adminContractsPanel: "admin:contracts_panel",
  adminApplicationsPanel: "admin:applications_panel",
  adminStats: "admin:stats",
  adminSchedule: "admin:schedule",
  adminBirthdays: "admin:birthdays",
  adminFamilyData: "admin:family_data",
  adminFamilyPagePrefix: "admin:family_data:",
  adminFamilyProfileModalOpen: "admin:family_profile_open",
  adminFamilyEditPrefix: "admin:family_edit:",
  adminFamilyUserSelect: "admin_family_user_select",
  adminFamilyProfileSubmit: "admin:family_profile_submit",
  adminFamilyProfileSubmitPrefix: "admin:family_profile_submit:",
  adminBirthdaysList: "admin:birthdays_list",
  adminAnnouncement: "admin:announcement",
  adminChangelog: "admin:changelog",
  adminDatabase: "admin:database",
  adminDbTypeSelect: "admin_db_type",
  adminDbItemSelectPrefix: "admin_db_item:",
  adminDbDeletePrefix: "admin_db_delete:",
  adminDbConfirmDeletePrefix: "admin_db_confirm_delete:",
  adminDbBack: "admin:db_back"
};

const announcementDrafts = new Map();

const adminDbTypes = {
  contracts: "Контракты",
  reports: "Отчеты",
  applications: "Заявки",
  contractCooldowns: "Таймеры контрактов",
  giveaways: "Розыгрыши",
  events: "Ивенты",
  scheduledAnnouncements: "Отложенные объявления",
  polls: "Голосования",
  reactionRolePanels: "Панели ролей",
  birthdays: "Дни рождения",
  pendingReports: "Ожидающие скрины",
  pendingGiveawayProofs: "Скрины розыгрышей"
};

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.GuildVoiceStates,
    ...(config.messageContentIntent ? [GatewayIntentBits.MessageContent] : [])
  ],
  partials: [Partials.Channel, Partials.Message, Partials.Reaction, Partials.User]
});

const recentDiscordProblemLogs = new Map();

function truncateLogText(value, max = 900) {
  const text = String(value ?? "");
  return text.length > max ? `${text.slice(0, max - 3)}...` : text;
}

async function sendSystemLog(level, title, description, fields = []) {
  const channelId = config.getBotSystemChannelId?.() || config.botSystemChannelId;
  if (!channelId || !client.isReady()) {
    return;
  }

  try {
    const guild = await client.guilds.fetch(config.guildId).catch(() => null);
    const channel = (guild ? await guild.channels.fetch(channelId).catch(() => null) : null)
      || await client.channels.fetch(channelId).catch(() => null);
    if (!channel?.isTextBased()) {
      return;
    }

    const colors = {
      success: 0x2ecc71,
      info: 0x5865f2,
      warn: 0xf1c40f,
      error: 0xe74c3c
    };

    const embed = new EmbedBuilder()
      .setColor(colors[level] || colors.info)
      .setTitle(truncateLogText(title, 250))
      .setDescription(truncateLogText(description || "Без описания.", 3500))
      .setTimestamp();

    const safeFields = fields
      .filter((field) => field?.name && field?.value !== undefined && field?.value !== null)
      .slice(0, 10)
      .map((field) => ({
        name: truncateLogText(field.name, 250),
        value: truncateLogText(field.value, 1000),
        inline: Boolean(field.inline)
      }));

    if (safeFields.length) {
      embed.addFields(safeFields);
    }

    const mentionUserId = ["error", "warn"].includes(level)
      ? (config.getBotErrorMentionUserId?.() || config.botErrorMentionUserId)
      : null;

    await channel.send({
      content: mentionUserId ? `<@${mentionUserId}>` : "",
      embeds: [embed],
      allowedMentions: mentionUserId ? { users: [mentionUserId], parse: [] } : { parse: [] }
    });
  } catch (error) {
    console.warn("Failed to send Discord system log:", error.message);
  }
}

function formatVoiceLogDate(date = new Date()) {
  try {
    return new Intl.DateTimeFormat("ru-RU", {
      timeZone: config.birthdayTimezone || "Europe/Moscow",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).format(date).replace(",", "");
  } catch {
    return date.toLocaleString("ru-RU", { hour12: false });
  }
}

function getVoiceLogChannelId() {
  return config.voiceLogChannelId || config.logChannelId || null;
}

async function sendVoiceStateLog(action, member, fromChannel = null, toChannel = null) {
  const channelId = getVoiceLogChannelId();
  if (!channelId || !client.isReady()) {
    return;
  }

  try {
    const logChannel = await client.channels.fetch(channelId).catch(() => null);
    if (!logChannel?.isTextBased()) {
      return;
    }

    const user = member?.user;
    const mention = member?.id ? `<@${member.id}>` : "Неизвестный пользователь";
    const displayName = member?.displayName || user?.username || member?.id || "Неизвестный пользователь";
    const avatar = user?.displayAvatarURL({ extension: "png", size: 64 });

    const colors = {
      join: 0x2ecc71,
      leave: 0xe74c3c,
      move: 0xf1c40f
    };
    const titles = {
      join: "🟢 Вход в голосовой канал",
      leave: "🔴 Выход из голосового канала",
      move: "🟡 Перемещение между каналами"
    };

    let description;
    const fields = [];

    if (action === "join") {
      description = `${mention} **зашёл в голосовой канал**.`;
      fields.push({ name: "Канал", value: `${toChannel || "Неизвестно"}`, inline: true });
    } else if (action === "leave") {
      description = `${mention} **вышел из голосового канала**.`;
      fields.push({ name: "Канал", value: `${fromChannel || "Неизвестно"}`, inline: true });
    } else {
      description = `${mention} **перешёл в другой голосовой канал**.`;
      fields.push(
        { name: "Откуда", value: `${fromChannel || "Неизвестно"}`, inline: true },
        { name: "Куда", value: `${toChannel || "Неизвестно"}`, inline: true }
      );
    }

    const embed = new EmbedBuilder()
      .setColor(colors[action] || colors.move)
      .setAuthor({ name: displayName, iconURL: avatar })
      .setTitle(titles[action] || "🎙️ Изменение голосового канала")
      .setDescription(description)
      .addFields(fields)
      .setFooter({ text: `A M A T E R U • ${formatVoiceLogDate()}` })
      .setTimestamp();

    await logChannel.send({
      embeds: [embed],
      allowedMentions: { parse: [] }
    });
  } catch (error) {
    reportBotError("Ошибка отправки лога голосового канала", error, [
      { name: "Пользователь", value: `${member?.user?.tag || member?.id || "Неизвестно"}`, inline: false },
      { name: "Действие", value: action, inline: true }
    ]);
  }
}

async function handleVoiceStateUpdate(oldState, newState) {
  if (!newState.guild || newState.guild.id !== config.guildId) {
    return;
  }

  const oldChannelId = oldState.channelId;
  const newChannelId = newState.channelId;

  // voiceStateUpdate также приходит при mute/deaf/streaming и других изменениях.
  // Для логов нам нужны только фактические входы, выходы и переходы между каналами.
  if (oldChannelId === newChannelId) {
    return;
  }

  const member = newState.member || oldState.member;
  if (!member) {
    return;
  }

  const oldChannel = oldState.channel;
  const newChannel = newState.channel;

  if (!oldChannelId && newChannelId) {
    await sendVoiceStateLog("join", member, null, newChannel?.name || `<#${newChannelId}>`);
    return;
  }

  if (oldChannelId && !newChannelId) {
    await sendVoiceStateLog("leave", member, oldChannel?.name || `<#${oldChannelId}>`, null);
    return;
  }

  await sendVoiceStateLog(
    "move",
    member,
    oldChannel?.name || `<#${oldChannelId}>`,
    newChannel?.name || `<#${newChannelId}>`
  );
}

function errorDescription(error) {
  return error?.stack || error?.message || String(error || "Неизвестная ошибка");
}

function isDiscordNetworkTimeout(errorOrText) {
  const text = String(errorOrText?.stack || errorOrText?.message || errorOrText || "");
  return /Connect Timeout Error|Opening handshake has timed out|ETIMEDOUT|ECONNRESET|EAI_AGAIN|ENOTFOUND/i.test(text);
}

function normalizeProblemKey(level, title, description) {
  const text = String(description || "");
  if (isDiscordNetworkTimeout(text)) {
    return `${level}:${title}:discord-network-timeout`;
  }

  return `${level}:${title}:${text.slice(0, 250)}`;
}

function logInteractionAction(interaction) {
  const user = interaction.user ? `${interaction.user.tag} (${interaction.user.id})` : "unknown";
  const guild = interaction.guildId || "dm";
  const channel = interaction.channelId || "unknown";
  const type = interaction.commandName || interaction.customId || interaction.type || "unknown";
  botLog("ACTION", `${user} used ${type} in guild=${guild} channel=${channel}`);
}

function reportBotProblem(level, title, description, fields = []) {
  const logLevel = level === "error" ? "ERROR" : level === "warn" ? "WARN" : "INFO";
  botLog(logLevel, title, description, fields);

  if (level === "warn" && isDiscordNetworkTimeout(description)) {
    return;
  }

  const key = normalizeProblemKey(level, title, description);
  const now = Date.now();
  const lastSentAt = recentDiscordProblemLogs.get(key) || 0;
  const cooldownMs = isDiscordNetworkTimeout(description) ? 60 * 60 * 1000 : 10 * 60 * 1000;
  if (now - lastSentAt < cooldownMs) {
    return;
  }

  recentDiscordProblemLogs.set(key, now);
  void sendSystemLog(level, title, description, fields);
}

function reportBotError(title, error, fields = []) {
  reportBotProblem("error", title, errorDescription(error), fields);
}

function formatUptime(seconds) {
  const total = Math.max(0, Number(seconds) || 0);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (days) {
    return `${days} д. ${hours} ч.`;
  }
  if (hours) {
    return `${hours} ч. ${minutes} мин.`;
  }
  return `${minutes} мин.`;
}

function dashboardEmbed(status = "online", note = "") {
  const activeContracts = enabledContractTemplates()
    .flatMap((template) => listActiveContractsByType(template.name));
  const readyReports = listContractsReadyForReport();
  const cooldowns = listContractCooldowns().filter((cooldown) => new Date(cooldown.endsAt).getTime() > Date.now());
  const scheduledAnnouncements = listScheduledAnnouncements().filter((item) => item.status === "scheduled");
  const activePolls = listActivePolls();
  const activeEvents = listActiveEvents();
  const activeGiveaways = listActiveGiveaways();

  const statusMap = {
    online: { title: "Бот работает", color: 0x22c55e },
    stopping: { title: "Бот останавливается", color: 0xf59e0b },
    restarting: { title: "Бот перезапускается", color: 0xf59e0b },
    warning: { title: "Бот требует внимания", color: 0xf59e0b }
  };
  const current = statusMap[status] || statusMap.online;

  return new EmbedBuilder()
    .setColor(current.color)
    .setTitle("Панель состояния бота")
    .setDescription(`${current.title}${note ? `\n${note}` : ""}`)
    .addFields(
      { name: "Связь", value: `Discord: **онлайн**\nАптайм: **${formatUptime(process.uptime())}**`, inline: true },
      { name: "Контракты", value: `Активные: **${activeContracts.length}**\nГотовы к проверке: **${readyReports.length}**\nТаймеры: **${cooldowns.length}**`, inline: true },
      { name: "Активности", value: `Ивенты: **${activeEvents.length}**\nРозыгрыши: **${activeGiveaways.length}**\nГолосования: **${activePolls.length}**`, inline: true },
      { name: "Планировщик", value: `Объявления: **${scheduledAnnouncements.length}**`, inline: true }
    )
    .setFooter({ text: "Обновляется автоматически. Если время старое, бот не обновляет dashboard." })
    .setTimestamp();
}

async function updateDiscordDashboard(status = "online", note = "") {
  const saved = getSystemDashboard();
  const channelId = saved.channelId || config.getBotSystemChannelId?.() || config.botSystemChannelId;
  if (!channelId || !client.isReady()) {
    return false;
  }

  try {
    const guild = await client.guilds.fetch(config.guildId).catch(() => null);
    const channel = guild ? await guild.channels.fetch(channelId).catch(() => null) : null;
    if (!channel?.isTextBased()) {
      return false;
    }

    const payload = {
      embeds: [dashboardEmbed(status, note)],
      allowedMentions: { parse: [] }
    };
    let message = null;

    if (saved.messageId && saved.channelId === channelId) {
      message = await channel.messages.fetch(saved.messageId).catch(() => null);
    }

    if (message) {
      await message.edit(payload);
    } else {
      message = await channel.send(payload);
    }

    updateSystemDashboard({
      channelId,
      messageId: message.id,
      status
    });
    return true;
  } catch (error) {
    console.warn("Failed to update Discord dashboard:", error.message);
    return false;
  }
}

function scheduleDiscordDashboard() {
  const initial = getSystemDashboard();
  if (initial.messageId && initial.channelId) {
    updateDiscordDashboard("online").catch((error) => console.warn("Dashboard update failed:", error.message));
  }

  setInterval(() => {
    const saved = getSystemDashboard();
    if (!saved.messageId || !saved.channelId) {
      return;
    }
    updateDiscordDashboard("online").catch((error) => console.warn("Dashboard update failed:", error.message));
  }, 60 * 1000);
}

async function sendBotDashboardCommand(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эту команду может использовать только состав семьи.", flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  await publishDashboardInChannel(interaction.channel, interaction.channelId, interaction.user);
  await interaction.editReply("Dashboard бота запущен в этом канале и будет обновляться автоматически.");
}

async function publishDashboardInChannel(channel, channelId, user) {
  if (!channel?.isTextBased()) {
    throw new Error("Канал для dashboard не найден.");
  }

  const payload = {
    embeds: [dashboardEmbed("online", `Dashboard запустил ${user}.`)],
    allowedMentions: { parse: [] }
  };

  const saved = getSystemDashboard();
  let message = null;

  if (saved.messageId && saved.channelId === channelId) {
    message = await channel.messages.fetch(saved.messageId).catch(() => null);
  }

  if (message) {
    await message.edit(payload);
  } else {
    message = await channel.send(payload);
  }

  updateSystemDashboard({
    channelId,
    messageId: message.id,
    status: "online"
  });

  return message;
}

function discordAdminEmbed() {
  const activeContracts = enabledContractTemplates()
    .flatMap((template) => listActiveContractsByType(template.name));
  const readyReports = listContractsReadyForReport();
  const cooldowns = listContractCooldowns().filter((cooldown) => new Date(cooldown.endsAt).getTime() > Date.now());
  const scheduledAnnouncements = listScheduledAnnouncements().filter((item) => item.status === "scheduled");
  const activeEvents = listActiveEvents();
  const activeGiveaways = listActiveGiveaways();
  const activePolls = listActivePolls();
  const savedDashboard = getSystemDashboard();

  return new EmbedBuilder()
    .setColor(0x8b5cf6)
    .setTitle("Discord-админка бота")
    .setDescription("Быстрый пульт для ответственных. Все действия доступны только участникам с нужной ролью.")
    .addFields(
      { name: "Бот", value: `Статус: **онлайн**\nАптайм: **${formatUptime(process.uptime())}**`, inline: true },
      { name: "Контракты", value: `Активные: **${activeContracts.length}**\nГотовы к проверке: **${readyReports.length}**\nТаймеры: **${cooldowns.length}**`, inline: true },
      { name: "Активности", value: `Ивенты: **${activeEvents.length}**\nРозыгрыши: **${activeGiveaways.length}**\nГолосования: **${activePolls.length}**`, inline: true },
      { name: "Планировщик", value: `Отложенные объявления: **${scheduledAnnouncements.length}**`, inline: true },
      { name: "Dashboard", value: savedDashboard.messageId ? `Запущен в <#${savedDashboard.channelId}>` : "Еще не запущен", inline: true }
    )
    .setFooter({ text: "Кнопка Обзор обновляет данные в этом меню." })
    .setTimestamp();
}

function discordAdminComponents() {
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(ids.adminOverview).setLabel("Обзор").setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId(ids.adminDashboard).setLabel("Dashboard").setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId(ids.adminRefreshLists).setLabel("Синхронизировать").setStyle(ButtonStyle.Secondary)
    ),
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(ids.adminContractsPanel).setLabel("Панель контрактов").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId(ids.adminApplicationsPanel).setLabel("Панель заявок").setStyle(ButtonStyle.Secondary)
    ),
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(ids.adminStats).setLabel("Статистика").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId(ids.adminSchedule).setLabel("Расписание").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId(ids.adminFamilyData).setLabel("Семья / ДР").setStyle(ButtonStyle.Secondary)
    ),
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(ids.adminAnnouncement).setLabel("Объявление").setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId(ids.adminChangelog).setLabel("Чейнджлог").setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId(ids.adminDatabase).setLabel("База").setStyle(ButtonStyle.Danger)
    )
  ];
}

async function adminFamilyRecords(guild) {
  const birthdays = listBirthdays();
  const staticIds = getFamilyMemberStaticIds();
  const displayNames = getFamilyMemberDisplayNames();
  const familyData = guild ? await getFamilyMembersData(guild).catch(() => null) : null;
  const birthdayByUserId = new Map(birthdays.map((birthday) => [birthday.userId, birthday]));
  const memberById = new Map();

  for (const member of familyData?.members || []) {
    memberById.set(member.id, {
      id: member.id,
      displayName: member.displayName,
      inTeru: true
    });
  }

  for (const userId of new Set([
    ...birthdays.map((birthday) => birthday.userId),
    ...Object.keys(staticIds),
    ...Object.keys(displayNames)
  ])) {
    if (!userId) {
      continue;
    }

    const existing = memberById.get(userId) || { id: userId, inTeru: false };
    const birthday = birthdayByUserId.get(userId);
    memberById.set(userId, {
      ...existing,
      displayName: displayNames[userId] || birthday?.displayName || existing.displayName || userId
    });
  }

  const records = [...memberById.values()];

  for (const record of records) {
    const member = guild ? await guild.members.fetch(record.id).catch(() => null) : null;
    const user = member?.user || (guild?.client ? await guild.client.users.fetch(record.id).catch(() => null) : null);
    const savedDisplayName = displayNames[record.id] || "";
    const birthdayDisplayName = birthdayByUserId.get(record.id)?.displayName || "";

    record.serverName = member?.displayName || "";
    record.userTag = user?.tag || user?.username || "";
    record.displayName = savedDisplayName || birthdayDisplayName || member?.displayName || user?.tag || record.id;
  }

  return records
    .map((member) => ({
      ...member,
      hasBirthday: Boolean(birthdayByUserId.get(member.id)?.date),
      hasStaticId: Boolean(staticIds[member.id]),
      hasManualName: Boolean(displayNames[member.id]),
      staticId: staticIds[member.id] || "",
      birthdayName: birthdayByUserId.get(member.id)?.displayName || ""
    }))
    .sort((left, right) => {
      return Number(left.hasBirthday) - Number(right.hasBirthday)
        || Number(right.inTeru) - Number(left.inTeru)
        || left.displayName.localeCompare(right.displayName, "ru");
    });
}

async function adminFamilyDataPayload(guild, page = 0) {
  const birthdays = listBirthdays();
  const staticIds = Object.keys(getFamilyMemberStaticIds()).length;
  const displayNames = Object.keys(getFamilyMemberDisplayNames()).length;
  const members = await adminFamilyRecords(guild);
  const birthdayByUserId = new Map(birthdays.map((birthday) => [birthday.userId, birthday]));
  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(members.length / pageSize));
  const currentPage = Math.min(Math.max(Number(page) || 0, 0), totalPages - 1);
  const missingBirthdays = members.filter((member) => !member.hasBirthday).length;
  const pageMembers = members.slice(currentPage * pageSize, currentPage * pageSize + pageSize);
  const components = [
    new ActionRowBuilder().addComponents(
      new UserSelectMenuBuilder()
        .setCustomId(ids.adminFamilyUserSelect)
        .setPlaceholder("Выбери участника Discord")
        .setMinValues(1)
        .setMaxValues(1)
    )
  ];
  const statusNames = new Set(["не в семье", "неактив", "не актив", "inactive"]);
  const memberOptionLabel = (member) => {
    const displayName = String(member.displayName || "").trim();
    const rawServerName = String(member.serverName || "").trim();
    const userTag = String(member.userTag || "").trim();
    const statusLikeName = statusNames.has(displayName.toLowerCase());
    const realName = rawServerName || userTag || `ID ${member.id}`;
    const primaryName = realName;
    const prefix = member.inTeru ? "TERU" : "База";
    const suffix = displayName && displayName !== realName && !statusLikeName ? ` / ${displayName}` : statusLikeName ? ` (${displayName})` : "";

    return `${prefix}: ${primaryName}${suffix}`.slice(0, 100);
  };
  const memberRows = pageMembers.map((member, index) => {
    const number = currentPage * pageSize + index + 1;
    const cleanName = memberOptionLabel(member).replace(/^TERU:\s*/, "").replace(/^База:\s*/, "");
    const staticText = member.staticId ? `ID: **${member.staticId}**` : "ID: -";
    const birthdayDate = birthdayByUserId.get(member.id)?.date || "";
    const birthdayText = birthdayDate ? `ДР: **${birthdayDateText(birthdayDate)}**` : "ДР: -";
    return `**${number}.** <@${member.id}> — ${cleanName} — ${staticText} • ${birthdayText}`;
  });

  if (totalPages > 1) {
    components.push(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`${ids.adminFamilyPagePrefix}${Math.max(0, currentPage - 1)}`)
          .setLabel("Назад")
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(currentPage <= 0),
        new ButtonBuilder()
          .setCustomId(`${ids.adminFamilyPagePrefix}${Math.min(totalPages - 1, currentPage + 1)}`)
          .setLabel("Дальше")
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(currentPage >= totalPages - 1)
      )
    );
  }

  components.push(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(ids.adminFamilyProfileModalOpen)
        .setLabel("Заполнить вручную")
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId(ids.adminOverview)
        .setLabel("В админку")
        .setStyle(ButtonStyle.Secondary)
    )
  );

  const listText = memberRows.length
    ? memberRows.join("\n\n")
    : "На этой странице никого нет.";
  const description = [
    listText
  ].join("\n").slice(0, 4090);

  return {
    embeds: [
      new EmbedBuilder()
        .setColor(0x8b5cf6)
        .setTitle("Семья и дни рождения")
        .setDescription(description)
        .setFooter({ text: `Участников: ${members.length} • ДР пусто: ${missingBirthdays} • Страница ${currentPage + 1}/${totalPages}` })
        .setTimestamp()
    ],
    components
  };
}

function familyProfileModal(userIdValue = "") {
  const cleanUserId = String(userIdValue || "").trim();
  const currentStaticIds = getFamilyMemberStaticIds();
  const currentDisplayNames = getFamilyMemberDisplayNames();
  const currentBirthday = cleanUserId
    ? listBirthdays().find((birthday) => birthday.userId === cleanUserId) || null
    : null;
  const modal = new ModalBuilder()
    .setCustomId(cleanUserId ? `${ids.adminFamilyProfileSubmitPrefix}${cleanUserId}` : ids.adminFamilyProfileSubmit)
    .setTitle(cleanUserId ? `Профиль ID ${cleanUserId.slice(-6)}` : "Профиль участника семьи");

  const userId = new TextInputBuilder()
    .setCustomId("userId")
    .setLabel(cleanUserId ? "Discord ID выбранного участника" : "Discord ID или упоминание")
    .setStyle(TextInputStyle.Short)
    .setMinLength(5)
    .setMaxLength(80)
    .setRequired(true);
  if (cleanUserId) {
    userId.setValue(cleanUserId);
  }

  const displayName = new TextInputBuilder()
    .setCustomId("displayName")
    .setLabel("Ник для таблицы")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(80)
    .setRequired(false);
  if (cleanUserId && currentDisplayNames[cleanUserId]) {
    displayName.setValue(String(currentDisplayNames[cleanUserId]).slice(0, 80));
  }

  const staticId = new TextInputBuilder()
    .setCustomId("staticId")
    .setLabel("Статический ID из игры")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(30)
    .setRequired(false);
  if (cleanUserId && currentStaticIds[cleanUserId]) {
    staticId.setValue(String(currentStaticIds[cleanUserId]).slice(0, 30));
  }

  const birthdayName = new TextInputBuilder()
    .setCustomId("birthdayName")
    .setLabel("Имя для поздравления")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(80)
    .setRequired(false);
  if (currentBirthday?.displayName) {
    birthdayName.setValue(String(currentBirthday.displayName).slice(0, 80));
  }

  const birthdayDate = new TextInputBuilder()
    .setCustomId("birthdayDate")
    .setLabel("Дата ДР, например 25.09")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(10)
    .setRequired(false);
  if (currentBirthday?.date) {
    birthdayDate.setValue(birthdayDateText(currentBirthday.date));
  }

  return modal.addComponents(
    new ActionRowBuilder().addComponents(userId),
    new ActionRowBuilder().addComponents(displayName),
    new ActionRowBuilder().addComponents(staticId),
    new ActionRowBuilder().addComponents(birthdayName),
    new ActionRowBuilder().addComponents(birthdayDate)
  );
}

function adminDatabaseTypePayload() {
  return {
    embeds: [
      new EmbedBuilder()
        .setColor(0xef4444)
        .setTitle("База данных")
        .setDescription("Выбери раздел базы. Удаление доступно только после отдельного подтверждения.")
        .setTimestamp()
    ],
    components: [
      new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(ids.adminDbTypeSelect)
          .setPlaceholder("Выбери раздел базы")
          .addOptions(Object.entries(adminDbTypes).map(([value, label]) => ({
            label,
            value,
            description: `Открыть записи: ${label}`.slice(0, 100)
          })))
      ),
      new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(ids.adminOverview).setLabel("Назад").setStyle(ButtonStyle.Secondary)
      )
    ]
  };
}

function adminDatabaseRecordsPayload(type) {
  const records = listAdminRecords(type, 25);
  const label = adminDbTypes[type] || type;

  const components = [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(ids.adminDbBack).setLabel("К разделам").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId(ids.adminOverview).setLabel("В админку").setStyle(ButtonStyle.Secondary)
    )
  ];

  if (records.length) {
    components.unshift(
      new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`${ids.adminDbItemSelectPrefix}${type}`)
          .setPlaceholder("Выбери запись")
          .addOptions(records.map((record) => ({
            label: record.label || record.id,
            value: record.id,
            description: record.description || "без даты"
          })))
      )
    );
  }

  return {
    embeds: [
      new EmbedBuilder()
        .setColor(0xef4444)
        .setTitle(`База: ${label}`)
        .setDescription(records.length
          ? `Показаны последние ${records.length} записей. Выбери запись, чтобы открыть удаление.`
          : "В этом разделе записей нет.")
        .setTimestamp()
    ],
    components
  };
}

function adminDatabaseRecordPayload(type, id, confirm = false) {
  const record = getAdminRecord(type, id);
  const label = adminDbTypes[type] || type;

  if (!record) {
    return {
      embeds: [
        new EmbedBuilder()
          .setColor(0xf59e0b)
          .setTitle("Запись не найдена")
          .setDescription(`Раздел: **${label}**\nID: \`${id}\``)
      ],
      components: [
        new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(ids.adminDbBack).setLabel("К разделам").setStyle(ButtonStyle.Secondary)
        )
      ]
    };
  }

  const json = JSON.stringify(record.item, null, 2);
  const shortJson = json.length > 900 ? `${json.slice(0, 897)}...` : json;
  const deleteId = confirm
    ? `${ids.adminDbConfirmDeletePrefix}${type}:${id}`
    : `${ids.adminDbDeletePrefix}${type}:${id}`;

  return {
    embeds: [
      new EmbedBuilder()
        .setColor(confirm ? 0xef4444 : 0x8b5cf6)
        .setTitle(confirm ? "Подтверди удаление" : `Запись: ${record.label}`)
        .setDescription(`Раздел: **${label}**\nID: \`${id}\`\n\n\`\`\`json\n${shortJson}\n\`\`\``)
        .setTimestamp()
    ],
    components: [
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(deleteId)
          .setLabel(confirm ? "Да, удалить" : "Удалить")
          .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
          .setCustomId(ids.adminDbBack)
          .setLabel("Отмена")
          .setStyle(ButtonStyle.Secondary)
      )
    ]
  };
}

async function openDiscordAdmin(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эту команду может использовать только состав семьи.", flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.reply({
    embeds: [discordAdminEmbed()],
    components: discordAdminComponents(),
    flags: MessageFlags.Ephemeral
  });
}

async function handleDiscordAdminButton(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эта панель доступна только ответственным.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (interaction.customId === ids.adminOverview) {
    await interaction.update({
      embeds: [discordAdminEmbed()],
      components: discordAdminComponents()
    });
    return;
  }

  if (interaction.customId === ids.adminDashboard) {
    await publishDashboardInChannel(interaction.channel, interaction.channelId, interaction.user);
    await updateDiscordDashboard("online", `Dashboard обновил ${interaction.user}.`);
    await interaction.reply({ content: "Dashboard запущен или обновлен в этом канале.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (interaction.customId === ids.adminRefreshLists) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    await syncBirthdayMembersFromGuild(interaction.guild);
    await refreshFamilyMemberMessages(interaction.guild);
    await refreshBirthdayMessages(interaction.guild);
    await updateDiscordDashboard("online").catch(() => null);
    await interaction.editReply("Списки семьи и дней рождения синхронизированы.");
    return;
  }

  if (interaction.customId === ids.adminContractsPanel) {
    await interaction.channel.send({
      embeds: [panelEmbed()],
      components: panelButtons()
    });
    await interaction.reply({ content: "Панель контрактов отправлена в этот канал.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (interaction.customId === ids.adminApplicationsPanel) {
    await interaction.channel.send({
      embeds: [applicationPanelEmbed()],
      components: applicationPanelButtons()
    });
    await interaction.reply({ content: "Панель заявок отправлена в этот канал.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (interaction.customId === ids.adminStats) {
    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle("Быстрая статистика контрактов")
      .addFields(
        ...["week", "month", "all"].map((period) => {
          const stats = getParticipantStats(period).slice(0, 5);
          return {
            name: statPeriods[period],
            value: stats.length
              ? stats.map((item, index) => `${index + 1}. <@${item.userId}> - **${item.count}**`).join("\n")
              : "Пока нет данных.",
            inline: false
          };
        })
      )
      .setFooter({ text: "Тот, кто начал контракт, тоже считается участником" })
      .setTimestamp();

    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    return;
  }

  if (interaction.customId === ids.adminSchedule) {
    await interaction.reply({ embeds: [scheduleEmbed()], flags: MessageFlags.Ephemeral });
    return;
  }

  if (interaction.customId === ids.adminBirthdays) {
    await interaction.reply({
      ...(await birthdaysMessagePayload(0)),
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  if (interaction.customId === ids.adminFamilyData) {
    if (interaction.replied || interaction.deferred) {
      await interaction.editReply(await adminFamilyDataPayload(interaction.guild));
    } else {
      await interaction.update(await adminFamilyDataPayload(interaction.guild));
    }
    return;
  }

  if (interaction.customId.startsWith(ids.adminFamilyPagePrefix)) {
    const page = Number(interaction.customId.slice(ids.adminFamilyPagePrefix.length)) || 0;
    await interaction.update(await adminFamilyDataPayload(interaction.guild, page));
    return;
  }

  if (interaction.customId === ids.adminBirthdaysList) {
    await interaction.reply({
      ...(await birthdaysMessagePayload(0)),
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  if (interaction.customId === ids.adminFamilyProfileModalOpen) {
    await interaction.showModal(familyProfileModal());
    return;
  }

  if (interaction.customId.startsWith(ids.adminFamilyEditPrefix)) {
    const userId = interaction.customId.slice(ids.adminFamilyEditPrefix.length);
    await interaction.showModal(familyProfileModal(userId));
    return;
  }

  if (interaction.customId === ids.adminAnnouncement) {
    if (!interaction.channel?.isTextBased()) {
      await interaction.reply({ content: "Этот канал не подходит для объявления.", flags: MessageFlags.Ephemeral });
      return;
    }

    const draftId = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
    announcementDrafts.set(draftId, {
      id: draftId,
      guildId: interaction.guildId,
      channelId: interaction.channelId,
      creatorId: interaction.user.id,
      scheduledAt: null
    });

    await interaction.showModal(announcementModal(draftId));
    return;
  }

  if (interaction.customId === ids.adminChangelog) {
    await interaction.showModal(changelogModal());
    return;
  }

  if (interaction.customId === ids.adminDatabase) {
    await interaction.update(adminDatabaseTypePayload());
    return;
  }

  if (interaction.customId === ids.adminDbBack) {
    await interaction.update(adminDatabaseTypePayload());
    return;
  }

  if (interaction.customId.startsWith(ids.adminDbDeletePrefix)) {
    const payload = interaction.customId.slice(ids.adminDbDeletePrefix.length);
    const [type, id] = payload.split(":");
    await interaction.update(adminDatabaseRecordPayload(type, id, true));
    return;
  }

  if (interaction.customId.startsWith(ids.adminDbConfirmDeletePrefix)) {
    await interaction.deferUpdate();
    const payload = interaction.customId.slice(ids.adminDbConfirmDeletePrefix.length);
    const [type, id] = payload.split(":");
    const result = deleteAdminRecord(type, id);
    void sendSystemLog(result.ok ? "warn" : "error", "Удаление записи через Discord-админку", `${interaction.user.tag}: ${result.message}`, [
      { name: "Раздел", value: type || "unknown", inline: true },
      { name: "ID", value: id || "unknown", inline: true }
    ]);
    await interaction.editReply({
      embeds: [
        new EmbedBuilder()
          .setColor(result.ok ? 0x22c55e : 0xef4444)
          .setTitle(result.ok ? "Запись удалена" : "Не удалось удалить")
          .setDescription(result.message)
          .setTimestamp()
      ],
      components: [
        new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(ids.adminDbBack).setLabel("К разделам").setStyle(ButtonStyle.Secondary),
          new ButtonBuilder().setCustomId(ids.adminOverview).setLabel("В админку").setStyle(ButtonStyle.Secondary)
        )
      ]
    });
  }
}

function panelEmbed() {
  const activeCooldowns = enabledContractTemplates()
    .map((template) => getContractCooldown(template.name))
    .filter(Boolean);
  const cooldownText = activeCooldowns.length
    ? activeCooldowns.map((cooldown) => `**${cooldown.type}** будет доступен <t:${Math.floor(new Date(cooldown.endsAt).getTime() / 1000)}:R>`).join("\n")
    : "Активных таймеров КД нет.";

  return new EmbedBuilder()
    .setColor(0x9b59b6)
    .setTitle("Контракты семьи")
    .setDescription("Выбери ниже контракт, который хочешь начать выполнять.")
    .addFields(
      { name: "Отчет", value: "Когда контракт выполнен, нажми **Отправить отчет** под карточкой контракта. После этого отправь скриншот в этот же чат: прикрепи картинку через плюс/скрепку Discord или просто вставь скрин через **Ctrl+V**." },
      { name: "Таймеры", value: cooldownText }
    );
}

function panelButtons() {
  const buttons = enabledContractTemplates().map((template) =>
    new ButtonBuilder()
      .setCustomId(`${ids.startPrefix}${template.key}`)
      .setLabel(template.name)
      .setStyle(ButtonStyle.Primary)
  );
  const rows = [];

  for (let index = 0; index < buttons.length; index += 5) {
    rows.push(new ActionRowBuilder().addComponents(...buttons.slice(index, index + 5)));
  }

  return rows;
}

function applicationPanelEmbed() {
  return new EmbedBuilder()
    .setColor(0x9b59b6)
    .setTitle("Заявка в семью")
    .setDescription("Нажми кнопку ниже и заполни анкету. После отправки заявка попадет на рассмотрение.")
    .addFields(
      { name: "Важно", value: "Пиши честно и без воды. Чем понятнее анкета, тем быстрее дадим ответ." },
      { name: "После отправки", value: "Мы рассмотрим анкету и сообщим решение, когда проверка будет завершена." }
    );
}

function applicationPanelButtons() {
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(ids.applicationOpen)
        .setLabel("Подать заявку")
        .setStyle(ButtonStyle.Primary)
    )
  ];
}

function applicationModal() {
  const modal = new ModalBuilder()
    .setCustomId(ids.applicationSubmit)
    .setTitle("Заявка в семью");

  const nickname = new TextInputBuilder()
    .setCustomId("nickname")
    .setLabel("Ник / имя")
    .setStyle(TextInputStyle.Short)
    .setMinLength(2)
    .setMaxLength(40)
    .setRequired(true);

  const age = new TextInputBuilder()
    .setCustomId("age")
    .setLabel("Возраст")
    .setStyle(TextInputStyle.Short)
    .setMinLength(1)
    .setMaxLength(20)
    .setRequired(true);

  const online = new TextInputBuilder()
    .setCustomId("online")
    .setLabel("Сколько времени готов уделять?")
    .setStyle(TextInputStyle.Short)
    .setMinLength(2)
    .setMaxLength(80)
    .setRequired(true);

  const experience = new TextInputBuilder()
    .setCustomId("experience")
    .setLabel("Опыт / прошлые семьи")
    .setStyle(TextInputStyle.Paragraph)
    .setMinLength(5)
    .setMaxLength(500)
    .setRequired(true);

  const reason = new TextInputBuilder()
    .setCustomId("reason")
    .setLabel("Почему хочешь к нам?")
    .setStyle(TextInputStyle.Paragraph)
    .setMinLength(10)
    .setMaxLength(700)
    .setRequired(true);

  return modal.addComponents(
    new ActionRowBuilder().addComponents(nickname),
    new ActionRowBuilder().addComponents(age),
    new ActionRowBuilder().addComponents(online),
    new ActionRowBuilder().addComponents(experience),
    new ActionRowBuilder().addComponents(reason)
  );
}

function announcementModal(draftId, draft = {}) {
  const modal = new ModalBuilder()
    .setCustomId(`${ids.announcementSubmitPrefix}${draftId}`)
    .setTitle("Объявление от бота");

  const title = new TextInputBuilder()
    .setCustomId("title")
    .setLabel("Заголовок")
    .setStyle(TextInputStyle.Short)
    .setMinLength(2)
    .setMaxLength(120)
    .setRequired(true);
  if (draft.title) {
    title.setValue(String(draft.title).slice(0, 120));
  }

  const mentions = new TextInputBuilder()
    .setCustomId("mentions")
    .setLabel("Кого тегнуть? Можно оставить пустым")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(300)
    .setRequired(false);
  if (draft.mentions) {
    mentions.setValue(String(draft.mentions).slice(0, 300));
  }

  const text = new TextInputBuilder()
    .setCustomId("text")
    .setLabel("Текст объявления")
    .setStyle(TextInputStyle.Paragraph)
    .setMinLength(2)
    .setMaxLength(4000)
    .setRequired(true);
  if (draft.text) {
    text.setValue(String(draft.text).slice(0, 4000));
  }

  return modal.addComponents(
    new ActionRowBuilder().addComponents(title),
    new ActionRowBuilder().addComponents(mentions),
    new ActionRowBuilder().addComponents(text)
  );
}

function changelogModal() {
  const modal = new ModalBuilder()
    .setCustomId(ids.changelogSubmit)
    .setTitle("Список изменений");

  const title = new TextInputBuilder()
    .setCustomId("title")
    .setLabel("Заголовок")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(120)
    .setRequired(true)
    .setValue("Обновление бота");

  const text = new TextInputBuilder()
    .setCustomId("text")
    .setLabel("Изменения")
    .setStyle(TextInputStyle.Paragraph)
    .setMinLength(5)
    .setMaxLength(3500)
    .setRequired(true);

  return modal.addComponents(
    new ActionRowBuilder().addComponents(title),
    new ActionRowBuilder().addComponents(text)
  );
}

function applicationReviewButtons(application) {
  const disabled = !["open", "in_review"].includes(application.status);

  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`${ids.applicationTakePrefix}${application.id}`)
        .setLabel(application.reviewerId ? "На рассмотрении" : "Взять на рассмотрение")
        .setStyle(ButtonStyle.Primary)
        .setDisabled(disabled || Boolean(application.reviewerId)),
      new ButtonBuilder()
        .setCustomId(`${ids.applicationAcceptPrefix}${application.id}`)
        .setLabel("Принять")
        .setStyle(ButtonStyle.Success)
        .setDisabled(disabled),
      new ButtonBuilder()
        .setCustomId(`${ids.applicationRejectPrefix}${application.id}`)
        .setLabel("Отклонить")
        .setStyle(ButtonStyle.Danger)
        .setDisabled(disabled),
      new ButtonBuilder()
        .setCustomId(`${ids.applicationClosePrefix}${application.id}`)
        .setLabel("Закрыть")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(disabled)
    )
  ];
}

function isDiscordSnowflake(value) {
  return /^\d{17,20}$/.test(String(value || "").trim());
}

function normalizeDiscordLookup(value) {
  return String(value || "")
    .trim()
    .replace(/^@+/, "")
    .toLowerCase();
}

async function findGuildMemberByDiscordLogin(guild, discord) {
  const query = normalizeDiscordLookup(discord);
  if (!query) {
    return null;
  }

  const searched = await guild.members.search({ query, limit: 10 }).catch(() => null);
  const members = searched ? Array.from(searched.values()) : [];

  return members.find((member) => {
    const user = member.user;
    const candidates = [
      user?.username,
      user?.tag,
      user?.globalName,
      member.displayName,
      member.nickname
    ].map(normalizeDiscordLookup).filter(Boolean);

    return candidates.includes(query);
  }) || members[0] || null;
}

function applicationCandidateText(application, user = null) {
  if (user) {
    return `${user}`;
  }

  if (isDiscordSnowflake(application.userId)) {
    return `<@${application.userId}>`;
  }

  const answers = application.answers || {};
  return answers.discord || answers.nickname || "Кандидат с сайта";
}

function applicationEmbed(application, user) {
  const answers = application.answers || {};
  const statusText = {
    open: "ожидает рассмотрения",
    in_review: "на рассмотрении",
    accepted: "принята",
    rejected: "отклонена",
    closed: "закрыта"
  }[application.status] || application.status;
  const decisionText = {
    accepted: "Принята",
    rejected: "Отклонена",
    closed: "Закрыта"
  }[application.status] || null;
  const candidate = applicationCandidateText(application, user);

  const applicationFields = [
    { name: "Кандидат", value: candidate, inline: true },
    { name: "Discord для связи", value: answers.discord || "Не указан", inline: true },
    { name: "Ник / имя", value: answers.nickname || "Не указано", inline: true },
    { name: "Возраст", value: answers.age || "Не указано", inline: true },
    ...(answers.online ? [{ name: "Онлайн", value: answers.online }] : []),
    { name: "Опыт / прошлые семьи", value: answers.experience || "Не указано" },
    { name: "Почему к нам", value: answers.reason || "Не указано" }
  ];

  const embed = new EmbedBuilder()
    .setColor(application.status === "accepted" ? 0x2ecc71 : application.status === "rejected" ? 0xe74c3c : 0x9b59b6)
    .setTitle(`Заявка #${application.number || application.id} ${statusText}`)
    .setDescription(`${candidate} хочет вступить в семью.`)
    .addFields(applicationFields)
    .setTimestamp(new Date(application.createdAt));

  if (application.source === "site") {
    embed.addFields({ name: "Источник", value: "Сайт AMATERU", inline: true });
  }

  if (application.reviewerId) {
    embed.addFields({ name: "Рассматривает", value: `<@${application.reviewerId}>`, inline: true });
  }

  if (application.handledBy) {
    if (decisionText) {
      embed.addFields({ name: "Решение", value: decisionText, inline: true });
    }
    embed.addFields({ name: "Решение принял", value: `<@${application.handledBy}>`, inline: true });
  }

  return embed;
}

function applicationUserEmbed(type, application, reviewer = null) {
  const embed = new EmbedBuilder()
    .setTitle("Заявка в семью")
    .setTimestamp();

  if (type === "submitted") {
    return embed
      .setColor(0x3498db)
      .setDescription("Здравствуйте! Ваша заявка в семью успешно отправлена составу на рассмотрение.\n\nЕсли понадобится дополнительная информация, с вами свяжутся в личных сообщениях.")
      .setFooter({ text: "Спасибо за обращение" });
  }

  if (type === "review") {
    const reviewerMention = reviewer?.id ? `<@${reviewer.id}>` : "ответственный";

    return embed
      .setColor(0x5865f2)
      .setDescription(`Здравствуйте! Ваша заявка в семью принята в работу.\n\nЕе рассматривает: ${reviewerMention}.\n\nПожалуйста, ожидайте ответа. Спасибо за терпение.`)
      .setFooter({ text: "Мы внимательно рассмотрим вашу анкету" });
  }

  if (type === "accepted") {
    return embed
      .setColor(0x2ecc71)
      .setDescription("Здравствуйте! Мы внимательно рассмотрели вашу заявку в семью и готовы ее одобрить.\n\nДобро пожаловать в семью.")
      .setFooter({ text: "Спасибо за интерес и потраченное время" });
  }

  if (type === "rejected") {
    return embed
      .setColor(0xe74c3c)
      .setDescription("Здравствуйте! Мы внимательно рассмотрели вашу заявку в семью, но сейчас не готовы ее одобрить.\n\nСпасибо за интерес и потраченное время.")
      .setFooter({ text: "Желаем вам удачи" });
  }

  return embed
    .setColor(0x95a5a6)
    .setDescription("Здравствуйте! Ваша заявка в семью закрыта.\n\nСпасибо за интерес и потраченное время.")
    .setFooter({ text: "Желаем вам удачи" });
}

async function sendApplicationUserMessage(userId, embed) {
  const user = await client.users.fetch(userId, { force: true }).catch((error) => {
    console.warn(`Failed to fetch user ${userId} for application DM:`, error.message);
    reportBotProblem("warn", "Не удалось найти пользователя для ЛС по заявке", error.message, [
      { name: "Пользователь", value: userId, inline: false }
    ]);
    return null;
  });

  if (!user) {
    return false;
  }

  return user.send({ embeds: [embed] })
    .then(() => true)
    .catch((error) => {
      console.warn(`Failed to send application DM to ${userId}:`, error.message);
      reportBotProblem("warn", "Не удалось отправить ЛС по заявке", error.message, [
        { name: "Пользователь", value: userId, inline: false }
      ]);
      return false;
    });
}

function contractLabel(contract) {
  return `#${contract.id} - ${contract.type}`;
}

function participantMentions(contract) {
  return contract.participants.map((userId) => `<@${userId}>`).join("\n");
}

function submittedReportMentions(contract) {
  return contract.participants
    .filter((userId) => contract.reportSubmissions[userId]?.imageUrl)
    .map((userId) => `<@${userId}>`)
    .join("\n");
}

function missingReportMentions(contract) {
  return getMissingReportParticipants(contract).map((userId) => `<@${userId}>`).join("\n");
}

function reportWaitingText(contract) {
  const missing = missingReportMentions(contract);
  if (missing) {
    return missing;
  }

  const required = getRequiredReportParticipants(contract);
  if (contract.participants.length < required) {
    return `Нужно еще участников: ${required - contract.participants.length}`;
  }

  return `Все ${required} скринов собраны`;
}

function contractEmbed(contract) {
  const participantLimit = Number(contract.participantLimit) || 5;
  const template = getContractTemplate(contract.templateKey || contract.type);
  const freeSlots = Math.max(0, participantLimit - contract.participants.length);
  const isReported = contract.status === "reported";
  const isPendingReport = contract.status === "pending_report";
  const activeDescription = template?.description
    ? template.description
    : `Контракт **${contractLabel(contract)}** активен.\n\nНажми **Присоединиться**, если помогаешь выполнять контракт.`;

  const embed = new EmbedBuilder()
    .setColor(isReported ? 0x2ecc71 : isPendingReport ? 0xf1c40f : freeSlots > 0 ? 0x9b59b6 : 0xe74c3c)
    .setTitle(`${contract.type} ${isReported ? "завершен" : isPendingReport ? "на проверке" : "начался"}`)
    .setDescription(isReported
      ? `Контракт **${contractLabel(contract)}** завершен, отчет принят.`
      : isPendingReport
        ? `По контракту **${contractLabel(contract)}** отправлен отчет. Ожидаем решение ответственных.`
      : activeDescription)
    .addFields(
      { name: "Начал", value: `<@${contract.userId}>`, inline: true },
      { name: "Участников", value: `${contract.participants.length}/${participantLimit}`, inline: true },
      { name: "Свободных мест", value: freeSlots > 0 ? String(freeSlots) : "Нет места", inline: true },
      { name: "Кто помогает", value: participantMentions(contract) || "Пока никого" },
      { name: "Скрины отправили", value: submittedReportMentions(contract) || "Пока никто", inline: true },
      { name: "Ждем скрин от", value: reportWaitingText(contract), inline: true }
    );

  if (contract.cardImage) {
    embed.setImage("attachment://contract.png");
  }

  return embed
    .setFooter({ text: isReported ? "Контракт закрыт отчетом" : isPendingReport ? "Отчет на проверке" : freeSlots > 0 ? "Можно присоединиться" : "Нет места" })
    .setTimestamp(new Date(contract.startedAt));
}

function contractButtons(contract) {
  const participantLimit = Number(contract.participantLimit) || 5;
  const isFull = contract.participants.length >= participantLimit;
  const isLocked = contract.status !== "started";
  const rows = [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`${ids.joinPrefix}${contract.id}`)
        .setLabel(isLocked ? "На проверке" : isFull ? "Нет места" : "Присоединиться")
        .setStyle(isFull || isLocked ? ButtonStyle.Secondary : ButtonStyle.Success)
        .setDisabled(isFull || isLocked),
      new ButtonBuilder()
        .setCustomId(`${ids.leavePrefix}${contract.id}`)
        .setLabel("Отказаться")
        .setStyle(ButtonStyle.Danger)
        .setDisabled(isLocked),
      new ButtonBuilder()
        .setCustomId(`${ids.reportForPrefix}${contract.id}`)
        .setLabel("Отправить отчет")
        .setStyle(ButtonStyle.Primary)
        .setDisabled(isLocked)
    )
  ];

  if (contract.status === "pending_report") {
    rows.push(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`${ids.reportResendPrefix}${contract.id}`)
          .setLabel("Повторить проверку")
          .setStyle(ButtonStyle.Secondary)
      )
    );
  }

  return rows;
}

function isResponsible(member) {
  return member.permissions.has(PermissionFlagsBits.ManageGuild) || member.roles.cache.has(config.responsibleRoleId);
}

function setBotPresence() {
  const activityTypes = {
    PLAYING: ActivityType.Playing,
    WATCHING: ActivityType.Watching,
    LISTENING: ActivityType.Listening,
    COMPETING: ActivityType.Competing
  };

  client.user.setPresence({
    activities: [{
      name: config.activityText,
      type: activityTypes[config.activityType] || ActivityType.Playing
    }],
    status: config.onlineStatus
  });
}

function emojiKeyFromInput(input) {
  const text = String(input || "").trim();
  const custom = text.match(/^<a?:\w+:(\d+)>$/);
  return custom ? `custom:${custom[1]}` : `unicode:${text}`;
}

function emojiKeyFromReactionEmoji(emoji) {
  return emoji.id ? `custom:${emoji.id}` : `unicode:${emoji.name}`;
}

function isRoleToken(value) {
  return /^<@&\d{15,25}>$/.test(String(value || "")) || /^\d{15,25}$/.test(String(value || ""));
}

function roleIdFromToken(value) {
  const text = String(value || "").trim();
  return text.match(/^<@&(\d{15,25})>$/)?.[1] || text.match(/^\d{15,25}$/)?.[0] || null;
}

async function resolveGuildEmoji(guild, emojiName) {
  await guild.emojis.fetch().catch(() => null);
  const wanted = String(emojiName || "").toLowerCase();
  const emoji = guild.emojis.cache.find((item) => item.name === emojiName || item.name.toLowerCase() === wanted);
  return emoji || null;
}

async function publishReactionRolePanel(interaction, { title, description = "", sourceItems }) {
  const channel = interaction.channel;
  if (!channel?.isTextBased()) {
    await interaction.reply({ content: "Эту панель можно отправить только в текстовый канал.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (!interaction.deferred && !interaction.replied) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  }

  const items = [];
  const errors = [];

  for (const item of sourceItems) {
    const role = await interaction.guild.roles.fetch(item.roleId).catch(() => null);
    if (!role) {
      errors.push(`${item.name || item.roleId} - роль ${item.roleId} не найдена.`);
      continue;
    }

    if (!role.editable) {
      errors.push(`${role.name} - роль стоит выше роли бота, я не смогу ее выдавать.`);
      continue;
    }

    const emoji = item.emojiName
      ? await resolveGuildEmoji(interaction.guild, item.emojiName)
      : null;
    const emojiText = emoji ? emoji.toString() : item.emoji;

    if (!emojiText) {
      errors.push(`${item.name || role.name} - смайл :${item.emojiName}: не найден на сервере.`);
      continue;
    }

    items.push({
      emoji: emojiText,
      emojiKey: emoji ? `custom:${emoji.id}` : emojiKeyFromInput(emojiText),
      roleId: item.roleId,
      label: item.name || role.name,
      roleName: role.name
    });
  }

  if (errors.length || !items.length) {
    await interaction.editReply({
      content: [
        "Панель не создана, потому что не все роли или смайлы прошли проверку.",
        "",
        errors.length ? errors.join("\n") : "Не получилось собрать роли для панели.",
        "",
        "Проверь, что роли существуют, роль бота стоит выше них, а кастомные смайлы есть на этом сервере."
      ].join("\n")
    });
    return;
  }

  const embed = new EmbedBuilder()
    .setColor(0x8b5cf6)
    .setTitle(title.slice(0, 250))
    .setDescription([
      description,
      items.map((item) => `${item.emoji} - <@&${item.roleId}>`).join("\n")
    ].filter(Boolean).join("\n\n"))
    .setFooter({ text: "Нажми на реакцию снизу: если роли нет - выдаст, если есть - снимет" })
    .setTimestamp();

  const message = await channel.send({
    embeds: [embed],
    allowedMentions: { parse: [] }
  });

  const reactionErrors = [];
  for (const item of items) {
    try {
      await message.react(item.emoji);
    } catch (error) {
      reactionErrors.push(`${item.label} - не удалось поставить реакцию ${item.emoji}.`);
    }
  }

  if (reactionErrors.length) {
    await message.delete().catch(() => null);
    await interaction.editReply({
      content: [
        "Панель не создана, потому что бот не смог поставить все реакции.",
        "",
        reactionErrors.join("\n")
      ].join("\n")
    });
    return;
  }

  createReactionRolePanel({
    guildId: interaction.guildId,
    channelId: channel.id,
    messageId: message.id,
    title,
    description,
    items,
    createdBy: interaction.user.id
  });

  await interaction.editReply({
    content: `Панель ролей создана: ${message.url}`
  });
}

function parseReactionRoleRows(input) {
  const rawRows = String(input || "")
    .split(/\r?\n|;/g)
    .map((line) => line.trim())
    .filter(Boolean);
  const rows = [];

  for (const rawRow of rawRows) {
    const parts = rawRow.split(/\s+/).filter(Boolean);
    let index = 0;

    while (index < parts.length) {
      const emoji = parts[index];
      const roleRaw = parts[index + 1];

      if (!emoji || !isRoleToken(roleRaw)) {
        rows.push(rawRow);
        break;
      }

      const labelParts = [];
      index += 2;

      while (index < parts.length && !(parts[index + 1] && isRoleToken(parts[index + 1]))) {
        labelParts.push(parts[index]);
        index += 1;
      }

      rows.push([emoji, roleRaw, ...labelParts].join(" "));
    }
  }

  const items = [];
  const errors = [];

  rows.slice(0, 20).forEach((line, index) => {
    const parts = line.split(/\s+/);
    const emoji = parts.shift();
    const roleRaw = parts.shift();
    const label = parts.join(" ").trim();
    const roleId = roleIdFromToken(roleRaw);

    if (!emoji || !roleId) {
      errors.push(`Строка ${index + 1}: укажи смайл и роль. Пример: \`🎮 @GTA GTA\``);
      return;
    }

    items.push({
      emoji,
      emojiKey: emojiKeyFromInput(emoji),
      roleId,
      label: label || roleRaw
    });
  });

  if (rows.length > 20) {
    errors.push("Максимум 20 ролей в одной панели.");
  }

  return { items, errors };
}

async function createReactionRolesCommand(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эту команду может использовать только состав семьи.", flags: MessageFlags.Ephemeral });
    return;
  }

  const channel = interaction.channel;
  if (!channel?.isTextBased()) {
    await interaction.reply({ content: "Эту панель можно отправить только в текстовый канал.", flags: MessageFlags.Ephemeral });
    return;
  }

  const title = interaction.options.getString("заголовок")?.trim() || "Выбери роли";
  const description = interaction.options.getString("описание")?.trim() || "";
  const rows = interaction.options.getString("строки") || "";
  const parsed = parseReactionRoleRows(rows);

  if (parsed.errors.length) {
    await interaction.reply({
      content: [
        "Панель не создана, потому что часть строк не распознана.",
        "",
        parsed.errors.join("\n"),
        "",
        `Распознано ролей: ${parsed.items.length}.`
      ].join("\n"),
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  await publishReactionRolePanel(interaction, {
    title,
    description,
    sourceItems: parsed.items
  });
}

async function createGameRolesCommand(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эту команду может использовать только состав семьи.", flags: MessageFlags.Ephemeral });
    return;
  }

  await publishReactionRolePanel(interaction, {
    title: "Выбери игры, в которые играешь",
    sourceItems: gameReactionRoles
  });
}

async function handleReactionRoleChange(reaction, user, action) {
  if (user.bot) {
    return;
  }

  if (action !== "add") {
    return;
  }

  if (reaction.partial) {
    await reaction.fetch();
  }

  const panel = getReactionRolePanelByMessage(reaction.message.id);
  if (!panel) {
    return;
  }

  const reactionKey = emojiKeyFromReactionEmoji(reaction.emoji);
  const item = (panel.items || []).find((entry) => entry.emojiKey === reactionKey);
  if (!item) {
    return;
  }

  const guild = reaction.message.guild || await client.guilds.fetch(panel.guildId).catch(() => null);
  if (!guild) {
    return;
  }

  const member = await guild.members.fetch(user.id).catch(() => null);
  const role = await guild.roles.fetch(item.roleId).catch(() => null);
  if (!member || !role) {
    return;
  }

  if (member.roles.cache.has(role.id)) {
    await member.roles.remove(role, "Reaction role toggle");
  } else {
    await member.roles.add(role, "Reaction role toggle");
  }

  await reaction.users.remove(user.id).catch(() => null);
}

async function getApplicationReviewChannel(guild) {
  const channelId = config.applicationChannelId || config.logChannelId || config.statsChannelId;

  if (!channelId) {
    return null;
  }

  const channel = await guild.channels.fetch(channelId).catch(() => null)
    || await client.channels.fetch(channelId).catch(() => null);
  return channel?.isTextBased() ? channel : null;
}

async function handleApplicationSubmit(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const existing = findActiveApplicationByUser(interaction.user.id);
  if (existing) {
    await interaction.editReply("У тебя уже есть открытая заявка. Дождись решения состава семьи.");
    return;
  }

  const reviewChannel = await getApplicationReviewChannel(interaction.guild);
  if (!reviewChannel) {
    await interaction.editReply("Не найден канал для заявок. Укажи `APPLICATION_CHANNEL_ID` или `LOG_CHANNEL_ID` в `.env`.");
    return;
  }

  const answers = {
    nickname: interaction.fields.getTextInputValue("nickname"),
    age: interaction.fields.getTextInputValue("age"),
    online: interaction.fields.getTextInputValue("online"),
    experience: interaction.fields.getTextInputValue("experience"),
    reason: interaction.fields.getTextInputValue("reason")
  };

  const application = createApplication(interaction.user.id, answers);
  const message = await reviewChannel.send({
    content: `<@&${config.responsibleRoleId}> ${interaction.user}`,
    embeds: [applicationEmbed(application, interaction.user)],
    components: applicationReviewButtons(application)
  });

  updateApplication(application.id, { messageId: message.id, channelId: reviewChannel.id });

  const dmSent = await sendApplicationUserMessage(interaction.user.id, applicationUserEmbed("submitted", application));
  await interaction.editReply(dmSent
    ? "Заявка отправлена составу семьи. Ожидай решения."
    : "Заявка отправлена составу семьи. Я не смог написать тебе в ЛС, проверь настройки приватности Discord.");
}

function cleanSiteApplicationText(value, maxLength) {
  return String(value || "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

async function submitSiteApplication(readyClient, payload) {
  const discord = cleanSiteApplicationText(payload.discord, 80);
  const nickname = cleanSiteApplicationText(payload.nickname, 40);
  const age = cleanSiteApplicationText(payload.age, 20);
  const experience = cleanSiteApplicationText(payload.experience, 500);
  const reason = cleanSiteApplicationText(payload.reason, 700);

  if (!discord || !nickname || !age || !experience || !reason) {
    const error = new Error("Заполни все обязательные поля.");
    error.statusCode = 400;
    throw error;
  }

  const guild = await readyClient.guilds.fetch(config.guildId).catch(() => null);
  if (!guild) {
    const error = new Error("Сервер Discord не найден.");
    error.statusCode = 500;
    throw error;
  }

  const reviewChannel = await getApplicationReviewChannel(guild);
  if (!reviewChannel) {
    const configuredChannelId = config.applicationChannelId || config.logChannelId || config.statsChannelId || "не указан";
    const error = new Error(`Бот не смог открыть канал заявок ${configuredChannelId}. Проверь, что бот видит этот канал и имеет права View Channel / Send Messages.`);
    error.statusCode = 500;
    throw error;
  }

  const discordId = cleanSiteApplicationText(payload.discordId, 24);
  const resolvedMember = isDiscordSnowflake(discordId)
    ? await guild.members.fetch(discordId).catch(() => null)
    : await findGuildMemberByDiscordLogin(guild, discord);
  const resolvedUserId = resolvedMember?.id || (isDiscordSnowflake(discordId) ? discordId : null);
  const userId = resolvedUserId || `site:${Date.now()}`;
  const answers = {
    discord,
    nickname,
    age,
    experience,
    reason
  };

  if (resolvedUserId) {
    answers.discordId = resolvedUserId;
  }

  const application = createApplication(userId, answers);
  const updated = updateApplication(application.id, {
    source: "site",
    contactDiscord: discord,
    autoDmAvailable: Boolean(resolvedUserId)
  }) || application;

  const candidateUser = resolvedMember?.user || (resolvedUserId
    ? await readyClient.users.fetch(resolvedUserId).catch(() => null)
    : null);
  const message = await reviewChannel.send({
    content: `<@&${config.responsibleRoleId}> новая заявка с сайта: ${candidateUser || discord}`,
    embeds: [applicationEmbed(updated, candidateUser)],
    components: applicationReviewButtons(updated),
    allowedMentions: { roles: [config.responsibleRoleId] }
  });

  updateApplication(updated.id, { messageId: message.id, channelId: reviewChannel.id });

  return {
    ok: true,
    applicationId: updated.id,
    number: updated.number || updated.id
  };
}

async function updateApplicationMessage(guild, application) {
  if (!application.channelId || !application.messageId) {
    return;
  }

  const channel = await guild.channels.fetch(application.channelId).catch(() => null);
  if (!channel?.isTextBased()) {
    return;
  }

  const message = await channel.messages.fetch(application.messageId).catch(() => null);
  if (!message) {
    return;
  }

  await message.edit({
    embeds: [applicationEmbed(application)],
    components: applicationReviewButtons(application)
  }).catch(() => null);
}

async function takeApplication(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эта кнопка доступна только ответственным.", flags: MessageFlags.Ephemeral });
    return;
  }

  const applicationId = interaction.customId.slice(ids.applicationTakePrefix.length);
  const application = getApplication(applicationId);

  if (!application || !["open", "in_review"].includes(application.status)) {
    await interaction.reply({ content: "Заявка не найдена или уже закрыта.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (application.reviewerId) {
    await interaction.reply({ content: `Заявку уже рассматривает <@${application.reviewerId}>.`, flags: MessageFlags.Ephemeral });
    return;
  }

  const updated = updateApplication(application.id, {
    status: "in_review",
    reviewerId: interaction.user.id,
    reviewedAt: new Date().toISOString()
  });

  await interaction.update({
    embeds: [applicationEmbed(updated)],
    components: applicationReviewButtons(updated)
  });

  const dmSent = isDiscordSnowflake(application.userId)
    ? await sendApplicationUserMessage(application.userId, applicationUserEmbed("review", updated, interaction.member))
    : true;
  if (!dmSent) {
    await interaction.followUp({
      content: `<@${application.userId}> не получил сообщение в ЛС. Скорее всего, у него закрыты личные сообщения от участников сервера.`,
      flags: MessageFlags.Ephemeral
    }).catch(() => null);
  }
}

async function closeApplication(interaction, status) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эта кнопка доступна только ответственным.", flags: MessageFlags.Ephemeral });
    return;
  }

  const prefixes = {
    accepted: ids.applicationAcceptPrefix,
    rejected: ids.applicationRejectPrefix,
    closed: ids.applicationClosePrefix
  };
  const applicationId = interaction.customId.slice(prefixes[status].length);
  const application = getApplication(applicationId);

  if (!application || !["open", "in_review"].includes(application.status)) {
    await interaction.reply({ content: "Заявка не найдена или уже закрыта.", flags: MessageFlags.Ephemeral });
    return;
  }

  const updated = updateApplication(application.id, {
    status,
    handledBy: interaction.user.id,
    closedAt: new Date().toISOString()
  });

  if (status === "accepted" && config.familyRoleId && isDiscordSnowflake(application.userId)) {
    const member = await interaction.guild.members.fetch(application.userId).catch(() => null);
    await member?.roles.add(config.familyRoleId).catch(() => null);
  }

  await interaction.update({
    embeds: [applicationEmbed(updated)],
    components: applicationReviewButtons(updated)
  });

  const dmSent = isDiscordSnowflake(application.userId)
    ? await sendApplicationUserMessage(application.userId, applicationUserEmbed(status, updated, interaction.member))
    : true;
  if (!dmSent) {
    await interaction.followUp({
      content: `<@${application.userId}> не получил сообщение в ЛС. Скорее всего, у него закрыты личные сообщения от участников сервера.`,
      flags: MessageFlags.Ephemeral
    }).catch(() => null);
  }
}

async function getReportReviewChannel(guild) {
  if (!config.reportReviewChannelId) {
    return null;
  }

  const channel = await guild.channels.fetch(config.reportReviewChannelId).catch(() => null);
  return channel?.isTextBased() ? channel : null;
}

async function sendReportToReviewChannel(guild, contract) {
  const reviewChannel = await getReportReviewChannel(guild);

  if (!reviewChannel) {
    return { ok: false, reason: "no_channel", report: null, contract: getContract(contract.id) || contract };
  }

  const report = createReport(contract.id);
  const updatedContract = getContract(contract.id);
  const embeds = reportReviewEmbeds(report, updatedContract);

  try {
    await reviewChannel.send({
      content: `<@&${config.responsibleRoleId}>`,
      embeds,
      components: reportReviewButtons(report)
    });
  } catch (error) {
    console.error(`Failed to send full report review for contract ${contract.id}`, error);
    reportBotError("Не удалось отправить полный отчет на проверку", error, [
      { name: "Контракт", value: contractLabel(contract), inline: false },
      { name: "Канал проверки", value: `<#${reviewChannel.id}>`, inline: false }
    ]);
    await reviewChannel.send({
      content: `<@&${config.responsibleRoleId}> Не удалось прикрепить превью скринов, но отчет готов к проверке.`,
      embeds: embeds.slice(0, 1),
      components: reportReviewButtons(report)
    });
  }

  return { ok: true, report, contract: updatedContract, channel: reviewChannel };
}

function reportReviewButtons(report) {
  const disabled = report.status !== "pending_review";

  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`${ids.reportAcceptPrefix}${report.id}`)
        .setLabel("Принять отчет")
        .setStyle(ButtonStyle.Success)
        .setDisabled(disabled),
      new ButtonBuilder()
        .setCustomId(`${ids.reportRejectPrefix}${report.id}`)
        .setLabel("Отклонить отчет")
        .setStyle(ButtonStyle.Danger)
        .setDisabled(disabled)
    )
  ];
}

function reportScreenshots(report) {
  if (Array.isArray(report.screenshots) && report.screenshots.length) {
    return report.screenshots;
  }

  if (report.attachmentUrl) {
    return [{
      userId: report.userId,
      channelId: report.sourceChannelId,
      messageId: report.messageId,
      imageUrl: report.attachmentUrl
    }];
  }

  return [];
}

function reportReviewEmbeds(report, contract, statusText = "Ожидает проверки") {
  const colorByStatus = {
    "Ожидает проверки": 0xf1c40f,
    "Принят": 0x2ecc71,
    "Отклонен": 0xe74c3c
  };
  const screenshots = reportScreenshots(report);
  const screenshotText = screenshots.length
    ? screenshots.map((screenshot, index) => `${index + 1}. <@${screenshot.userId}>`).join("\n")
    : "Нет данных";

  const summary = new EmbedBuilder()
    .setColor(colorByStatus[statusText] || 0xf1c40f)
    .setTitle(`Общий отчет по контракту ${statusText}`)
    .setDescription(`Собраны скрины по контракту **${contractLabel(contract)}**.`)
    .addFields(
      { name: "Отчет", value: `#${report.id}`, inline: true },
      { name: "Начал", value: `<@${contract.userId}>`, inline: true },
      { name: "Участники", value: participantMentions(contract) || "Нет данных" },
      { name: "Скрины", value: screenshotText }
    )
    .setTimestamp(new Date(report.createdAt));

  const imageEmbeds = screenshots.slice(0, 9).map((screenshot, index) => {
    return new EmbedBuilder()
      .setColor(colorByStatus[statusText] || 0xf1c40f)
      .setTitle(`Скрин #${index + 1} - ${screenshot.userId}`)
      .setDescription(`<@${screenshot.userId}>`)
      .setImage(screenshot.imageUrl);
  });

  return [summary, ...imageEmbeds];
}

function reportStatusText(report) {
  if (report.status === "accepted") {
    return "Принят";
  }

  if (report.status === "rejected") {
    return "Отклонен";
  }

  return "Ожидает проверки";
}

async function deleteContractAvailabilityMessage(interaction, type) {
  const cooldown = getContractCooldownRecord(type);

  if (!cooldown || cooldown.status !== "available") {
    return;
  }

  const channel = cooldown.channelId
    ? await interaction.guild.channels.fetch(cooldown.channelId).catch(() => null)
    : interaction.channel;
  const message = cooldown.messageId && channel?.isTextBased()
    ? await channel.messages.fetch(cooldown.messageId).catch(() => null)
    : null;
  const pingMessage = cooldown.pingMessageId && channel?.isTextBased()
    ? await channel.messages.fetch(cooldown.pingMessageId).catch(() => null)
    : null;

  if (message) {
    await message.delete().catch(() => null);
  }

  if (pingMessage) {
    await pingMessage.delete().catch(() => null);
  }

  clearContractCooldown(type);
}

async function sendContractStarted(interaction, type) {
  try {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const template = getContractTemplate(type);
    type = template?.name || type;
    console.log(`Contract start requested: type=${type}, user=${interaction.user.id}, channel=${interaction.channelId}`);

    const activeContracts = listActiveContractsByType(type);
    let activeContract = null;

    for (const contract of activeContracts) {
      const message = await getContractMessage(interaction.guild, contract);
      if (message) {
        activeContract = contract;
        break;
      }

      updateContract(contract.id, {
        status: "cancelled",
        closedReason: "Автоматически закрыт: сообщение контракта не найдено.",
        closedAt: new Date().toISOString()
      });
      console.log(`Stale active contract ${contract.id} (${contract.type}) was cancelled because its message was not found.`);
    }

    if (activeContract) {
      const statusText = activeContract.status === "pending_report" ? "уже на проверке" : "уже активен";
      await interaction.editReply(`Контракт **${contractLabel(activeContract)}** ${statusText}. Новый **${type}** можно начать только после закрытия текущего.`);
      return;
    }

    const cooldown = getContractCooldown(type);
    if (cooldown) {
      await interaction.editReply(`Контракт **${type}** сейчас на таймере. Можно начать <t:${Math.floor(new Date(cooldown.endsAt).getTime() / 1000)}:R>.`);
      return;
    }

    await deleteContractAvailabilityMessage(interaction, type);

    const contract = createContract(type, interaction.user.id);
    const mentionRoleId = template?.mentionRoleId || config.contractMentionRoleId;
    const roleMention = mentionRoleId ? `<@&${mentionRoleId}>` : "";
    const files = [];
  const contractImage = await generateContractImage(contract).catch((error) => {
    console.warn("Failed to generate contract image:", error.message);
    reportBotProblem("warn", "Не удалось создать картинку контракта", error.message, [
      { name: "Контракт", value: contractLabel(contract), inline: false }
    ]);
    return null;
  });

    if (contractImage) {
      files.push(new AttachmentBuilder(contractImage, { name: "contract.png" }));
    }

    const displayedContract = contractImage ? contract : { ...contract, cardImage: false };
    const message = await interaction.channel.send({
      content: roleMention,
      embeds: [contractEmbed(displayedContract)],
      components: contractButtons(contract),
      files,
      allowedMentions: mentionRoleId ? { roles: [mentionRoleId] } : { parse: [] }
    });

    updateContract(contract.id, {
      channelId: interaction.channelId,
      messageId: message.id,
      cardImage: Boolean(contractImage)
    });

    await interaction.editReply(`Контракт **${type}** создан в этом чате.`);
  } catch (error) {
    console.error("Failed to start contract:", error);
    throw error;
  }
}

async function joinContractButton(interaction) {
  const contractId = interaction.customId.slice(ids.joinPrefix.length);
  const existingContract = getContract(contractId);
  const result = joinContract(contractId, interaction.user.id, existingContract?.participantLimit || 5);

  if (!result.contract) {
    await interaction.reply({ content: "Контракт не найден.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (!result.ok && result.reason === "full") {
    await interaction.reply({ content: "Нет места.", flags: MessageFlags.Ephemeral });
    await interaction.message.edit({
      embeds: [contractEmbed(result.contract)],
      components: contractButtons(result.contract)
    }).catch(() => null);
    return;
  }

  if (!result.ok) {
    await interaction.reply({ content: "Этот контракт уже не активен.", flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.update({
    embeds: [contractEmbed(result.contract)],
    components: contractButtons(result.contract)
  });

  if (result.reason === "already_joined") {
    await interaction.followUp({ content: "Ты уже участвуешь в этом контракте.", flags: MessageFlags.Ephemeral });
  }
}

async function leaveContractButton(interaction) {
  const contractId = interaction.customId.slice(ids.leavePrefix.length);
  const result = leaveContract(contractId, interaction.user.id);

  if (!result.contract) {
    await interaction.reply({ content: "Контракт не найден.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (!result.ok && result.reason === "owner") {
    await interaction.reply({ content: "Тот, кто начал контракт, не может отказаться от участия.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (!result.ok && result.reason === "not_participant") {
    await interaction.reply({ content: "Ты не участвуешь в этом контракте.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (!result.ok) {
    await interaction.reply({ content: "Этот контракт сейчас нельзя изменить.", flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.update({
    embeds: [contractEmbed(result.contract)],
    components: contractButtons(result.contract)
  });

  await interaction.followUp({ content: "Ты отказался от участия в контракте.", flags: MessageFlags.Ephemeral });
}

async function openReportSelect(interaction) {
  const activeContracts = listStartedContracts();

  if (!activeContracts.length) {
    await interaction.reply({
      content: "Сейчас нет активных контрактов для отчета. Сначала начни контракт кнопкой на панели.",
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  const menu = new StringSelectMenuBuilder()
    .setCustomId(ids.reportSelect)
    .setPlaceholder("Выбери контракт для отчета")
    .addOptions(
      activeContracts.map((contract) => ({
        label: contractLabel(contract).slice(0, 100),
        description: `Участников: ${contract.participants.length}/${contract.participantLimit || 5}`.slice(0, 100),
        value: contract.id
      }))
    );

  await interaction.reply({
    content: "Выбери контракт, по которому хочешь отправить отчет.",
    components: [new ActionRowBuilder().addComponents(menu)],
    flags: MessageFlags.Ephemeral
  });
}

async function selectReportContract(interaction) {
  const contractId = interaction.values[0];
  const contract = getContract(contractId);

  if (!contract || contract.status !== "started") {
    await interaction.update({
      content: "Этот контракт уже закрыт или не найден. Выбери другой активный контракт.",
      components: []
    });
    return;
  }

  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  setPendingReport(interaction.user.id, contractId, interaction.channelId, expiresAt);

  await interaction.update({
    content: `Теперь отправь в этот канал сообщение со скриншотом завершения контракта **${contractLabel(contract)}**. Без картинки отчет не будет принят. Ожидаю 5 минут.`,
    components: []
  });
}

async function requestReportForContract(interaction) {
  const contractId = interaction.customId.slice(ids.reportForPrefix.length);
  const contract = getContract(contractId);

  if (!contract || contract.status !== "started") {
    await interaction.reply({
      content: "Этот контракт уже не активен или отчет уже отправлен на проверку.",
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  if (!contract.participants.includes(interaction.user.id) && !isResponsible(interaction.member)) {
    await interaction.reply({
      content: "Отправить отчет может только тот, кто начал контракт, участники контракта или ответственные.",
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  if (!contract.participants.includes(interaction.user.id) && isResponsible(interaction.member)) {
    await interaction.reply({
      content: `Скрин должен отправить каждый участник контракта, всего нужно 5 скринов. Сейчас ждем: ${reportWaitingText(contract)}.`,
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  clearPendingReport(interaction.user.id);
  setPendingReport(interaction.user.id, contractId, interaction.channelId, expiresAt);

  await interaction.reply({
    content: `Жду твой скрин по контракту **${contractLabel(contract)}** в этом же канале.\n\nКак отправить: прикрепи картинку через плюс/скрепку Discord или просто вставь скрин в чат через **Ctrl+V**.\n\nУ тебя 5 минут.`,
    flags: MessageFlags.Ephemeral
  });

  setTimeout(() => {
    interaction.deleteReply().catch(() => null);
  }, 7000);
}

function isImageAttachment(attachment) {
  if (attachment.contentType?.startsWith("image/")) {
    return true;
  }

  if (attachment.width && attachment.height) {
    return true;
  }

  const values = [
    attachment.name,
    attachment.url,
    attachment.proxyURL,
    attachment.contentType
  ].filter(Boolean);

  return values.some((value) => {
    return /\.(png|jpe?g|webp|gif|bmp|heic|heif)(?:\?|$)/i.test(value) || /^image\//i.test(value);
  });
}

function extractUrls(text) {
  return text.match(/https?:\/\/[^\s<>()]+/gi) || [];
}

function isLikelyImageUrl(url) {
  try {
    const parsed = new URL(url);

    if (!["http:", "https:"].includes(parsed.protocol)) {
      return false;
    }

    const cleanUrl = `${parsed.origin}${parsed.pathname}`;
    const isDiscordImageHost = /(^|\.)cdn\.discordapp\.com$|(^|\.)media\.discordapp\.net$|^images-ext-\d+\.discordapp\.net$/i.test(parsed.hostname);
    const isKnownImageHost = isDiscordImageHost || /^i\.imgur\.com$/i.test(parsed.hostname);

    return /\.(png|jpe?g|webp|gif|bmp|heic|heif)$/i.test(cleanUrl) || isKnownImageHost;
  } catch {
    return false;
  }
}

function findImageUrlInMessage(message) {
  const attachment = message.attachments.find(isImageAttachment);

  if (attachment) {
    return attachment.url;
  }

  return extractUrls(message.content).find(isLikelyImageUrl) || null;
}

function imageUrlKey(url) {
  try {
    const parsed = new URL(url);
    return `${parsed.hostname}${parsed.pathname}`.toLowerCase();
  } catch {
    return String(url || "").split("?")[0].toLowerCase();
  }
}

async function handlePendingReportMessage(message) {
  if (message.author.bot || !message.guild) {
    return;
  }

  const pending = getPendingReport(message.author.id);

  if (!pending || pending.channelId !== message.channelId) {
    return;
  }

  const imageUrl = findImageUrlInMessage(message);

  if (!imageUrl) {
    await message.reply("К отчету нужен именно скриншот. Отправь картинку в этот же чат: прикрепи ее через плюс/скрепку Discord или просто вставь скрин через Ctrl+V. Обычный текст без картинки не принимается.");
    return;
  }

  const contract = getContract(pending.contractId);

  if (!contract || contract.status !== "started") {
    clearPendingReport(message.author.id);
    await message.reply("Этот контракт уже закрыт или не найден, отчет не принят.");
    return;
  }

  const reviewChannel = await getReportReviewChannel(message.guild);

  if (!reviewChannel) {
    reportBotProblem("warn", "Канал проверки отчетов не найден", "Скрин принят не будет, потому что бот не нашел канал проверки отчетов.", [
      { name: "REPORT_REVIEW_CHANNEL_ID", value: config.reportReviewChannelId || "Не указан", inline: false },
      { name: "Автор", value: `${message.author.tag} (${message.author.id})`, inline: false }
    ]);
    await message.reply("Не найден канал проверки отчетов. Укажи `REPORT_REVIEW_CHANNEL_ID` в `.env`.");
    return;
  }

  const submissionUserId = pending.submitAsUserId || message.author.id;
  if (!contract.participants.includes(submissionUserId)) {
    clearPendingReport(message.author.id);
    await message.reply("Этот участник не найден в контракте, скрин не принят.");
    return;
  }

  let updatedContract = addReportSubmission(contract.id, submissionUserId, message.channelId, message.id, imageUrl);
  clearPendingReport(message.author.id);

  const contractMessage = await getContractMessage(message.guild, updatedContract);
  await contractMessage?.edit({
    embeds: [contractEmbed(updatedContract)],
    components: contractButtons(updatedContract)
  }).catch(() => null);

  const missingParticipants = getMissingReportParticipants(updatedContract);
  const readyScreenshots = getReadyReportParticipantCount(updatedContract);
  const requiredScreenshots = getRequiredReportParticipants(updatedContract);
  if (missingParticipants.length || readyScreenshots < requiredScreenshots) {
    const details = missingParticipants.length
      ? `Для общего отчета еще нужен скрин от: ${missingParticipants.map((userId) => `<@${userId}>`).join(", ")}.`
      : `Для общего отчета нужно **${requiredScreenshots}** скринов, сейчас собрано **${readyScreenshots}/${requiredScreenshots}**. Нужно добрать участников.`;
    const acceptedFor = submissionUserId === message.author.id ? "" : ` за <@${submissionUserId}>`;
    const reply = await message.reply(`Скрин принят${acceptedFor}. ${details}`);
    addCleanupMessage(contract.id, reply.channelId, reply.id);
    setTimeout(() => {
      reply.delete().catch(() => null);
    }, 7000);
    return;
  }

  const sent = await sendReportToReviewChannel(message.guild, contract);
  updatedContract = sent.contract;

  await contractMessage?.edit({
    embeds: [contractEmbed(updatedContract)],
    components: contractButtons(updatedContract)
  }).catch(() => null);

  if (!sent.ok) {
    reportBotProblem("warn", "Отчет собран, но не отправлен на проверку", sent.reason || "Неизвестная причина", [
      { name: "Контракт", value: contractLabel(contract), inline: false }
    ]);
    const reply = await message.reply("Все скрины собраны, но канал проверки отчетов не найден. Ответственные смогут повторить отправку вручную кнопкой **Повторить проверку**.");
    addCleanupMessage(contract.id, reply.channelId, reply.id);
    return;
  }

  const reply = await message.reply(`Все скрины собраны. Общий отчет по контракту **${contractLabel(contract)}** отправлен на проверку.`);
  addCleanupMessage(contract.id, reply.channelId, reply.id);
}

async function sendReadyReport(guild, contract) {
  const sent = await sendReportToReviewChannel(guild, contract);
  const updatedContract = sent.contract;
  const contractMessage = await getContractMessage(guild, updatedContract);

  await contractMessage?.edit({
    embeds: [contractEmbed(updatedContract)],
    components: contractButtons(updatedContract)
  }).catch(() => null);

  if (!sent.ok) {
    console.error(`Report review channel is not configured for contract ${contract.id}.`);
  }
}

async function resendReportReview(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эта кнопка доступна только ответственным.", flags: MessageFlags.Ephemeral });
    return;
  }

  const contractId = interaction.customId.slice(ids.reportResendPrefix.length);
  await resendReportReviewByContractId(interaction, contractId, interaction.message);
}

async function resendReportReviewCommand(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эту команду могут использовать только ответственные.", flags: MessageFlags.Ephemeral });
    return;
  }

  const contractId = String(interaction.options.getString("контракт", true)).replace(/^#/, "").trim();
  await resendReportReviewByContractId(interaction, contractId, null);
}

async function resendReportReviewByContractId(interaction, contractId, sourceMessage = null) {
  const contract = getContract(contractId);

  if (!contract) {
    await interaction.reply({ content: "Контракт не найден.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (!["started", "pending_report"].includes(contract.status)) {
    await interaction.reply({ content: "Этот контракт уже закрыт или не подходит для повторной отправки.", flags: MessageFlags.Ephemeral });
    return;
  }

  const readyScreenshots = getReadyReportParticipantCount(contract);
  const requiredScreenshots = getRequiredReportParticipants(contract);
  const missingParticipants = getMissingReportParticipants(contract);

  if (missingParticipants.length || readyScreenshots < requiredScreenshots) {
    await interaction.reply({
      content: `Нельзя отправить на проверку: собрано **${readyScreenshots}/${requiredScreenshots}** скринов.`,
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const sent = await sendReportToReviewChannel(interaction.guild, contract).catch((error) => {
    console.error(`Failed to manually resend report for contract ${contract.id}`, error);
    return { ok: false, reason: error.message, contract };
  });

  const updatedContract = sent.contract || getContract(contract.id) || contract;
  await sourceMessage?.edit({
    embeds: [contractEmbed(updatedContract)],
    components: contractButtons(updatedContract)
  }).catch(() => null);

  if (!sent.ok) {
    await interaction.editReply(`Не получилось отправить отчет на проверку: ${sent.reason || "неизвестная ошибка"}.`);
    return;
  }

  await interaction.editReply(`Отчет по контракту **${contractLabel(updatedContract)}** повторно отправлен в ${sent.channel}.`);
}

async function requestReportForParticipantCommand(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эту команду могут использовать только ответственные.", flags: MessageFlags.Ephemeral });
    return;
  }

  const contractId = String(interaction.options.getString("контракт", true)).replace(/^#/, "").trim();
  const target = interaction.options.getUser("участник", true);
  const contract = getContract(contractId);

  if (!contract || contract.status !== "started") {
    await interaction.reply({ content: "Контракт не найден или уже не активен.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (!contract.participants.includes(target.id)) {
    await interaction.reply({ content: `${target} не является участником этого контракта.`, flags: MessageFlags.Ephemeral });
    return;
  }

  if (contract.reportSubmissions[target.id]?.imageUrl) {
    await interaction.reply({ content: `За ${target} уже есть скрин по этому контракту.`, flags: MessageFlags.Ephemeral });
    return;
  }

  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  clearPendingReport(interaction.user.id);
  setPendingReport(interaction.user.id, contract.id, interaction.channelId, expiresAt, target.id);

  await interaction.reply({
    content: `Жду скрин по контракту **${contractLabel(contract)}** за ${target}.\n\nОтправь картинку в этот же канал в течение 5 минут. Скрин засчитается именно этому участнику.`,
    flags: MessageFlags.Ephemeral
  });
}

async function addParticipantToContractCommand(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эту команду могут использовать только ответственные.", flags: MessageFlags.Ephemeral });
    return;
  }

  const contractId = String(interaction.options.getString("контракт", true)).replace(/^#/, "").trim();
  const target = interaction.options.getUser("участник", true);
  const contract = getContract(contractId);

  if (!contract) {
    await interaction.reply({ content: "Контракт не найден.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (contract.status !== "started") {
    await interaction.reply({ content: "Добавлять участников можно только в активный контракт.", flags: MessageFlags.Ephemeral });
    return;
  }

  const result = joinContract(contract.id, target.id, contract.participantLimit || 5);

  if (!result.contract) {
    await interaction.reply({ content: "Контракт не найден.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (!result.ok && result.reason === "full") {
    await interaction.reply({ content: "В этом контракте уже нет места.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (!result.ok) {
    await interaction.reply({ content: "Не получилось добавить участника в этот контракт.", flags: MessageFlags.Ephemeral });
    return;
  }

  const updatedContract = result.contract;
  const contractMessage = await getContractMessage(interaction.guild, updatedContract);
  await contractMessage?.edit({
    embeds: [contractEmbed(updatedContract)],
    components: contractButtons(updatedContract)
  }).catch(() => null);

  const replyText = result.reason === "already_joined"
    ? `${target} уже был участником контракта **${contractLabel(updatedContract)}**.`
    : `${target} добавлен в контракт **${contractLabel(updatedContract)}**. Теперь за него можно сдать скрин через \`/скрин-за-участника\`.`;

  await interaction.reply({
    content: replyText,
    flags: MessageFlags.Ephemeral
  });
}

async function startContractCooldownCommand(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эту команду могут использовать только ответственные.", flags: MessageFlags.Ephemeral });
    return;
  }

  const type = interaction.options.getString("тип", true);
  const durationMs = parseDuration(interaction.options.getString("время", true));

  if (!durationMs || durationMs < 60 * 1000) {
    await interaction.reply({ content: "Укажи время минимум 1 минуту. Примеры: `30м`, `2ч`, `1д`.", flags: MessageFlags.Ephemeral });
    return;
  }

  const endsAt = new Date(Date.now() + durationMs).toISOString();
  let cooldown = setContractCooldown(type, endsAt, interaction.user.id, interaction.channelId);

  const template = getContractTemplate(cooldown.type);
  const mentionRoleId = template?.mentionRoleId || config.contractMentionRoleId;
  const roleMention = mentionRoleId ? `<@&${mentionRoleId}>` : "";
  await interaction.reply({
    content: roleMention,
    embeds: [
      new EmbedBuilder()
        .setColor(0xf59e0b)
        .setTitle("Таймер контракта запущен")
        .setDescription(`Контракт **${type}** будет доступен <t:${Math.floor(new Date(endsAt).getTime() / 1000)}:R>.`)
        .setFooter({ text: `Запустил: ${interaction.user.tag}` })
        .setTimestamp()
    ],
    allowedMentions: mentionRoleId ? { roles: [mentionRoleId] } : { parse: [] }
  });

  const timerMessage = await interaction.fetchReply().catch(() => null);
  if (timerMessage?.id) {
    cooldown = updateContractCooldown(type, {
      channelId: interaction.channelId,
      messageId: timerMessage.id
    }) || cooldown;
  }

  scheduleContractCooldown(cooldown);
}

async function recoverReadyReports(readyClient) {
  const guild = await readyClient.guilds.fetch(config.guildId).catch(() => null);

  if (!guild) {
    return;
  }

  for (const contract of listContractsReadyForReport()) {
    await sendReadyReport(guild, contract).catch((error) => {
      console.error(`Failed to recover report for contract ${contract.id}`, error);
    });
  }

  for (const report of listAcceptedReports()) {
    await deleteReportScreenshotMessages(guild, report).catch((error) => {
      console.error(`Failed to cleanup accepted report ${report.id}`, error);
    });
  }
}

async function getContractMessage(guild, contract) {
  if (!contract.channelId || !contract.messageId) {
    return null;
  }

  const channel = await guild.channels.fetch(contract.channelId).catch(() => null);

  if (!channel?.isTextBased()) {
    return null;
  }

  return channel.messages.fetch(contract.messageId).catch(() => null);
}

async function deleteReportScreenshotMessages(guild, report) {
  const contract = getContract(report.contractId);
  const screenshots = reportScreenshots(report);

  for (const screenshot of screenshots) {
    if (!screenshot.channelId || !screenshot.messageId) {
      continue;
    }

    const channel = await guild.channels.fetch(screenshot.channelId).catch(() => null);
    if (!channel?.isTextBased()) {
      continue;
    }

    const message = await channel.messages.fetch(screenshot.messageId).catch(() => null);
    await message?.delete().catch(() => null);
  }

  if (contract) {
    await deleteReportScreenshotMessagesByScan(guild, contract, screenshots);

    for (const item of contract.cleanupMessages || []) {
      const channel = await guild.channels.fetch(item.channelId).catch(() => null);
      if (!channel?.isTextBased()) {
        continue;
      }

      const message = await channel.messages.fetch(item.messageId).catch(() => null);
      await message?.delete().catch(() => null);
    }

  }
}

async function deleteReportScreenshotMessagesByScan(guild, contract, screenshots) {
  if (!contract.channelId || !screenshots.length) {
    return;
  }

  const channel = await guild.channels.fetch(contract.channelId).catch(() => null);
  if (!channel?.isTextBased()) {
    return;
  }

  const messages = await channel.messages.fetch({ limit: 100 }).catch(() => null);
  if (!messages) {
    return;
  }

  const screenshotUsers = new Set(screenshots.map((screenshot) => screenshot.userId));
  const screenshotKeys = new Set(screenshots.map((screenshot) => imageUrlKey(screenshot.imageUrl)));

  for (const message of messages.values()) {
    if (!screenshotUsers.has(message.author.id)) {
      continue;
    }

    const messageImageUrls = [
      ...message.attachments.map((attachment) => attachment.url),
      ...message.attachments.map((attachment) => attachment.proxyURL),
      ...extractUrls(message.content)
    ].filter(Boolean);

    const hasMatchingImage = messageImageUrls.some((url) => screenshotKeys.has(imageUrlKey(url)));

    if (hasMatchingImage) {
      await message.delete().catch(() => null);
    }
  }
}

async function acceptReport(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эта кнопка доступна только ответственным.", flags: MessageFlags.Ephemeral });
    return;
  }

  const reportId = interaction.customId.slice(ids.reportAcceptPrefix.length);
  const report = getReport(reportId);

  if (!report) {
    await interaction.reply({ content: "Отчет не найден.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (report.status !== "pending_review") {
    const contract = getContract(report.contractId);

    if (contract) {
      await interaction.update({
        embeds: reportReviewEmbeds(report, contract, reportStatusText(report)),
        components: reportReviewButtons(report)
      }).catch(() => null);
    } else {
      await interaction.reply({ content: "По этому отчету уже принято решение.", flags: MessageFlags.Ephemeral });
    }
    return;
  }

  const contract = getContract(report.contractId);

  if (!contract) {
    await interaction.reply({ content: "Контракт не найден.", flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.deferUpdate();

  const updatedReport = updateReport(report.id, {
    status: "accepted",
    reviewedBy: interaction.user.id,
    reviewedAt: new Date().toISOString()
  });
  const updatedContract = updateContract(contract.id, {
    status: "reported",
    acceptedBy: interaction.user.id,
    reportedAt: new Date().toISOString()
  });

  const contractMessage = await getContractMessage(interaction.guild, updatedContract);
  await contractMessage?.delete().catch(() => null);
  await deleteReportScreenshotMessages(interaction.guild, updatedReport);

  await interaction.message.edit({
    embeds: reportReviewEmbeds(updatedReport, getContract(contract.id), "Принят"),
    components: reportReviewButtons(updatedReport)
  });
}

async function rejectReport(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эта кнопка доступна только ответственным.", flags: MessageFlags.Ephemeral });
    return;
  }

  const reportId = interaction.customId.slice(ids.reportRejectPrefix.length);
  const report = getReport(reportId);

  if (!report) {
    await interaction.reply({ content: "Отчет не найден.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (report.status !== "pending_review") {
    const contract = getContract(report.contractId);

    if (contract) {
      await interaction.update({
        embeds: reportReviewEmbeds(report, contract, reportStatusText(report)),
        components: reportReviewButtons(report)
      }).catch(() => null);
    } else {
      await interaction.reply({ content: "По этому отчету уже принято решение.", flags: MessageFlags.Ephemeral });
    }
    return;
  }

  const contract = getContract(report.contractId);

  if (!contract) {
    await interaction.reply({ content: "Контракт не найден.", flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.deferUpdate();

  const updatedReport = updateReport(report.id, {
    status: "rejected",
    reviewedBy: interaction.user.id,
    reviewedAt: new Date().toISOString()
  });
  const updatedContract = updateContract(contract.id, {
    status: "started",
    reportId: null,
    reportedBy: null,
    reportSubmissions: {}
  });

  const contractMessage = await getContractMessage(interaction.guild, updatedContract);
  await contractMessage?.edit({
    embeds: [contractEmbed(getContract(contract.id))],
    components: contractButtons(getContract(contract.id))
  }).catch(() => null);

  const sourceChannel = contract.channelId
    ? await interaction.guild.channels.fetch(contract.channelId).catch(() => null)
    : null;

  if (sourceChannel?.isTextBased()) {
    await sourceChannel.send(`Отчет по контракту **${contractLabel(contract)}** отклонен. Участникам нужно отправить скрины заново.`);
  }

  await interaction.message.edit({
    embeds: reportReviewEmbeds(updatedReport, getContract(contract.id), "Отклонен"),
    components: reportReviewButtons(updatedReport)
  });
}

async function sendStats(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эту команду может использовать только состав семьи.", flags: MessageFlags.Ephemeral });
    return;
  }

  const statsChannel = config.statsChannelId
    ? await interaction.guild.channels.fetch(config.statsChannelId).catch(() => null)
    : null;

  if (!statsChannel?.isTextBased()) {
    await interaction.reply({
      content: "Не найден канал для статистики. Укажи `STATS_CHANNEL_ID` в `.env`.",
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  const period = interaction.options.getString("период") || "all";
  const periodLabel = statPeriods[period] || statPeriods.all;
  const stats = getParticipantStats(period);
  const description = stats.length
    ? stats.map((item, index) => `${index + 1}. <@${item.userId}> - **${item.count}**`).join("\n")
    : `Пока нет контрактов с участниками ${periodLabel}.`;

  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(`Статистика контрактов ${periodLabel}`)
    .setDescription(description)
    .setFooter({ text: "Тот, кто начал контракт, тоже считается участником" })
    .setTimestamp();

  await statsChannel.send({ embeds: [embed] });
  await interaction.reply({ content: `Статистика отправлена в ${statsChannel}.`, flags: MessageFlags.Ephemeral });
}

async function sendCommandsHelp(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эту команду может использовать только состав семьи.", flags: MessageFlags.Ephemeral });
    return;
  }

  const embeds = [
    new EmbedBuilder()
    .setColor(0x8b5cf6)
    .setTitle("Команды бота")
      .setDescription("Подробная справка для ответственных. Все команды ниже доступны только тем, у кого есть нужная роль или права управления сервером.")
    .addFields(
      {
        name: "Контракты: запуск и статистика",
        value: [
          "**`/контракты-панель`**",
          "Отправляет панель запуска контрактов в текущий канал. Используй один раз в канале контрактов, чтобы игроки могли нажимать кнопки контрактов.",
          "",
          "**`/контракты-статистика период`**",
          "Отправляет статистику участия в канал статистики. Период: неделя, месяц или все время. Тот, кто начал контракт, тоже считается участником.",
          "",
          "**`/таймер-контракта тип время`**",
          "Вручную запускает таймер КД контракта. Пример времени: `30м`, `2ч`, `1д`. Когда таймер закончится, бот сообщит, что контракт снова доступен."
        ].join("\n")
      },
      {
        name: "Контракты: отчеты и ручные действия",
        value: [
          "**`/повторить-проверку контракт`**",
          "Если все скрины собраны, но отчет не ушел на проверку, команда повторно отправит отчет ответственным.",
          "",
          "**`/добавить-в-контракт контракт участник`**",
          "Вручную добавляет игрока в активный контракт. Нужно, если человек сделал контракт в игре, но не успел нажать `Присоединиться`.",
          "",
          "**`/скрин-за-участника контракт участник`**",
          "После команды отправь скрин в этот же канал. Бот засчитает этот скрин выбранному участнику."
        ].join("\n")
      }
    )
    .setFooter({ text: "Справка видна только тому, кто вызвал команду." })
    .setTimestamp(),
    new EmbedBuilder()
      .setColor(0x22c55e)
      .setTitle("Команды семьи")
      .addFields(
      {
        name: "Семья",
        value: [
          "**`/члены-семьи`**",
          "Показывает список участников с ролью TERU. Список обновляется, когда меняется роль/состав семьи.",
          "",
          "**`/день-рождения`**",
          "Показывает таблицу дней рождения семьи. Сообщение потом обновляется автоматически при изменениях в админке.",
          "",
          "**`/профиль-семьи участник`**",
          "Показывает профиль выбранного участника: статик, имя, ДР, участие в контрактах и розыгрышах.",
          "",
          "**`/топ-семьи тип период`**",
          "Показывает топ семьи. Тип: контракты или розыгрыши. Период: неделя, месяц или все время.",
          "",
          "**`/расписание`**",
          "Показывает ближайшие ивенты, активные розыгрыши и дни рождения."
        ].join("\n")
      }
    )
    .setTimestamp(),
    new EmbedBuilder()
      .setColor(0xf59e0b)
      .setTitle("Ивенты, розыгрыши и голосования")
      .addFields(
      {
        name: "Розыгрыши",
        value: [
          "**`/розыгрыш условия выигрыш время [победителей] [скрин]`**",
          "Создает розыгрыш с кнопкой `Участвовать`.",
          "Пример обычного: `/розыгрыш условия: нажать кнопку выигрыш: 100к время: 1ч победителей: 2`",
          "Если поставить `скрин: true`, участник после кнопки должен отправить скрин. Бот отправит заявку в канал проверки, а ответственные нажмут `Принять участие` или `Отклонить`.",
          "Победители выбираются только среди принятых участников."
        ].join("\n")
      },
      {
        name: "Ивенты и голосования",
        value: [
          "**`/ивент название описание время [награда] [лимит]`**",
          "Создает карточку ивента с кнопкой записи. Если указать лимит, больше людей записаться не смогут.",
          "",
          "**`/итоги-ивента ивент итоги [победитель]`**",
          "Публикует итоги ивента красивой карточкой. Можно указать победителя.",
          "",
          "**`/голосование вопрос варианты время`**",
          "Создает голосование с кнопками. Варианты пиши через запятую, от 2 до 5 вариантов. Пример: `Да, Нет, Позже`."
        ].join("\n")
      }
    )
    .setTimestamp(),
    new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle("Публикации")
      .addFields(
      {
        name: "Публикации",
        value: [
          "**`/объявление канал [время] [картинка]`**",
          "Отправляет важное объявление от имени бота с красивым оформлением. Если указать время, объявление будет отложенным.",
          "",
          "**`/сообщение канал текст [картинка]`**",
          "Отправляет обычное сообщение от имени бота без оформления объявления. Удобно для простых постов.",
          "",
          "**`/чейнджлог текст [заголовок]`**",
          "Быстро отправляет список изменений в канал чейнджлога.",
          "",
          "**`/чейнджлог-форма`**",
          "Открывает удобную форму для красивого списка изменений, чтобы не писать все одной строкой."
        ].join("\n")
      }
    )
    .setTimestamp(),
    new EmbedBuilder()
      .setColor(0xef4444)
      .setTitle("Служебные команды")
      .addFields(
      {
        name: "Служебное: управление",
        value: [
          "**`/админка`**",
          "Открывает приватную Discord-админку с кнопками: обзор, синхронизация списков, база, публикации и другие действия.",
          "",
          "**`/бот-дашборд`**",
          "Создает живой dashboard в текущем канале. Сообщение будет обновляться и показывать состояние бота.",
          "",
          "**`/роли-реакции заголовок строки [описание]`**",
          "Создает панель выдачи ролей по реакциям. В `строки` пиши каждую роль с новой строки или через `;`: `смайл @роль подпись`.",
          "Пример строк:",
          "`🎮 @GTA GTA`",
          "`🔫 @CS Counter-Strike`",
          "Когда игрок нажимает реакцию снизу, бот выдает роль. Если убирает реакцию - роль снимается.",
          "",
          "**`/игровые-роли`**",
          "Отправляет уже готовую панель игровых ролей: GTA, CS, Phasmophobia и R.E.P.O. Роли и смайлы уже зашиты, поля заполнять не нужно."
        ].join("\n")
      },
      {
        name: "Служебное: уведомления и панели",
        value: [
          "**`/техработы [канал] [текст]`**",
          "Сообщает о начале техработ. Канал и текст можно не указывать, тогда бот возьмет текущий канал и стандартный текст.",
          "",
          "**`/техработы-готово [канал] [текст]`**",
          "Сообщает, что техработы завершены.",
          "",
          "**`/заявки-панель`**",
          "Отправляет панель заявок в семью, если вы решите снова ее использовать."
        ].join("\n")
      }
    )
    .setTimestamp()
  ];

  await interaction.reply({ embeds, flags: MessageFlags.Ephemeral });
}

async function sendMaintenanceCommand(interaction, done = false) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эту команду может использовать только состав семьи.", flags: MessageFlags.Ephemeral });
    return;
  }

  const channel = interaction.options.getChannel("канал") || interaction.channel;
  const text = interaction.options.getString("текст")?.trim();

  if (!channel?.isTextBased()) {
    await interaction.reply({ content: "Выбери текстовый канал.", flags: MessageFlags.Ephemeral });
    return;
  }

  const embed = new EmbedBuilder()
    .setColor(done ? 0x2ecc71 : 0xf59e0b)
    .setTitle(done ? "Техработы завершены" : "Техработы")
    .setDescription(text || (done
      ? "Работы завершены. Система снова доступна."
      : "Сейчас идут технические работы. Возможны временные задержки или недоступность функций."))
    .setFooter({ text: `Опубликовал: ${interaction.user.tag}` })
    .setTimestamp();

  await channel.send({ embeds: [embed] });
  await interaction.reply({ content: `Сообщение отправлено в ${channel}.`, flags: MessageFlags.Ephemeral });
}

async function sendBotPlainMessageCommand(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эту команду может использовать только состав семьи.", flags: MessageFlags.Ephemeral });
    return;
  }

  const channel = interaction.options.getChannel("канал", true);
  const text = interaction.options.getString("текст", true).trim();
  const image = interaction.options.getAttachment("картинка");

  if (!channel?.isTextBased()) {
    await interaction.reply({ content: "Выбери текстовый канал, куда бот сможет отправить сообщение.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (!text) {
    await interaction.reply({ content: "Текст сообщения не должен быть пустым.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (image && image.contentType && !image.contentType.startsWith("image/")) {
    await interaction.reply({ content: "К сообщению можно прикрепить только картинку.", flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  try {
    await channel.send({
      content: text,
      files: image ? [{ attachment: image.url, name: image.name || "image.png" }] : [],
      allowedMentions: { parse: ["users", "roles"] }
    });

    void sendSystemLog("info", "Сообщение отправлено от имени бота", `${interaction.user.tag} отправил сообщение в ${channel}.`, [
      { name: "Канал", value: `${channel}`, inline: true },
      { name: "Картинка", value: image ? "Да" : "Нет", inline: true }
    ]);

    await interaction.editReply(`Сообщение отправлено в ${channel}.`);
  } catch (error) {
    await interaction.editReply(`Не получилось отправить сообщение в ${channel}: ${error.message}`);
  }
}

async function openAnnouncementModal(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эту команду может использовать только состав семьи.", flags: MessageFlags.Ephemeral });
    return;
  }

  const channel = interaction.options.getChannel("канал", true);
  const durationText = interaction.options.getString("время");
  const image = interaction.options.getAttachment("картинка");
  const delay = durationText ? parseDuration(durationText) : null;

  if (!channel?.isTextBased()) {
    await interaction.reply({ content: "Выбери текстовый канал, куда бот сможет отправить объявление.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (durationText && !delay) {
    await interaction.reply({ content: "Не понял время. Примеры: `10м`, `2ч`, `1д`.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (image && image.contentType && !image.contentType.startsWith("image/")) {
    await interaction.reply({ content: "Файл для объявления должен быть картинкой.", flags: MessageFlags.Ephemeral });
    return;
  }

  const draftId = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  announcementDrafts.set(draftId, {
    id: draftId,
    guildId: interaction.guildId,
    channelId: channel.id,
    creatorId: interaction.user.id,
    imageUrl: image?.url || "",
    imageName: image?.name || "",
    scheduledAt: delay ? new Date(Date.now() + delay).toISOString() : null
  });

  await interaction.showModal(announcementModal(draftId));
}

function announcementEmbed(draft, footer = "") {
  const embed = new EmbedBuilder()
    .setColor(0x9b59b6)
    .setTitle(draft.title)
    .setDescription(draft.text)
    .setFooter({ text: footer || "AMATERU FAMILY" })
    .setTimestamp();

  return embed.setImage(draft.imageUrl || "attachment://announcement.png");
}

async function announcementPayload(draft, footer = "") {
  const files = [];
  const image = draft.imageUrl
    ? null
    : await generateAnnouncementImage({
      title: draft.title,
      subtitle: draft.scheduledAt ? `Будет отправлено ${new Date(draft.scheduledAt).toLocaleString("ru-RU")}` : "AMATERU FAMILY"
    }).catch(() => null);

  if (image) {
    files.push(new AttachmentBuilder(image, { name: "announcement.png" }));
  }

  const embed = announcementEmbed(draft, footer);
  if (!image && !draft.imageUrl) {
    embed.setImage(null);
  }

  return {
    content: draft.mentions || null,
    embeds: [embed],
    files,
    allowedMentions: { parse: ["users", "roles"] }
  };
}

async function publishAnnouncement(draft) {
  const guild = await client.guilds.fetch(draft.guildId || config.guildId).catch(() => null);
  const channel = guild
    ? await guild.channels.fetch(draft.channelId).catch(() => null)
    : await client.channels.fetch(draft.channelId).catch(() => null);

  if (!channel?.isTextBased()) {
    throw new Error("Канал объявления не найден или бот не имеет доступа.");
  }

  return channel.send(await announcementPayload(draft, `Опубликовал: ${draft.creatorTag || draft.creatorId || "ответственный"}`));
}

async function handleAnnouncementSubmit(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эту форму может отправлять только состав семьи.", flags: MessageFlags.Ephemeral });
    return;
  }

  const draftId = interaction.customId.slice(ids.announcementSubmitPrefix.length);
  const draft = announcementDrafts.get(draftId);

  if (!draft) {
    await interaction.reply({ content: "Черновик объявления устарел. Создай объявление заново.", flags: MessageFlags.Ephemeral });
    return;
  }

  draft.title = interaction.fields.getTextInputValue("title").trim();
  draft.mentions = interaction.fields.getTextInputValue("mentions").trim();
  draft.text = interaction.fields.getTextInputValue("text").trim();
  draft.creatorTag = interaction.user.tag;
  announcementDrafts.set(draftId, draft);

  const channel = await interaction.guild.channels.fetch(draft.channelId).catch(() => null);
  const sendLabel = draft.scheduledAt ? "Запланировать" : "Отправить";
  const info = draft.scheduledAt
    ? `Превью объявления для ${channel || "выбранного канала"}. Отправка <t:${Math.floor(new Date(draft.scheduledAt).getTime() / 1000)}:R>.`
    : `Превью объявления для ${channel || "выбранного канала"}.`;

  await interaction.reply({
    content: info,
    ...(await announcementPayload(draft, "Превью объявления")),
    components: [
      new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`${ids.announcementSendPrefix}${draftId}`).setLabel(sendLabel).setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(`${ids.announcementEditPrefix}${draftId}`).setLabel("Изменить").setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId(`${ids.announcementCancelPrefix}${draftId}`).setLabel("Отмена").setStyle(ButtonStyle.Danger)
      )
    ],
    flags: MessageFlags.Ephemeral
  });
}

async function handleAnnouncementSend(interaction) {
  const draftId = interaction.customId.slice(ids.announcementSendPrefix.length);
  const draft = announcementDrafts.get(draftId);

  if (!draft) {
    await interaction.update({ content: "Черновик объявления устарел.", embeds: [], components: [] });
    return;
  }

  if (draft.scheduledAt && new Date(draft.scheduledAt).getTime() > Date.now()) {
    const scheduled = createScheduledAnnouncement({
      guildId: draft.guildId,
      channelId: draft.channelId,
      creatorId: draft.creatorId,
      title: draft.title,
      text: draft.text,
      mentions: draft.mentions,
      imageUrl: draft.imageUrl || "",
      sendAt: draft.scheduledAt
    });
    scheduleAnnouncement(scheduled);
    announcementDrafts.delete(draftId);
    await interaction.update({
      content: `Объявление запланировано на <t:${Math.floor(new Date(draft.scheduledAt).getTime() / 1000)}:f>.`,
      embeds: [],
      components: []
    });
    return;
  }

  await publishAnnouncement(draft);
  announcementDrafts.delete(draftId);
  await interaction.update({ content: "Объявление отправлено.", embeds: [], components: [] });
}

async function handleAnnouncementEdit(interaction) {
  const draftId = interaction.customId.slice(ids.announcementEditPrefix.length);
  const draft = announcementDrafts.get(draftId);

  if (!draft) {
    await interaction.reply({ content: "Черновик объявления устарел.", flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.showModal(announcementModal(draftId, draft));
}

async function handleAnnouncementCancel(interaction) {
  const draftId = interaction.customId.slice(ids.announcementCancelPrefix.length);
  announcementDrafts.delete(draftId);
  await interaction.update({ content: "Объявление отменено.", embeds: [], components: [] });
}

async function sendScheduledAnnouncement(announcement) {
  if (announcement.status !== "scheduled") {
    return;
  }

  await publishAnnouncement({
    ...announcement,
    scheduledAt: announcement.sendAt,
    creatorTag: announcement.creatorId
  });
  updateScheduledAnnouncement(announcement.id, {
    status: "sent",
    sentAt: new Date().toISOString()
  });
  await sendSystemLog("success", "Отложенное объявление отправлено", `Объявление #${announcement.id} успешно опубликовано.`, [
    { name: "Канал", value: `<#${announcement.channelId}>`, inline: true }
  ]);
}

function scheduleAnnouncement(announcement) {
  if (announcement.status !== "scheduled") {
    return;
  }

  const delay = new Date(announcement.sendAt).getTime() - Date.now();
  if (delay <= 0) {
    sendScheduledAnnouncement(announcement).catch((error) => {
      console.error("Failed to send scheduled announcement:", error);
      updateScheduledAnnouncement(announcement.id, { status: "failed", error: error.message });
      void sendSystemLog("error", "Не удалось отправить отложенное объявление", error.message, [
        { name: "Объявление", value: `#${announcement.id}`, inline: true }
      ]);
    });
    return;
  }

  setTimeout(() => {
    sendScheduledAnnouncement(announcement).catch((error) => {
      console.error("Failed to send scheduled announcement:", error);
      updateScheduledAnnouncement(announcement.id, { status: "failed", error: error.message });
      void sendSystemLog("error", "Не удалось отправить отложенное объявление", error.message, [
        { name: "Объявление", value: `#${announcement.id}`, inline: true }
      ]);
    });
  }, Math.min(delay, 2_147_483_647));
}

function recoverScheduledAnnouncements() {
  for (const announcement of listScheduledAnnouncements().filter((item) => item.status === "scheduled")) {
    scheduleAnnouncement(announcement);
  }
}

async function findChangelogChannel(interaction) {
  const channelId = config.getChangelogChannelId();

  if (!channelId) {
    return {
      channel: null,
      reason: "Бот не видит `CHANGELOG_CHANNEL_ID`. Проверь настройки админки или `.env`."
    };
  }

  let guildError = "";
  let channel = await interaction.guild.channels.fetch(channelId).catch((error) => {
    guildError = error.message;
    return null;
  });

  let directError = "";
  if (!channel) {
    channel = await client.channels.fetch(channelId).catch((error) => {
      directError = error.message;
      return null;
    });
  }

  if (!channel) {
    return {
      channel: null,
      reason: `Бот прочитал ID \`${channelId}\`, но не смог найти канал. Проверь, что канал на этом сервере и бот имеет к нему доступ.${guildError ? ` Ошибка сервера: ${guildError}.` : ""}${directError ? ` Ошибка API: ${directError}.` : ""}`
    };
  }

  if (channel.guildId && channel.guildId !== interaction.guildId) {
    return {
      channel: null,
      reason: `Бот нашел канал \`${channelId}\`, но он не относится к этому серверу.`
    };
  }

  if (!channel.isTextBased()) {
    return {
      channel: null,
      reason: `Канал \`${channelId}\` найден, но он не текстовый. Выбери обычный текстовый канал.`
    };
  }

  return { channel, reason: "" };
}

function normalizeChangelogText(text) {
  return String(text || "")
    .replace(/\r/g, "")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/\*\*/g, "")
    .replace(/[•●]/g, "•")
    .trim();
}

function changelogEmbeds(title, text, authorTag) {
  const lines = normalizeChangelogText(text).split("\n").map((line) => line.trim()).filter(Boolean);
  const sections = [];
  let current = { name: "Изменения", lines: [] };

  for (const line of lines) {
    const clean = line.replace(/^[-•]\s*/, "").trim();
    const isHeader = !line.startsWith("•") && !line.startsWith("-") && clean.length <= 40 && !clean.endsWith(".");

    if (isHeader && current.lines.length) {
      sections.push(current);
      current = { name: clean, lines: [] };
      continue;
    }

    if (isHeader && !current.lines.length && current.name === "Изменения") {
      current.name = clean;
      continue;
    }

    current.lines.push(line.startsWith("•") || line.startsWith("-") ? line : `• ${line}`);
  }

  if (current.lines.length) {
    sections.push(current);
  }

  const embed = new EmbedBuilder()
    .setColor(0x8b5cf6)
    .setTitle(title || "Обновление бота")
    .setFooter({ text: `Опубликовал: ${authorTag}` })
    .setTimestamp();

  if (!sections.length) {
    embed.setDescription(normalizeChangelogText(text).slice(0, 4000) || "Изменения не указаны.");
    return [embed];
  }

  for (const section of sections.slice(0, 12)) {
    embed.addFields({
      name: section.name.slice(0, 256),
      value: section.lines.join("\n").slice(0, 1024)
    });
  }

  return [embed];
}

async function publishChangelog(interaction, title, text) {
  const { channel: changelogChannel, reason } = await findChangelogChannel(interaction);

  if (!changelogChannel) {
    await interaction.reply({
      content: reason,
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  const changelogMentionRoleId = config.getChangelogMentionRoleId();
  await changelogChannel.send({
    content: changelogMentionRoleId ? `<@&${changelogMentionRoleId}>` : "",
    embeds: changelogEmbeds(title, text, interaction.user.tag),
    allowedMentions: changelogMentionRoleId ? { roles: [changelogMentionRoleId] } : { parse: [] }
  });

  await interaction.reply({ content: `Список изменений отправлен в ${changelogChannel}.`, flags: MessageFlags.Ephemeral });
}

async function sendChangelog(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эту команду может использовать только состав семьи.", flags: MessageFlags.Ephemeral });
    return;
  }

  const title = interaction.options.getString("заголовок") || "Обновление бота";
  const text = interaction.options.getString("текст", true);
  await publishChangelog(interaction, title, text);
}

async function handleChangelogModalSubmit(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эту форму может использовать только состав семьи.", flags: MessageFlags.Ephemeral });
    return;
  }

  await publishChangelog(
    interaction,
    interaction.fields.getTextInputValue("title").trim(),
    interaction.fields.getTextInputValue("text").trim()
  );
}

function normalizeDiscordUserIdInput(value) {
  const text = String(value || "").trim();
  const mention = text.match(/^<@!?(\d{16,25})>$/);
  if (mention) {
    return mention[1];
  }

  const id = text.match(/\d{16,25}/);
  return id ? id[0] : "";
}

async function handleFamilyProfileModalSubmit(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эту форму может использовать только состав семьи.", flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const customUserId = interaction.customId.startsWith(ids.adminFamilyProfileSubmitPrefix)
    ? interaction.customId.slice(ids.adminFamilyProfileSubmitPrefix.length)
    : "";
  const userId = normalizeDiscordUserIdInput(customUserId)
    || normalizeDiscordUserIdInput(interaction.fields.getTextInputValue("userId"));
  if (!userId) {
    await interaction.editReply("Не смог понять Discord ID. Вставь ID участника или упоминание.");
    return;
  }

  const currentStaticIds = getFamilyMemberStaticIds();
  const currentDisplayNames = getFamilyMemberDisplayNames();
  const displayNameInput = interaction.fields.getTextInputValue("displayName").trim();
  const staticIdInput = interaction.fields.getTextInputValue("staticId").trim();
  const birthdayNameInput = interaction.fields.getTextInputValue("birthdayName").trim();
  const birthdayDateInput = interaction.fields.getTextInputValue("birthdayDate").trim();
  const existingBirthday = listBirthdays().find((birthday) => birthday.userId === userId) || null;

  if (birthdayDateInput) {
    const dateMatch = birthdayDateInput.match(/^(\d{1,2})[.\-/](\d{1,2})$/);
    const day = dateMatch ? Number(dateMatch[1]) : 0;
    const month = dateMatch ? Number(dateMatch[2]) : 0;
    if (!dateMatch || day < 1 || day > 31 || month < 1 || month > 12) {
      await interaction.editReply("Дата ДР не сохранилась: укажи формат `25.09`.");
      return;
    }
  }

  const savedMeta = setFamilyMemberMeta(userId, {
    displayName: displayNameInput || currentDisplayNames[userId] || "",
    staticId: staticIdInput || currentStaticIds[userId] || ""
  });

  let savedBirthday = null;
  if (birthdayNameInput || birthdayDateInput) {
    savedBirthday = setBirthday(userId, {
      displayName: birthdayNameInput || displayNameInput || existingBirthday?.displayName || currentDisplayNames[userId] || "",
      date: birthdayDateInput || existingBirthday?.date || ""
    });

    if (birthdayDateInput && !savedBirthday?.date) {
      await interaction.editReply("Дата ДР не сохранилась: укажи формат `25.09`.");
      return;
    }
  }

  await refreshFamilyMemberMessages(interaction.guild).catch(() => null);
  await refreshBirthdayMessages(interaction.guild).catch(() => null);
  await updateDiscordDashboard("online").catch(() => null);

  void sendSystemLog("info", "Профиль семьи изменен через Discord-админку", `${interaction.user.tag} обновил данные <@${userId}>.`, [
    { name: "Discord ID", value: userId, inline: true },
    { name: "Статик", value: savedMeta?.staticId || "не указан", inline: true },
    { name: "Ник", value: savedMeta?.displayName || "не указан", inline: true },
    { name: "ДР", value: savedBirthday?.date ? birthdayDateText(savedBirthday.date) : existingBirthday?.date ? birthdayDateText(existingBirthday.date) : "не менялся", inline: true }
  ]);

  const lines = [
    `Данные <@${userId}> сохранены.`,
    `Ник: **${savedMeta?.displayName || "не указан"}**`,
    `Статик: **${savedMeta?.staticId || "не указан"}**`
  ];

  if (savedBirthday) {
    lines.push(`День рождения: **${birthdayDateText(savedBirthday.date) || "без даты"}**`);
  }

  await interaction.editReply({
    content: lines.join("\n"),
    allowedMentions: { users: [userId], roles: [], parse: [] },
    components: [
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`${ids.adminFamilyEditPrefix}${userId}`)
          .setLabel("Изменить этого же")
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId(ids.adminFamilyData)
          .setLabel("Назад к списку")
          .setStyle(ButtonStyle.Secondary)
      )
    ]
  });
}

function shortDateTime(value) {
  if (!value) {
    return "нет данных";
  }

  const time = Math.floor(new Date(value).getTime() / 1000);
  return Number.isFinite(time) ? `<t:${time}:d>` : "нет данных";
}

function familyProfileButtons(userId, active = "main") {
  const items = [
    ["main", "Данные"],
    ["contracts", "Контракты"],
    ["giveaways", "Розыгрыши"]
  ];

  return [
    new ActionRowBuilder().addComponents(
      ...items.map(([mode, label]) =>
        new ButtonBuilder()
          .setCustomId(`${ids.profilePrefix}${userId}:${mode}`)
          .setLabel(label)
          .setStyle(active === mode ? ButtonStyle.Primary : ButtonStyle.Secondary)
      )
    )
  ];
}

async function familyProfilePayload(guild, user, mode = "main") {
  const member = await guild.members.fetch(user.id).catch(() => null);
  const profile = getFamilyProfile(user.id);
  const birthday = profile.birthday?.date ? birthdayDateText(profile.birthday.date) : "не указан";
  const displayName = profile.displayName || member?.displayName || user.username;
  const staticId = profile.staticId || "не указан";

  const embed = new EmbedBuilder()
    .setColor(member?.displayColor || 0x9b59b6)
    .setTitle(`Профиль семьи: ${displayName}`)
    .setThumbnail(user.displayAvatarURL({ size: 128 }))
    .setTimestamp();

  if (mode === "contracts") {
    embed.addFields(
      { name: "Участий", value: String(profile.contractsParticipated), inline: true },
      { name: "Начинал", value: String(profile.contractsStarted), inline: true },
      { name: "Принятых отчетов", value: String(profile.acceptedReports), inline: true },
      { name: "Последний контракт", value: shortDateTime(profile.lastContractAt), inline: true }
    );
  } else if (mode === "giveaways") {
    embed.addFields(
      { name: "Участий в розыгрышах", value: String(profile.giveawayParticipated), inline: true },
      { name: "Побед", value: String(profile.giveawayWins), inline: true }
    );
  } else {
    embed.addFields(
      { name: "Участник", value: `${user}`, inline: true },
      { name: "Статический ID", value: staticId, inline: true },
      { name: "День рождения", value: birthday, inline: true }
    );
  }

  return { embeds: [embed], components: familyProfileButtons(user.id, mode) };
}

async function sendFamilyProfile(interaction) {
  const user = interaction.options.getUser("участник", true);
  await interaction.reply(await familyProfilePayload(interaction.guild, user, "main"));
}

async function changeFamilyProfilePage(interaction) {
  await interaction.deferUpdate();

  const [userId, mode] = interaction.customId.slice(ids.profilePrefix.length).split(":");
  const user = await client.users.fetch(userId).catch(() => null);

  if (!user) {
    await interaction.editReply({ content: "Участник не найден.", flags: MessageFlags.Ephemeral });
    return;
  }

  const payload = await familyProfilePayload(interaction.guild, user, mode || "main");
  await interaction.editReply(payload);
}

async function familyTopPayload(embed, title, subtitle) {
  embed.setImage("attachment://family-top.png");

  try {
    const image = await generateFamilyTopImage({ title, subtitle });
    return {
      embeds: [embed],
      attachments: [],
      files: [new AttachmentBuilder(image, { name: "family-top.png" })]
    };
  } catch (error) {
    console.error("Failed to generate family top image", error);
    embed.setImage(null);
    return { embeds: [embed] };
  }
}

async function sendFamilyTop(interaction) {
  const type = interaction.options.getString("тип", true);
  const period = interaction.options.getString("период", true);
  const periodLabel = statPeriods[period] || statPeriods.all;

  if (type === "giveaways") {
    const stats = getGiveawayStats(period).slice(0, 10);
    const description = stats.length
      ? stats.map((item, index) => `${index + 1}. <@${item.userId}> - побед: **${item.wins}**, участий: **${item.participated}**`).join("\n")
      : `Пока нет данных по розыгрышам ${periodLabel}.`;

    const embed = new EmbedBuilder()
      .setColor(0xf1c40f)
      .setTitle(`Топ розыгрышей ${periodLabel}`)
      .setDescription(description)
      .setFooter({ text: "Сначала идут победы, затем количество участий" })
      .setTimestamp();

    await interaction.reply(await familyTopPayload(embed, `Топ розыгрышей`, periodLabel));
    return;
  }

  const stats = getParticipantStats(period).slice(0, 10);
  const description = stats.length
    ? stats.map((item, index) => `${index + 1}. <@${item.userId}> - **${item.count}**`).join("\n")
    : `Пока нет данных по контрактам ${periodLabel}.`;

  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(`Топ контрактов ${periodLabel}`)
    .setDescription(description)
    .setFooter({ text: "Тот, кто начал контракт, тоже считается участником" })
    .setTimestamp();

  await interaction.reply(await familyTopPayload(embed, "Топ контрактов", periodLabel));
}

function chunkArray(items, size) {
  const chunks = [];

  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }

  return chunks;
}

const familyMembersPageSize = 15;
// Last known members with the TERU role. GuildMemberRemove may arrive with an incomplete
// role cache, so we keep a snapshot while the bot is online.
const knownTeruMemberIds = new Set();

async function getFamilyMembersData(guild) {
  const role = await guild.roles.fetch(config.teruRoleId).catch(() => null);
  if (!role) {
    return null;
  }

  await guild.members.fetch().catch(() => null);

  const members = [...role.members.values()]
    .filter((member) => !member.user.bot)
    .sort((left, right) => left.displayName.localeCompare(right.displayName, "ru"));

  // Keep the latest known TERU membership so a subsequent GuildMemberRemove
  // event can still be recognized even when Discord no longer provides the
  // departed member's complete role cache.
  for (const memberId of [...knownTeruMemberIds]) {
    if (memberId.startsWith(`${guild.id}:`)) {
      knownTeruMemberIds.delete(memberId);
    }
  }
  for (const member of members) {
    knownTeruMemberIds.add(`${guild.id}:${member.id}`);
  }

  return { role, members };
}

async function getSiteFamilyMembers(guild) {
  const data = await getFamilyMembersData(guild);
  if (!data) {
    return [];
  }

  const staticIds = getFamilyMemberStaticIds();
  const displayNames = getFamilyMemberDisplayNames();

  return data.members
    .map((member) => {
      const name = String(displayNames[member.id] || member.displayName || member.user.username || "").trim();
      return {
        discordId: member.id,
        name,
        staticId: String(staticIds[member.id] || "").trim()
      };
    })
    .filter((member) => /\bAmateru$/i.test(member.name))
    .sort((left, right) => left.name.localeCompare(right.name, "ru"));
}

function discordInviteCode(inviteUrl) {
  const value = String(inviteUrl || "").trim();
  const match = value.match(/(?:discord\.gg\/|discord(?:app)?\.com\/invite\/)([\w-]+)/i);
  return match ? match[1] : value.replace(/^https?:\/\//i, "").replace(/^\/+|\/+$/g, "");
}

async function getSiteDiscordStats(readyClient) {
  const guild = readyClient.guilds.cache.get(config.guildId)
    || await readyClient.guilds.fetch(config.guildId).catch(() => null);
  const familyMembers = guild ? await getSiteFamilyMembers(guild) : [];
  const inviteCode = discordInviteCode(config.discordInviteUrl);
  const invite = inviteCode
    ? await readyClient.fetchInvite(inviteCode, { withCounts: true }).catch(() => null)
    : null;

  return {
    ok: true,
    guildId: guild?.id || config.guildId,
    guildName: guild?.name || invite?.guild?.name || "AMATERU",
    memberCount: invite?.approximateMemberCount || guild?.memberCount || null,
    onlineCount: invite?.approximatePresenceCount || null,
    amateruCount: familyMembers.length,
    inviteUrl: config.discordInviteUrl,
    updatedAt: new Date().toISOString()
  };
}

async function familyMembersImagePayload(embed, count) {
  embed.setImage("attachment://family-members.png");

  try {
    const image = await generateFamilyMembersImage({ count });
    return {
      embeds: [embed],
      attachments: [],
      files: [new AttachmentBuilder(image, { name: "family-members.png" })]
    };
  } catch (error) {
    console.error("Failed to generate family members image", error);
    embed.setImage(null);
    return { embeds: [embed] };
  }
}

async function familyMembersMessagePayload(data, page = 0) {
  const { role, members } = data;
  const staticIds = getFamilyMemberStaticIds();
  const displayNames = getFamilyMemberDisplayNames();
  const totalPages = Math.max(1, Math.ceil(members.length / familyMembersPageSize));
  const currentPage = Math.min(Math.max(page, 0), totalPages - 1);
  const start = currentPage * familyMembersPageSize;
  const pageMembers = members.slice(start, start + familyMembersPageSize);

  if (!members.length) {
    const embed = new EmbedBuilder()
      .setColor(role.color || 0x9b59b6)
      .setTitle("Члены семьи")
      .setDescription(`С ролью ${role} пока нет участников.`)
      .setFooter({ text: `Роль: ${role.name} • Всего участников: 0` })
      .setTimestamp();

    return {
      ...(await familyMembersImagePayload(embed, 0)),
      components: []
    };
  }

  const rows = pageMembers.map((member, index) => {
    const staticId = staticIds[member.id] ? ` — ID: **${staticIds[member.id]}**` : "";
    const tableName = displayNames[member.id] || member.displayName;
    return `**${start + index + 1}.** ${member} — ${tableName}${staticId}`;
  });

  const embed = new EmbedBuilder()
    .setColor(role.color || 0x9b59b6)
    .setTitle("Члены семьи")
    .setDescription(rows.join("\n"))
    .setFooter({ text: `Роль: ${role.name} • Участников: ${members.length} • Страница ${currentPage + 1}/${totalPages}` })
    .setTimestamp();

  const components = totalPages > 1
    ? [
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`${ids.familyMembersPrevPrefix}${currentPage}`)
          .setLabel("Назад")
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(currentPage === 0),
        new ButtonBuilder()
          .setCustomId(`${ids.familyMembersNextPrefix}${currentPage}`)
          .setLabel("Вперед")
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(currentPage >= totalPages - 1)
      )
    ]
    : [];

  return {
    ...(await familyMembersImagePayload(embed, members.length)),
    components
  };
}

async function refreshFamilyMemberMessages(guild) {
  if (!config.teruRoleId) {
    return;
  }

  const data = await getFamilyMembersData(guild);
  if (!data) {
    return;
  }

  const payload = await familyMembersMessagePayload(data, 0);

  for (const savedMessage of listFamilyMemberMessages(guild.id)) {
    const channel = await guild.channels.fetch(savedMessage.channelId).catch(() => null);
    if (!channel?.isTextBased()) {
      removeFamilyMemberMessage(savedMessage.guildId, savedMessage.channelId, savedMessage.messageId);
      continue;
    }

    const message = await channel.messages.fetch(savedMessage.messageId).catch(() => null);
    if (!message) {
      removeFamilyMemberMessage(savedMessage.guildId, savedMessage.channelId, savedMessage.messageId);
      continue;
    }

    await message.edit(payload).catch(() => null);
  }
}

async function syncBirthdayMembersFromGuild(guild) {
  if (!config.teruRoleId) {
    return;
  }

  const data = await getFamilyMembersData(guild);
  if (!data) {
    return;
  }

  syncBirthdayMembers(data.members.map((member) => ({
    userId: member.id,
    displayName: member.displayName
  })));
}

function renderFamilyWelcomeMessage(template, member, settings) {
  const birthdaysChannel = settings.birthdaysChannelId ? `<#${settings.birthdaysChannelId}>` : "указанном канале";

  return String(template || "")
    .replaceAll("{user}", `${member}`)
    .replaceAll("{name}", member.displayName || member.user.username)
    .replaceAll("{birthdaysChannel}", birthdaysChannel);
}

async function sendFamilyWelcomeMessage(member) {
  const settings = getFamilyWelcomeSettings();
  if (!settings.channelId) {
    return;
  }

  const channel = await member.guild.channels.fetch(settings.channelId).catch(() => null);
  if (!channel?.isTextBased()) {
    console.warn(`Family welcome channel not found: ${settings.channelId}`);
    reportBotProblem("warn", "Канал приветствия TERU не найден", `Бот не смог найти канал ${settings.channelId}.`, [
      { name: "Пользователь", value: `${member.user.tag} (${member.id})`, inline: false }
    ]);
    return;
  }

  const description = renderFamilyWelcomeMessage(settings.messageTemplate, member, settings);
  const embed = new EmbedBuilder()
    .setColor(0x9b59b6)
    .setTitle("Добро пожаловать в семью")
    .setDescription(description)
    .setTimestamp();

  await channel.send({
    embeds: [embed],
    allowedMentions: { users: [member.id], roles: [], parse: [] }
  }).catch((error) => {
    console.error(`Failed to send family welcome message for ${member.id}`, error);
    reportBotError("Не удалось отправить приветствие TERU в канал", error, [
      { name: "Пользователь", value: `${member.user.tag} (${member.id})`, inline: false },
      { name: "Канал", value: `<#${channel.id}>`, inline: false }
    ]);
  });
}

async function sendFamilyWelcomeDm(member) {
  const embed = new EmbedBuilder()
    .setColor(0x9b59b6)
    .setTitle("Ник на сервере")
    .setDescription(
      [
        `Добро пожаловать в семью, ${member}!`,
        "",
        "Поставь ник по форме:",
        "`Имя в игре | Реальное имя`",
        "",
        "Пример:",
        "`Yuu | Алексей`"
      ].join("\n")
    )
    .setTimestamp();

  await member.send({
    embeds: [embed],
    allowedMentions: { users: [member.id], roles: [], parse: [] }
  }).catch((error) => {
    console.warn(`Failed to send family welcome DM for ${member.id}: ${error.message}`);
    reportBotProblem("warn", "Не удалось отправить ЛС с просьбой сменить ник", error.message, [
      { name: "Пользователь", value: `${member.user.tag} (${member.id})`, inline: false }
    ]);
  });
}

async function getFamilyLeaveNotificationChannel(guild) {
  const channelIds = [
    config.familyLeaveChannelId,
    config.statsChannelId,
    config.logChannelId,
    config.applicationChannelId,
    config.reportReviewChannelId
  ].filter(Boolean);

  for (const channelId of [...new Set(channelIds)]) {
    const channel = await guild.channels.fetch(channelId).catch(() => null);
    if (channel?.isTextBased()) {
      return channel;
    }
  }

  return guild.systemChannel?.isTextBased() ? guild.systemChannel : null;
}

async function handleFamilyRoleRemoved(member) {
  if (!config.teruRoleId) {
    return;
  }

  const staticIds = getFamilyMemberStaticIds();
  const displayNames = getFamilyMemberDisplayNames();
  const savedMeta = removeFamilyMemberMeta(member.id);
  removeBirthday(member.id);
  knownTeruMemberIds.delete(`${member.guild.id}:${member.id}`);

  const channel = await getFamilyLeaveNotificationChannel(member.guild);
  const notifyRoleId = config.familyLeaveNotifyRoleId;
  const manualName = savedMeta.displayName || displayNames[member.id] || "Не указан";
  const staticId = savedMeta.staticId || staticIds[member.id] || "Не указан";

  if (channel) {
    const embed = new EmbedBuilder()
      .setColor(0xe67e22)
      .setTitle("Участник исключён из семьи")
      .setDescription(`${member.user} был исключён из семьи. Роль Teru снята.`)
      .addFields(
        { name: "Discord тег", value: member.user.tag || member.user.username, inline: true },
        { name: "Серверный ник", value: member.displayName || member.user.username, inline: true },
        { name: "Ник в таблице", value: manualName, inline: true },
        { name: "Статик", value: staticId, inline: true },
        { name: "Discord ID", value: member.id, inline: true },
        { name: "База", value: savedMeta.removed ? "Ручной ник и статик удалены из базы." : "Ручных данных в базе не было." }
      )
      .setTimestamp();

    await channel.send({
      content: notifyRoleId ? `<@&${notifyRoleId}>` : "",
      embeds: [embed],
      allowedMentions: notifyRoleId ? { roles: [notifyRoleId] } : { parse: [] }
    }).catch((error) => {
      console.error(`Failed to send family role removal notification for ${member.id}`, error);
    });
  }

  await refreshFamilyMemberMessages(member.guild);
  await refreshBirthdayMessages(member.guild);
}

async function handleFamilyMemberLeave(member) {
  if (!config.teruRoleId) {
    return;
  }

  const staticIds = getFamilyMemberStaticIds();
  const displayNames = getFamilyMemberDisplayNames();
  const hadTeruRole = member.roles.cache.has(config.teruRoleId);
  const wasKnownTeruMember = knownTeruMemberIds.has(`${member.guild.id}:${member.id}`);
  const hadSavedMeta = Boolean(staticIds[member.id] || displayNames[member.id]);

  // On GuildMemberRemove Discord.js can provide a member with an incomplete
  // role cache. Use the last known TERU snapshot as a fallback.
  if (!hadTeruRole && !wasKnownTeruMember && !hadSavedMeta) {
    return;
  }

  knownTeruMemberIds.delete(`${member.guild.id}:${member.id}`);

  const savedMeta = removeFamilyMemberMeta(member.id);
  removeBirthday(member.id);
  const channel = await getFamilyLeaveNotificationChannel(member.guild);
  const notifyRoleId = config.familyLeaveNotifyRoleId;
  const manualName = savedMeta.displayName || displayNames[member.id] || "Не указан";
  const staticId = savedMeta.staticId || staticIds[member.id] || "Не указан";

  if (channel) {
    const embed = new EmbedBuilder()
      .setColor(0xe74c3c)
      .setTitle("Участник вышел из семьи")
      .setDescription(`${member.user} вышел с сервера и будет удален из таблицы семьи.`)
      .addFields(
        { name: "Discord тег", value: member.user.tag || member.user.username, inline: true },
        { name: "Серверный ник", value: member.displayName || member.user.username, inline: true },
        { name: "Ник в таблице", value: manualName, inline: true },
        { name: "Статик", value: staticId, inline: true },
        { name: "Discord ID", value: member.id, inline: true },
        { name: "База", value: savedMeta.removed ? "Ручной ник и статик удалены из базы." : "Ручных данных в базе не было." }
      )
      .setTimestamp();

    await channel.send({
      content: notifyRoleId ? `<@&${notifyRoleId}>` : "",
      embeds: [embed],
      allowedMentions: notifyRoleId ? { roles: [notifyRoleId] } : { parse: [] }
    }).catch((error) => {
      console.error(`Failed to send family leave notification for ${member.id}`, error);
    });
  }

  await refreshFamilyMemberMessages(member.guild);
  await refreshBirthdayMessages(member.guild);
}

async function sendFamilyMembers(interaction) {
  if (!config.teruRoleId) {
    await interaction.reply({ content: "Не указана роль TERU. Добавь `TERU_ROLE_ID` в `.env`.", flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.deferReply();

  const data = await getFamilyMembersData(interaction.guild);
  if (!data) {
    await interaction.editReply("Роль TERU не найдена на этом сервере. Проверь `TERU_ROLE_ID` в `.env`.");
    return;
  }

  const reply = await interaction.editReply(await familyMembersMessagePayload(data, 0));
  addFamilyMemberMessage(interaction.guildId, interaction.channelId, reply.id);
}

async function changeFamilyMembersPage(interaction) {
  await interaction.deferUpdate();

  const isNext = interaction.customId.startsWith(ids.familyMembersNextPrefix);
  const prefix = isNext ? ids.familyMembersNextPrefix : ids.familyMembersPrevPrefix;
  const currentPage = Number(interaction.customId.slice(prefix.length)) || 0;
  const targetPage = isNext ? currentPage + 1 : currentPage - 1;
  const data = await getFamilyMembersData(interaction.guild);

  if (!data) {
    await interaction.editReply({ 
      content: "Роль TERU не найдена на этом сервере. Проверь `TERU_ROLE_ID` в `.env`.", 
      flags: MessageFlags.Ephemeral 
    });
    return;
  }

  const payload = await familyMembersMessagePayload(data, targetPage);
  await interaction.editReply(payload);
}

const birthdaysPageSize = 15;

function birthdayDateText(value) {
  return String(value || "").replace(/^(\d{2})-(\d{2})$/, "$2.$1") || "Не указана";
}

function birthdayCountdownText(value) {
  const match = String(value || "").match(/^(\d{2})-(\d{2})$/);

  if (!match) {
    return "";
  }

  const today = birthdayDateParts();
  const currentYear = Number(today.year);
  const currentMonth = Number(today.month);
  const currentDay = Number(today.day);
  const birthdayMonth = Number(match[1]);
  const birthdayDay = Number(match[2]);

  const todayUtc = Date.UTC(currentYear, currentMonth - 1, currentDay);
  let birthdayUtc = Date.UTC(currentYear, birthdayMonth - 1, birthdayDay);

  if (birthdayUtc < todayUtc) {
    birthdayUtc = Date.UTC(currentYear + 1, birthdayMonth - 1, birthdayDay);
  }

  const daysLeft = Math.round((birthdayUtc - todayUtc) / (24 * 60 * 60 * 1000));

  if (daysLeft === 0) {
    return "сегодня";
  }

  return `через ${daysLeft} дн.`;
}

function birthdayDaysLeft(value) {
  const match = String(value || "").match(/^(\d{2})-(\d{2})$/);

  if (!match) {
    return Number.POSITIVE_INFINITY;
  }

  const today = birthdayDateParts();
  const currentYear = Number(today.year);
  const todayUtc = Date.UTC(currentYear, Number(today.month) - 1, Number(today.day));
  let birthdayUtc = Date.UTC(currentYear, Number(match[1]) - 1, Number(match[2]));

  if (birthdayUtc < todayUtc) {
    birthdayUtc = Date.UTC(currentYear + 1, Number(match[1]) - 1, Number(match[2]));
  }

  return Math.round((birthdayUtc - todayUtc) / (24 * 60 * 60 * 1000));
}

async function birthdaysImagePayload(embed, count) {
  embed.setImage("attachment://birthdays-list.png");

  try {
    const image = await generateBirthdaysListImage({ count });
    return {
      embeds: [embed],
      attachments: [],
      files: [new AttachmentBuilder(image, { name: "birthdays-list.png" })]
    };
  } catch (error) {
    console.error("Failed to generate birthdays list image", error);
    embed.setImage(null);
    return { embeds: [embed] };
  }
}

async function birthdaysMessagePayload(page = 0) {
  const birthdays = listBirthdays().filter((birthday) => birthday.date);
  const totalPages = Math.max(1, Math.ceil(birthdays.length / birthdaysPageSize));
  const currentPage = Math.min(Math.max(page, 0), totalPages - 1);
  const start = currentPage * birthdaysPageSize;
  const pageBirthdays = birthdays.slice(start, start + birthdaysPageSize);

  if (!birthdays.length) {
    const embed = new EmbedBuilder()
      .setColor(0xf59e0b)
      .setTitle("Дни рождения семьи")
      .setDescription("Дни рождения пока не заполнены в админ-панели.")
      .setFooter({ text: "Добавить можно в разделе Дни рождения" })
      .setTimestamp();

    return {
      ...(await birthdaysImagePayload(embed, 0)),
      components: []
    };
  }

  const rows = pageBirthdays.map((birthday, index) => {
    const name = birthday.displayName ? ` — ${birthday.displayName}` : "";
    const countdown = birthdayCountdownText(birthday.date);
    const countdownText = countdown ? ` (${countdown})` : "";
    return `**${start + index + 1}.** <@${birthday.userId}>${name} — **${birthdayDateText(birthday.date)}**${countdownText}`;
  });

  const embed = new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle("Дни рождения семьи")
    .setDescription(rows.join("\n"))
    .setFooter({ text: `Всего записей: ${birthdays.length} • Страница ${currentPage + 1}/${totalPages}` })
    .setTimestamp();

  const components = totalPages > 1
    ? [
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`${ids.birthdaysPrevPrefix}${currentPage}`)
          .setLabel("Назад")
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(currentPage === 0),
        new ButtonBuilder()
          .setCustomId(`${ids.birthdaysNextPrefix}${currentPage}`)
          .setLabel("Вперед")
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(currentPage >= totalPages - 1)
      )
    ]
    : [];

  return {
    ...(await birthdaysImagePayload(embed, birthdays.length)),
    components
  };
}

async function sendBirthdays(interaction) {
  const reply = await interaction.reply({
    ...(await birthdaysMessagePayload(0)),
    fetchReply: true
  });
  addBirthdayMessage(interaction.guildId, interaction.channelId, reply.id);
}

async function changeBirthdaysPage(interaction) {
  await interaction.deferUpdate();

  const isNext = interaction.customId.startsWith(ids.birthdaysNextPrefix);
  const prefix = isNext ? ids.birthdaysNextPrefix : ids.birthdaysPrevPrefix;
  const currentPage = Number(interaction.customId.slice(prefix.length)) || 0;
  const targetPage = isNext ? currentPage + 1 : currentPage - 1;

  const payload = await birthdaysMessagePayload(targetPage);
  await interaction.editReply(payload);
}

function scheduleEmbed() {
  const events = listActiveEvents()
    .sort((left, right) => new Date(left.startsAt) - new Date(right.startsAt))
    .slice(0, 5);
  const giveaways = listActiveGiveaways()
    .sort((left, right) => new Date(left.endsAt) - new Date(right.endsAt))
    .slice(0, 5);
  const birthdays = listBirthdays()
    .filter((birthday) => birthday.date)
    .sort((left, right) => birthdayDaysLeft(left.date) - birthdayDaysLeft(right.date))
    .slice(0, 5);

  const eventText = events.length
    ? events.map((event) => `#${event.id} **${event.title}** - запись до <t:${Math.floor(new Date(event.startsAt).getTime() / 1000)}:R>`).join("\n")
    : "Активных ивентов нет.";
  const giveawayText = giveaways.length
    ? giveaways.map((giveaway) => `#${giveaway.id} **${giveaway.prize}** - итоги <t:${Math.floor(new Date(giveaway.endsAt).getTime() / 1000)}:R>`).join("\n")
    : "Активных розыгрышей нет.";
  const birthdayText = birthdays.length
    ? birthdays.map((birthday) => `<@${birthday.userId}>${birthday.displayName ? ` - ${birthday.displayName}` : ""}: **${birthdayDateText(birthday.date)}** (${birthdayCountdownText(birthday.date)})`).join("\n")
    : "Дни рождения не заполнены.";

  return new EmbedBuilder()
    .setColor(0x8b5cf6)
    .setTitle("Расписание семьи")
    .addFields(
      { name: "Ближайшие ивенты", value: eventText },
      { name: "Активные розыгрыши", value: giveawayText },
      { name: "Ближайшие дни рождения", value: birthdayText }
    )
    .setTimestamp();
}

async function sendSchedule(interaction) {
  await interaction.reply({ embeds: [scheduleEmbed()] });
}

async function refreshBirthdayMessages(guild) {
  const payload = await birthdaysMessagePayload(0);

  for (const savedMessage of listBirthdayMessages(guild.id)) {
    const channel = await guild.channels.fetch(savedMessage.channelId).catch(() => null);
    if (!channel?.isTextBased()) {
      removeBirthdayMessage(savedMessage.guildId, savedMessage.channelId, savedMessage.messageId);
      continue;
    }

    const message = await channel.messages.fetch(savedMessage.messageId).catch(() => null);
    if (!message) {
      removeBirthdayMessage(savedMessage.guildId, savedMessage.channelId, savedMessage.messageId);
      continue;
    }

    await message.edit(payload).catch(() => null);
  }
}

function parseDuration(input) {
  const value = String(input || "").trim().toLowerCase().replace(",", ".");
  const match = value.match(/^(\d+(?:\.\d+)?)\s*(м|мин|m|h|ч|д|d)?$/i);

  if (!match) {
    return null;
  }

  const amount = Number(match[1]);
  const unit = match[2] || "м";

  if (!Number.isFinite(amount) || amount <= 0) {
    return null;
  }

  const multipliers = {
    "м": 60 * 1000,
    "мин": 60 * 1000,
    m: 60 * 1000,
    "ч": 60 * 60 * 1000,
    h: 60 * 60 * 1000,
    "д": 24 * 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000
  };

  return Math.round(amount * (multipliers[unit] || multipliers["м"]));
}

async function sendContractCooldownDone(cooldown) {
  const current = getContractCooldownRecord(cooldown.type);

  if (!current || current.status === "available") {
    return;
  }

  const guild = await client.guilds.fetch(config.guildId).catch(() => null);
  const channel = cooldown.channelId && guild
    ? await guild.channels.fetch(cooldown.channelId).catch(() => null)
    : null;

  if (!channel?.isTextBased()) {
    updateContractCooldown(cooldown.type, {
      status: "available",
      availableAt: new Date().toISOString()
    });
    return;
  }

  const template = getContractTemplate(cooldown.type);
  const mentionRoleId = template?.mentionRoleId || config.contractMentionRoleId;
  const roleMention = mentionRoleId ? `<@&${mentionRoleId}>` : "";
  const payload = {
    content: roleMention,
    embeds: [
      new EmbedBuilder()
        .setColor(0x2ecc71)
        .setTitle("Контракт доступен")
        .setDescription(`Контракт **${cooldown.type}** снова можно начинать.`)
        .setTimestamp()
    ],
    components: [],
    allowedMentions: mentionRoleId ? { roles: [mentionRoleId] } : { parse: [] }
  };
  const timerMessage = cooldown.messageId
    ? await channel.messages.fetch(cooldown.messageId).catch(() => null)
    : null;
  const availableMessage = timerMessage
    ? await timerMessage.edit(payload).catch(() => null)
    : await channel.send(payload).catch(() => null);
  const pingMessage = timerMessage && roleMention
    ? await channel.send({
      content: `${roleMention} Контракт **${cooldown.type}** снова доступен.`,
      allowedMentions: { roles: [mentionRoleId] }
    }).catch(() => null)
    : null;

  updateContractCooldown(cooldown.type, {
    status: "available",
    availableAt: new Date().toISOString(),
    channelId: channel.id,
    messageId: availableMessage?.id || cooldown.messageId || null,
    pingMessageId: pingMessage?.id || null
  });
}

function scheduleContractCooldown(cooldown) {
  if (cooldown.status === "available") {
    return;
  }

  const delay = new Date(cooldown.endsAt).getTime() - Date.now();

  if (delay <= 0) {
    sendContractCooldownDone(cooldown).catch((error) => console.error(error));
    return;
  }

  setTimeout(() => {
    sendContractCooldownDone(cooldown).catch((error) => console.error(error));
  }, Math.min(delay, 2_147_483_647));
}

function recoverContractCooldowns() {
  for (const cooldown of listContractCooldowns()) {
    scheduleContractCooldown(cooldown);
  }
}

function giveawayEmbed(giveaway, statusText = "Идет набор участников") {
  const participantCount = Array.isArray(giveaway.participants) ? giveaway.participants.length : 0;
  const proofSubmissions = Object.values(giveaway.proofSubmissions || {});
  const pendingProofCount = proofSubmissions.filter((item) => item.status === "pending").length;
  const winnerCount = Math.max(1, Number(giveaway.winnerCount) || 1);
  const winnerIds = Array.isArray(giveaway.winnerIds)
    ? giveaway.winnerIds
    : giveaway.winnerId
      ? [giveaway.winnerId]
      : [];
  const fields = [
    { name: "Выигрыш", value: giveaway.prize },
    { name: "Условия", value: giveaway.conditions },
    { name: "Участников", value: String(participantCount), inline: true },
    { name: "Победителей", value: String(winnerCount), inline: true }
  ];

  if (giveaway.proofRequired) {
    fields.push({
      name: "Проверка участия",
      value: pendingProofCount ? `Нужен скрин. Ожидают проверки: **${pendingProofCount}**.` : "Нужен скрин. Участие засчитывается после принятия.",
      inline: false
    });
  }

  if (giveaway.status === "active") {
    fields.push({ name: "Итоги", value: `<t:${Math.floor(new Date(giveaway.endsAt).getTime() / 1000)}:R>`, inline: true });
  }

  if (winnerIds.length) {
    fields.push({ name: winnerIds.length === 1 ? "Победитель" : "Победители", value: winnerIds.map((userId, index) => `${index + 1}. <@${userId}>`).join("\n") });
  }

  return new EmbedBuilder()
    .setColor(giveaway.status === "finished" ? 0x2ecc71 : 0xf1c40f)
    .setTitle(`Розыгрыш #${giveaway.id}`)
    .setDescription(statusText)
    .setImage("attachment://giveaway.png")
    .addFields(fields)
    .setFooter({ text: `Создал: ${giveaway.creatorId ? `<@${giveaway.creatorId}>` : "неизвестно"}` })
    .setTimestamp(new Date(giveaway.createdAt || Date.now()));
}

function giveawayResultEmbed(giveaway) {
  const participantCount = Array.isArray(giveaway.participants) ? giveaway.participants.length : 0;
  const winnerIds = Array.isArray(giveaway.winnerIds)
    ? giveaway.winnerIds
    : giveaway.winnerId
      ? [giveaway.winnerId]
      : [];
  const winnerText = winnerIds.length
    ? winnerIds.map((userId, index) => `${index + 1}. <@${userId}>`).join("\n")
    : "Победитель не выбран";

  return new EmbedBuilder()
    .setColor(winnerIds.length ? 0x2ecc71 : 0xe74c3c)
    .setTitle(`Итоги розыгрыша #${giveaway.id}`)
    .setDescription(winnerIds.length ? "Розыгрыш завершен. Победители выбраны случайно." : "Розыгрыш завершен без участников.")
    .setImage("attachment://giveaway-result.png")
    .addFields(
      { name: winnerIds.length === 1 ? "Победитель" : "Победители", value: winnerText, inline: false },
      { name: "Участников", value: String(participantCount), inline: true },
      { name: "Выигрыш", value: giveaway.prize || "Не указан" },
      { name: "Условия", value: giveaway.conditions || "Не указаны" }
    )
    .setTimestamp(new Date(giveaway.finishedAt || Date.now()));
}

function eventParticipantText(event) {
  const participants = Array.isArray(event.participants) ? event.participants : [];
  return participants.length ? participants.map((userId, index) => `${index + 1}. <@${userId}>`).join("\n") : "Пока никто не записался";
}

function privateParticipantsEmbed(title, participants) {
  const list = participants.length
    ? participants.map((userId, index) => `${index + 1}. <@${userId}>`).join("\n")
    : "Пока никто не записался.";

  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(title)
    .setDescription(list)
    .setFooter({ text: `Всего участников: ${participants.length}` })
    .setTimestamp();
}

function pollCounts(poll) {
  const options = Array.isArray(poll.options) ? poll.options : [];
  const counts = options.map(() => 0);

  for (const value of Object.values(poll.votes || {})) {
    const index = Number(value);
    if (counts[index] !== undefined) {
      counts[index] += 1;
    }
  }

  return counts;
}

function pollEmbed(poll) {
  const counts = pollCounts(poll);
  const total = counts.reduce((sum, count) => sum + count, 0);
  const rows = (poll.options || []).map((option, index) => {
    const count = counts[index] || 0;
    const percent = total ? Math.round((count / total) * 100) : 0;
    return `**${index + 1}. ${option}** - ${count} (${percent}%)`;
  });

  return new EmbedBuilder()
    .setColor(poll.status === "finished" ? 0x2ecc71 : 0x8b5cf6)
    .setTitle(`Голосование #${poll.id}`)
    .setDescription(poll.question)
    .addFields({ name: "Варианты", value: rows.join("\n") || "Нет вариантов" })
    .setFooter({ text: poll.status === "finished" ? `Голосование завершено • Всего голосов: ${total}` : `Голосов: ${total}` })
    .setTimestamp(new Date(poll.createdAt || Date.now()));
}

function pollButtons(poll) {
  if (poll.status !== "active") {
    return [];
  }

  const buttons = (poll.options || []).slice(0, 5).map((option, index) =>
    new ButtonBuilder()
      .setCustomId(`${ids.pollVotePrefix}${poll.id}:${index}`)
      .setLabel(String(index + 1))
      .setStyle(ButtonStyle.Primary)
  );

  return [new ActionRowBuilder().addComponents(...buttons)];
}

async function createPollCommand(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эту команду может использовать только состав семьи.", flags: MessageFlags.Ephemeral });
    return;
  }

  const question = interaction.options.getString("вопрос", true).trim();
  const options = interaction.options.getString("варианты", true)
    .split(/[,\n;]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 5);
  const duration = parseDuration(interaction.options.getString("время", true));

  if (options.length < 2) {
    await interaction.reply({ content: "Нужно минимум 2 варианта. Пиши через запятую.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (!duration) {
    await interaction.reply({ content: "Не понял время. Примеры: `10м`, `2ч`, `1д`.", flags: MessageFlags.Ephemeral });
    return;
  }

  const poll = createPoll({
    guildId: interaction.guildId,
    channelId: interaction.channelId,
    creatorId: interaction.user.id,
    question,
    options,
    endsAt: new Date(Date.now() + duration).toISOString()
  });

  const message = await interaction.channel.send({
    embeds: [pollEmbed(poll)],
    components: pollButtons(poll)
  });
  const updated = updatePoll(poll.id, { messageId: message.id });
  schedulePoll(updated);

  await interaction.reply({ content: `Голосование #${poll.id} создано.`, flags: MessageFlags.Ephemeral });
}

async function votePoll(interaction) {
  const [pollId, optionIndex] = interaction.customId.slice(ids.pollVotePrefix.length).split(":");
  const result = addPollVote(pollId, interaction.user.id, Number(optionIndex));

  if (!result.ok) {
    await interaction.reply({ content: "Голосование уже закрыто.", flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.update({
    embeds: [pollEmbed(result.poll)],
    components: pollButtons(result.poll)
  });
}

async function closePoll(poll) {
  const current = getPoll(poll.id);
  if (!current || current.status !== "active") {
    return;
  }

  const updated = updatePoll(poll.id, {
    status: "finished",
    finishedAt: new Date().toISOString()
  });
  const guild = await client.guilds.fetch(updated.guildId).catch(() => null);
  const channel = guild ? await guild.channels.fetch(updated.channelId).catch(() => null) : null;
  const message = updated.messageId && channel?.isTextBased()
    ? await channel.messages.fetch(updated.messageId).catch(() => null)
    : null;

  await message?.edit({
    embeds: [pollEmbed(updated)],
    components: []
  }).catch(() => null);

  await sendSystemLog("info", "Голосование завершено", `Голосование #${updated.id} закрыто автоматически.`, [
    { name: "Канал", value: `<#${updated.channelId}>`, inline: true }
  ]);
}

function schedulePoll(poll) {
  if (!poll || poll.status !== "active") {
    return;
  }

  const delay = new Date(poll.endsAt).getTime() - Date.now();
  if (delay <= 0) {
    closePoll(poll).catch((error) => {
      console.error("Failed to close poll:", error);
      void sendSystemLog("error", "Не удалось закрыть голосование", error.message, [
        { name: "Голосование", value: `#${poll.id}`, inline: true }
      ]);
    });
    return;
  }

  setTimeout(() => {
    closePoll(poll).catch((error) => {
      console.error("Failed to close poll:", error);
      void sendSystemLog("error", "Не удалось закрыть голосование", error.message, [
        { name: "Голосование", value: `#${poll.id}`, inline: true }
      ]);
    });
  }, Math.min(delay, 2_147_483_647));
}

function recoverPolls() {
  for (const poll of listActivePolls()) {
    schedulePoll(poll);
  }
}

function eventEmbed(event, statusText = "Идет запись") {
  const participants = Array.isArray(event.participants) ? event.participants : [];
  const limit = Number(event.participantLimit) || 0;
  const isActive = event.status === "active";
  const isFinished = event.status === "finished";
  const fields = [
    { name: "Описание", value: event.description || "Без описания" },
    { name: "Награда", value: event.reward || "Не указана", inline: true },
    { name: "Участников", value: limit > 0 ? `${participants.length}/${limit}` : String(participants.length), inline: true },
    { name: "Запись до", value: `<t:${Math.floor(new Date(event.startsAt).getTime() / 1000)}:R>`, inline: true }
  ];

  if (event.resultText) {
    fields.push({ name: "Итоги", value: event.resultText });
  }

  if (event.winnerId) {
    fields.push({ name: "Победитель", value: `<@${event.winnerId}>`, inline: true });
  }

  return new EmbedBuilder()
    .setColor(isFinished ? 0x2ecc71 : isActive ? 0x06b6d4 : 0x64748b)
    .setTitle(`Ивент #${event.id}: ${event.title}`)
    .setDescription(statusText)
    .setImage("attachment://event.png")
    .addFields(fields)
    .setFooter({ text: `Создал: ${event.creatorId ? `<@${event.creatorId}>` : "неизвестно"}` })
    .setTimestamp(new Date(event.createdAt || Date.now()));
}

function eventResultEmbed(event) {
  const participants = Array.isArray(event.participants) ? event.participants : [];
  const fields = [
    { name: "Итоги", value: event.resultText || "Ивент завершен." },
    { name: "Участников", value: String(participants.length), inline: true }
  ];

  if (event.reward) {
    fields.push({ name: "Награда", value: event.reward, inline: true });
  }

  if (event.winnerId) {
    fields.push({ name: "Победитель", value: `<@${event.winnerId}>` });
  }

  return new EmbedBuilder()
    .setColor(0x2ecc71)
    .setTitle(`Итоги ивента #${event.id}: ${event.title}`)
    .setImage("attachment://event-result.png")
    .addFields(fields)
    .setFooter({ text: `Итоги подвел: ${event.resultBy ? `<@${event.resultBy}>` : "ответственный"}` })
    .setTimestamp(new Date(event.resultAt || Date.now()));
}

function eventButtons(event) {
  const participants = Array.isArray(event.participants) ? event.participants : [];
  const limit = Number(event.participantLimit) || 0;
  const full = limit > 0 && participants.length >= limit;
  const active = event.status === "active";

  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`${ids.eventJoinPrefix}${event.id}`)
        .setLabel(full ? "Нет мест" : "Участвовать")
        .setStyle(full || !active ? ButtonStyle.Secondary : ButtonStyle.Success)
        .setDisabled(full || !active),
      new ButtonBuilder()
        .setCustomId(`${ids.eventLeavePrefix}${event.id}`)
        .setLabel("Отказаться")
        .setStyle(ButtonStyle.Danger)
        .setDisabled(!active),
      new ButtonBuilder()
        .setCustomId(`${ids.eventClosePrefix}${event.id}`)
        .setLabel(event.status === "finished" ? "Ивент завершен" : active ? "Закрыть ивент" : "Ивент закрыт")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(!active),
      new ButtonBuilder()
        .setCustomId(`${ids.eventParticipantsPrefix}${event.id}`)
        .setLabel("Список")
        .setStyle(ButtonStyle.Secondary)
    )
  ];
}

function giveawayButtons(giveaway) {
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`${ids.giveawayJoinPrefix}${giveaway.id}`)
        .setLabel(giveaway.status === "active" ? "Участвовать" : "Розыгрыш завершен")
        .setStyle(giveaway.status === "active" ? ButtonStyle.Success : ButtonStyle.Secondary)
        .setDisabled(giveaway.status !== "active"),
      new ButtonBuilder()
        .setCustomId(`${ids.giveawayParticipantsPrefix}${giveaway.id}`)
        .setLabel("Список")
        .setStyle(ButtonStyle.Secondary)
    )
  ];
}

async function giveawayPayload(giveaway, statusText) {
  const embed = giveawayEmbed(giveaway, statusText);

  try {
    const image = await generateGiveawayImage(giveaway);
    return {
      embeds: [embed],
      attachments: [],
      files: [new AttachmentBuilder(image, { name: "giveaway.png" })]
    };
  } catch (error) {
    console.error("Failed to generate giveaway image", error);
    embed.setImage(null);
    return { embeds: [embed] };
  }
}

async function giveawayResultPayload(giveaway, winnerName = "") {
  const embed = giveawayResultEmbed(giveaway);

  try {
    const image = await generateGiveawayResultImage(giveaway, winnerName);
    return {
      embeds: [embed],
      attachments: [],
      files: [new AttachmentBuilder(image, { name: "giveaway-result.png" })]
    };
  } catch (error) {
    console.error("Failed to generate giveaway result image", error);
    embed.setImage(null);
    return { embeds: [embed] };
  }
}

async function eventPayload(event, statusText) {
  const embed = eventEmbed(event, statusText);

  try {
    const image = await generateEventImage(event);
    return {
      embeds: [embed],
      attachments: [],
      files: [new AttachmentBuilder(image, { name: "event.png" })]
    };
  } catch (error) {
    console.error("Failed to generate event image", error);
    embed.setImage(null);
    return { embeds: [embed] };
  }
}

async function eventResultPayload(event, winnerName = "") {
  const embed = eventResultEmbed(event);

  try {
    const image = await generateEventResultImage(event, winnerName);
    return {
      embeds: [embed],
      attachments: [],
      files: [new AttachmentBuilder(image, { name: "event-result.png" })]
    };
  } catch (error) {
    console.error("Failed to generate event result image", error);
    embed.setImage(null);
    return { embeds: [embed] };
  }
}

async function createGiveawayCommand(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эту команду могут использовать только ответственные.", flags: MessageFlags.Ephemeral });
    return;
  }

  const conditions = interaction.options.getString("условия");
  const prize = interaction.options.getString("выигрыш");
  const durationMs = parseDuration(interaction.options.getString("время"));
  const winnerCount = interaction.options.getInteger("победителей") || 1;
  const proofRequired = interaction.options.getBoolean("скрин") || false;

  if (!durationMs || durationMs < 60 * 1000) {
    await interaction.reply({ content: "Укажи время минимум 1 минуту. Примеры: `10м`, `2ч`, `1д`.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (winnerCount < 1 || winnerCount > 25) {
    await interaction.reply({ content: "Количество победителей должно быть от 1 до 25.", flags: MessageFlags.Ephemeral });
    return;
  }

  const endsAt = new Date(Date.now() + durationMs).toISOString();
  const draft = {
    id: "новый",
    creatorId: interaction.user.id,
    prize,
    conditions,
    winnerCount,
    proofRequired,
    endsAt,
    participants: [],
    status: "active",
    createdAt: new Date().toISOString()
  };

  await interaction.deferReply();
  const roleMention = config.teruRoleId ? `<@&${config.teruRoleId}>` : "";
  const message = await interaction.editReply({
    content: roleMention,
    ...(await giveawayPayload(draft)),
    components: giveawayButtons(draft),
    allowedMentions: config.teruRoleId ? { roles: [config.teruRoleId] } : { parse: [] }
  });

  const giveaway = createGiveaway({
    guildId: interaction.guildId,
    channelId: interaction.channelId,
    messageId: message.id,
    creatorId: interaction.user.id,
    prize,
    conditions,
    endsAt,
    winnerCount,
    proofRequired
  });

  await message.edit({
    content: roleMention,
    ...(await giveawayPayload(giveaway)),
    components: giveawayButtons(giveaway),
    allowedMentions: config.teruRoleId ? { roles: [config.teruRoleId] } : { parse: [] }
  }).catch(() => null);

  scheduleGiveaway(giveaway);
}

async function createEventCommand(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эту команду могут использовать только ответственные.", flags: MessageFlags.Ephemeral });
    return;
  }

  const title = interaction.options.getString("название", true);
  const description = interaction.options.getString("описание", true);
  const durationMs = parseDuration(interaction.options.getString("время", true));
  const reward = interaction.options.getString("награда") || "";
  const participantLimit = interaction.options.getInteger("лимит") || 0;

  if (!durationMs || durationMs < 60 * 1000) {
    await interaction.reply({ content: "Укажи время минимум 1 минуту. Примеры: `30м`, `2ч`, `1д`.", flags: MessageFlags.Ephemeral });
    return;
  }

  const startsAt = new Date(Date.now() + durationMs).toISOString();
  const draft = {
    id: "новый",
    creatorId: interaction.user.id,
    title,
    description,
    reward,
    participantLimit,
    startsAt,
    participants: [],
    status: "active",
    createdAt: new Date().toISOString()
  };

  await interaction.deferReply();
  const roleMention = config.teruRoleId ? `<@&${config.teruRoleId}>` : "";
  const message = await interaction.editReply({
    content: roleMention,
    ...(await eventPayload(draft)),
    components: eventButtons(draft),
    allowedMentions: config.teruRoleId ? { roles: [config.teruRoleId] } : { parse: [] }
  });

  const event = createEvent({
    guildId: interaction.guildId,
    channelId: interaction.channelId,
    messageId: message.id,
    creatorId: interaction.user.id,
    title,
    description,
    reward,
    participantLimit,
    startsAt
  });

  await message.edit({
    content: roleMention,
    ...(await eventPayload(event)),
    components: eventButtons(event),
    allowedMentions: config.teruRoleId ? { roles: [config.teruRoleId] } : { parse: [] }
  }).catch(() => null);

  scheduleEvent(event);
}

async function joinGiveaway(interaction) {
  const giveawayId = interaction.customId.slice(ids.giveawayJoinPrefix.length);
  const giveaway = getGiveaway(giveawayId);

  if (!giveaway || giveaway.status !== "active") {
    await interaction.reply({ content: "Этот розыгрыш уже завершен.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (giveaway.proofRequired) {
    const participants = Array.isArray(giveaway.participants) ? giveaway.participants : [];
    const proof = giveaway.proofSubmissions?.[interaction.user.id];

    if (participants.includes(interaction.user.id)) {
      await interaction.reply({ content: "Ты уже участвуешь в этом розыгрыше.", flags: MessageFlags.Ephemeral });
      return;
    }

    if (proof?.status === "pending") {
      await interaction.reply({ content: "Твой скрин уже отправлен на проверку. Дождись решения ответственных.", flags: MessageFlags.Ephemeral });
      return;
    }

    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    setPendingGiveawayProof(interaction.user.id, giveaway.id, interaction.channelId, expiresAt);
    await interaction.reply({
      content: `Чтобы участвовать в розыгрыше **#${giveaway.id}**, отправь скрин выполнения условия в этот же канал в течение 5 минут.\n\nУсловие: **${giveaway.conditions || "не указано"}**`,
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  const result = addGiveawayParticipant(giveawayId, interaction.user.id);

  if (!result.ok || !result.giveaway || result.giveaway.status !== "active") {
    await interaction.reply({ content: "Этот розыгрыш уже завершен.", flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.update({
    ...(await giveawayPayload(result.giveaway)),
    components: giveawayButtons(result.giveaway)
  });

  if (result.reason === "already_joined") {
    await interaction.followUp({ content: "Ты уже участвуешь в этом розыгрыше.", flags: MessageFlags.Ephemeral }).catch(() => null);
  } else {
    await interaction.followUp({ content: "Ты участвуешь в розыгрыше.", flags: MessageFlags.Ephemeral }).catch(() => null);
  }
}

async function showGiveawayParticipants(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Список участников доступен только ответственным.", flags: MessageFlags.Ephemeral });
    return;
  }

  const giveawayId = interaction.customId.slice(ids.giveawayParticipantsPrefix.length);
  const giveaway = getGiveaway(giveawayId);

  if (!giveaway) {
    await interaction.reply({ content: "Розыгрыш не найден.", flags: MessageFlags.Ephemeral });
    return;
  }

  const participants = Array.isArray(giveaway.participants) ? giveaway.participants : [];
  await interaction.reply({
    embeds: [privateParticipantsEmbed(`Участники розыгрыша #${giveaway.id}`, participants)],
    flags: MessageFlags.Ephemeral
  });
}

function giveawayProofButtons(giveawayId, userId, disabled = false) {
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`${ids.giveawayProofAcceptPrefix}${giveawayId}:${userId}`)
        .setLabel("Принять участие")
        .setStyle(ButtonStyle.Success)
        .setDisabled(disabled),
      new ButtonBuilder()
        .setCustomId(`${ids.giveawayProofRejectPrefix}${giveawayId}:${userId}`)
        .setLabel("Отклонить")
        .setStyle(ButtonStyle.Danger)
        .setDisabled(disabled)
    )
  ];
}

async function getGiveawayMessage(guild, giveaway) {
  if (!giveaway.channelId || !giveaway.messageId) {
    return null;
  }

  const channel = await guild.channels.fetch(giveaway.channelId).catch(() => null);
  if (!channel?.isTextBased()) {
    return null;
  }

  return channel.messages.fetch(giveaway.messageId).catch(() => null);
}

async function handlePendingGiveawayProofMessage(message) {
  if (message.author.bot || !message.guild) {
    return false;
  }

  const pending = getPendingGiveawayProof(message.author.id);
  if (!pending || pending.channelId !== message.channelId) {
    return false;
  }

  const imageUrl = findImageUrlInMessage(message);
  if (!imageUrl) {
    await message.reply("Для участия в этом розыгрыше нужен скрин. Отправь картинку в этот же канал: прикрепи файл или вставь скрин через Ctrl+V.");
    return true;
  }

  const giveaway = getGiveaway(pending.giveawayId);
  if (!giveaway || giveaway.status !== "active" || !giveaway.proofRequired) {
    clearPendingGiveawayProof(message.author.id);
    await message.reply("Этот розыгрыш уже закрыт или не требует скрина.");
    return true;
  }

  const reviewChannel = await getReportReviewChannel(message.guild);
  if (!reviewChannel) {
    await message.reply("Не найден канал проверки. Укажи `REPORT_REVIEW_CHANNEL_ID` в `.env`.");
    return true;
  }

  const updated = setGiveawayProofSubmission(giveaway.id, message.author.id, {
    status: "pending",
    imageUrl,
    channelId: message.channelId,
    messageId: message.id,
    submittedAt: new Date().toISOString()
  });
  clearPendingGiveawayProof(message.author.id);

  const embed = new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle(`Заявка на участие в розыгрыше #${giveaway.id}`)
    .setDescription(`Участник: ${message.author}\nПриз: **${giveaway.prize || "не указан"}**`)
    .addFields(
      { name: "Условие", value: giveaway.conditions || "Не указано" }
    )
    .setImage(imageUrl)
    .setTimestamp();

  const reviewMessage = await reviewChannel.send({
    embeds: [embed],
    components: giveawayProofButtons(giveaway.id, message.author.id),
    allowedMentions: { users: [message.author.id], parse: [] }
  });

  setGiveawayProofSubmission(giveaway.id, message.author.id, {
    reviewChannelId: reviewMessage.channelId,
    reviewMessageId: reviewMessage.id
  });

  const giveawayMessage = await getGiveawayMessage(message.guild, updated);
  await giveawayMessage?.edit({
    ...(await giveawayPayload(updated)),
    components: giveawayButtons(updated)
  }).catch(() => null);

  await message.reply("Скрин отправлен на проверку. Если его примут, ты попадешь в список участников розыгрыша.");
  return true;
}

async function decideGiveawayProof(interaction, accepted) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Эта кнопка доступна только ответственным.", flags: MessageFlags.Ephemeral });
    return;
  }

  const prefix = accepted ? ids.giveawayProofAcceptPrefix : ids.giveawayProofRejectPrefix;
  const [giveawayId, userId] = interaction.customId.slice(prefix.length).split(":");
  const giveaway = getGiveaway(giveawayId);

  if (!giveaway) {
    await interaction.reply({ content: "Розыгрыш не найден.", flags: MessageFlags.Ephemeral });
    return;
  }

  const submission = giveaway.proofSubmissions?.[userId];
  if (!submission || submission.status !== "pending") {
    await interaction.reply({ content: "По этой заявке уже принято решение.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (accepted && giveaway.status !== "active") {
    await interaction.reply({ content: "Розыгрыш уже завершен, принять новую заявку нельзя.", flags: MessageFlags.Ephemeral });
    return;
  }

  let updated = setGiveawayProofSubmission(giveaway.id, userId, {
    status: accepted ? "accepted" : "rejected",
    reviewedBy: interaction.user.id,
    reviewedAt: new Date().toISOString()
  });

  if (accepted && updated.status === "active") {
    const joined = addGiveawayParticipant(giveaway.id, userId);
    updated = joined.giveaway || updated;
  }

  const giveawayMessage = await getGiveawayMessage(interaction.guild, updated);
  await giveawayMessage?.edit({
    ...(await giveawayPayload(updated)),
    components: giveawayButtons(updated)
  }).catch(() => null);

  await interaction.update({
    embeds: [
      EmbedBuilder.from(interaction.message.embeds[0])
        .setColor(accepted ? 0x2ecc71 : 0xe74c3c)
        .setFooter({ text: accepted ? `Участие принято: ${interaction.user.tag}` : `Участие отклонено: ${interaction.user.tag}` })
    ],
    components: giveawayProofButtons(giveaway.id, userId, true)
  });
}

async function eventMessage(event) {
  const guild = await client.guilds.fetch(event.guildId).catch(() => null);
  const channel = guild ? await guild.channels.fetch(event.channelId).catch(() => null) : null;

  if (!channel?.isTextBased()) {
    return null;
  }

  return channel.messages.fetch(event.messageId).catch(() => null);
}

async function updateEventMessage(event, statusText) {
  const message = await eventMessage(event);
  await message?.edit({
    ...(await eventPayload(event, statusText)),
    components: eventButtons(event)
  }).catch(() => null);
}

async function sendEventReminder(eventId) {
  const event = getEvent(eventId);

  if (!event || event.status !== "active") {
    return;
  }

  const guild = await client.guilds.fetch(event.guildId).catch(() => null);
  const channel = guild ? await guild.channels.fetch(event.channelId).catch(() => null) : null;

  if (!channel?.isTextBased()) {
    return;
  }

  const roleMention = config.teruRoleId ? `<@&${config.teruRoleId}>` : "";
  const embed = new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle(`Скоро закроется запись на ивент #${event.id}`)
    .setDescription(`**${event.title}**\n\nЗапись закроется <t:${Math.floor(new Date(event.startsAt).getTime() / 1000)}:R>.`)
    .addFields(
      { name: "Участников", value: String(Array.isArray(event.participants) ? event.participants.length : 0), inline: true },
      { name: "Награда", value: event.reward || "Не указана", inline: true }
    )
    .setTimestamp();

  await channel.send({
    content: roleMention,
    embeds: [embed],
    allowedMentions: config.teruRoleId ? { roles: [config.teruRoleId] } : { parse: [] }
  }).catch(() => null);
}

function scheduleEventReminder(event) {
  const reminderAt = new Date(event.startsAt).getTime() - 15 * 60 * 1000;
  const delay = reminderAt - Date.now();

  if (delay <= 0) {
    return;
  }

  setTimeout(() => {
    sendEventReminder(event.id).catch((error) => console.error(error));
  }, Math.min(delay, 2_147_483_647));
}

async function joinEvent(interaction) {
  const eventId = interaction.customId.slice(ids.eventJoinPrefix.length);
  const result = addEventParticipant(eventId, interaction.user.id);

  if (!result.ok || !result.event || result.event.status !== "active") {
    await interaction.reply({ content: result.reason === "full" ? "На ивенте уже нет мест." : "Запись на ивент уже закрыта.", flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.update({
    ...(await eventPayload(result.event)),
    components: eventButtons(result.event)
  });

  await interaction.followUp({
    content: result.reason === "already_joined" ? "Ты уже записан на этот ивент." : "Ты записался на ивент.",
    flags: MessageFlags.Ephemeral
  }).catch(() => null);
}

async function leaveEvent(interaction) {
  const eventId = interaction.customId.slice(ids.eventLeavePrefix.length);
  const result = removeEventParticipant(eventId, interaction.user.id);

  if (!result.ok || !result.event) {
    await interaction.reply({ content: result.reason === "not_joined" ? "Ты не был записан на этот ивент." : "Запись на ивент уже закрыта.", flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.update({
    ...(await eventPayload(result.event)),
    components: eventButtons(result.event)
  });

  await interaction.followUp({ content: "Ты отказался от участия в ивенте.", flags: MessageFlags.Ephemeral }).catch(() => null);
}

async function closeEvent(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Закрывать ивенты могут только ответственные.", flags: MessageFlags.Ephemeral });
    return;
  }

  const eventId = interaction.customId.slice(ids.eventClosePrefix.length);
  const event = updateEvent(eventId, {
    status: "closed",
    closedBy: interaction.user.id,
    closedAt: new Date().toISOString()
  });

  if (!event) {
    await interaction.reply({ content: "Ивент не найден.", flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.update({
    ...(await eventPayload(event, "Ивент закрыт ответственным")),
    components: eventButtons(event)
  });
}

async function showEventParticipants(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Список участников доступен только ответственным.", flags: MessageFlags.Ephemeral });
    return;
  }

  const eventId = interaction.customId.slice(ids.eventParticipantsPrefix.length);
  const event = getEvent(eventId);

  if (!event) {
    await interaction.reply({ content: "Ивент не найден.", flags: MessageFlags.Ephemeral });
    return;
  }

  const participants = Array.isArray(event.participants) ? event.participants : [];
  await interaction.reply({
    embeds: [privateParticipantsEmbed(`Участники ивента #${event.id}: ${event.title}`, participants)],
    flags: MessageFlags.Ephemeral
  });
}

async function finishEventCommand(interaction) {
  if (!isResponsible(interaction.member)) {
    await interaction.reply({ content: "Итоги ивента могут подводить только ответственные.", flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const eventId = interaction.options.getString("ивент", true).replace(/^#/, "").trim();
  const resultText = interaction.options.getString("итоги", true);
  const winner = interaction.options.getUser("победитель");
  const event = getEvent(eventId);

  if (!event) {
    await interaction.editReply(`Ивент #${eventId} не найден.`);
    return;
  }

  const updated = updateEvent(event.id, {
    status: "finished",
    resultText,
    winnerId: winner?.id || null,
    resultBy: interaction.user.id,
    resultAt: new Date().toISOString()
  });

  await updateEventMessage(updated, "Ивент завершен, итоги опубликованы");

  const winnerMember = winner
    ? await interaction.guild.members.fetch(winner.id).catch(() => null)
    : null;
  const winnerName = winnerMember?.displayName || winner?.username || "";
  const roleMention = config.teruRoleId ? `<@&${config.teruRoleId}>` : "";
  const allowedUsers = winner ? [winner.id] : [];
  const allowedRoles = config.teruRoleId ? [config.teruRoleId] : [];

  await interaction.channel.send({
    content: roleMention,
    ...(await eventResultPayload(updated, winnerName)),
    allowedMentions: { users: allowedUsers, roles: allowedRoles, parse: [] }
  });

  await interaction.editReply(`Итоги ивента #${event.id} опубликованы.`);
}

async function finishEvent(eventId) {
  const event = getEvent(eventId);

  if (!event || event.status !== "active") {
    return;
  }

  if (new Date(event.startsAt).getTime() > Date.now()) {
    scheduleEvent(event);
    return;
  }

  const updated = updateEvent(event.id, {
    status: "closed",
    closedAt: new Date().toISOString()
  });

  await updateEventMessage(updated, "Запись на ивент закрыта по времени");
  await sendSystemLog("info", "Ивент закрыт по времени", `Ивент #${updated.id} больше не принимает участников.`, [
    { name: "Название", value: updated.title || "Без названия", inline: true }
  ]);
}

function scheduleEvent(event) {
  scheduleEventReminder(event);
  const delay = Math.max(1000, new Date(event.startsAt).getTime() - Date.now());
  setTimeout(() => {
    finishEvent(event.id).catch((error) => console.error(error));
  }, Math.min(delay, 2_147_483_647));
}

function recoverEvents() {
  for (const event of listActiveEvents()) {
    if (new Date(event.startsAt).getTime() <= Date.now()) {
      finishEvent(event.id).catch((error) => console.error(error));
    } else {
      scheduleEvent(event);
    }
  }
}

async function finishGiveaway(giveawayId) {
  const giveaway = getGiveaway(giveawayId);

  if (!giveaway || giveaway.status !== "active") {
    return;
  }

  if (new Date(giveaway.endsAt).getTime() > Date.now()) {
    scheduleGiveaway(giveaway);
    return;
  }

  const participants = Array.isArray(giveaway.participants) ? giveaway.participants : [];
  const winnerCount = Math.max(1, Number(giveaway.winnerCount) || 1);
  const shuffledParticipants = [...new Set(participants)]
    .sort(() => Math.random() - 0.5);
  const winnerIds = shuffledParticipants.slice(0, Math.min(winnerCount, shuffledParticipants.length));
  const winnerId = winnerIds[0] || null;

  const updated = updateGiveaway(giveaway.id, {
    status: "finished",
    winnerId,
    winnerIds,
    finishedAt: new Date().toISOString()
  });

  const guild = await client.guilds.fetch(updated.guildId).catch(() => null);
  const channel = guild ? await guild.channels.fetch(updated.channelId).catch(() => null) : null;

  if (!channel?.isTextBased()) {
    return;
  }

  const message = await channel.messages.fetch(updated.messageId).catch(() => null);
  await message?.edit({
    ...(await giveawayPayload(updated, winnerIds.length ? "Розыгрыш завершен" : "Розыгрыш завершен без участников")),
    components: giveawayButtons(updated)
  }).catch(() => null);

  const winnerNames = [];
  for (const userId of winnerIds) {
    const member = await guild.members.fetch(userId).catch(() => null);
    winnerNames.push(member?.displayName || `Участник ${userId}`);
  }
  const winnerName = winnerNames.length ? winnerNames.join(", ") : "Победитель не выбран";

  await channel.send({
    ...(await giveawayResultPayload(updated, winnerName)),
    allowedMentions: winnerIds.length ? { users: winnerIds, roles: [], parse: [] } : { parse: [] }
  }).catch(() => null);

  await sendSystemLog("info", "Розыгрыш завершен", `Розыгрыш #${updated.id} завершен.`, [
    { name: "Приз", value: updated.prize || "Не указан", inline: true },
    { name: winnerIds.length === 1 ? "Победитель" : "Победители", value: winnerIds.length ? winnerIds.map((userId) => `<@${userId}>`).join("\n") : "Не выбраны", inline: true }
  ]);
}

function scheduleGiveaway(giveaway) {
  const delay = Math.max(1000, new Date(giveaway.endsAt).getTime() - Date.now());
  setTimeout(() => {
    finishGiveaway(giveaway.id).catch((error) => console.error(error));
  }, Math.min(delay, 2_147_483_647));
}

function recoverGiveaways() {
  for (const giveaway of listActiveGiveaways()) {
    if (new Date(giveaway.endsAt).getTime() <= Date.now()) {
      finishGiveaway(giveaway.id).catch((error) => console.error(error));
    } else {
      scheduleGiveaway(giveaway);
    }
  }
}

function birthdayDateParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("ru-RU", {
    timeZone: config.birthdayTimezone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));

  return {
    day: values.day,
    month: values.month,
    year: values.year,
    key: `${values.month}-${values.day}`,
    text: `${values.day}.${values.month}`
  };
}

function renderBirthdayMessage(template, birthday) {
  const date = birthday.date?.replace(/^(\d{2})-(\d{2})$/, "$2.$1") || "";
  const name = birthday.displayName || `<@${birthday.userId}>`;

  return String(template || "")
    .replaceAll("{user}", `<@${birthday.userId}>`)
    .replaceAll("{name}", name)
    .replaceAll("{date}", date);
}

function pickBirthdayTemplate(settings = {}) {
  const templates = Array.isArray(settings.messageTemplates)
    ? settings.messageTemplates.map((item) => String(item || "").trim()).filter(Boolean)
    : [];
  const source = templates.length
    ? templates
    : [String(settings.messageTemplate || "").trim()].filter(Boolean);

  return source.length ? source[Math.floor(Math.random() * source.length)] : "";
}

async function getBirthdayChannel(guild, settings) {
  const channelIds = [
    settings.channelId,
    config.birthdayChannelId,
    config.statsChannelId,
    config.logChannelId
  ].filter(Boolean);

  for (const channelId of [...new Set(channelIds)]) {
    const channel = await guild.channels.fetch(channelId).catch(() => null);
    if (channel?.isTextBased()) {
      return channel;
    }
  }

  return guild.systemChannel?.isTextBased() ? guild.systemChannel : null;
}

async function checkBirthdays(readyClient = client) {
  const today = birthdayDateParts();
  const dueBirthdays = listDueBirthdays(today.key, today.year);
  const settings = getBirthdaySettings();

  for (const guild of readyClient.guilds.cache.values()) {
    if (dueBirthdays.length) {
      const channel = await getBirthdayChannel(guild, settings);
      if (!channel) {
        console.warn(`Birthday channel not found for guild ${guild.id}`);
      } else {
        for (const birthday of dueBirthdays) {
          const content = renderBirthdayMessage(pickBirthdayTemplate(settings), birthday);
          const image = await generateBirthdayImage({ displayName: birthday.displayName || content });
          const attachment = new AttachmentBuilder(image, { name: "birthday.png" });
          const embed = new EmbedBuilder()
            .setColor(0xf59e0b)
            .setTitle("С днем рождения!")
            .setDescription(content)
            .setImage("attachment://birthday.png")
            .setTimestamp();

          await channel.send({
            embeds: [embed],
            files: [attachment],
            allowedMentions: { users: [birthday.userId] }
          });
          markBirthdayCongratulated(birthday.userId, today.year);
          console.log(`Birthday congratulation sent for ${birthday.userId}`);
        }
      }
    }

    await refreshBirthdayMessages(guild).catch((error) => {
      console.error(`Failed to refresh birthday messages for guild ${guild.id}`, error);
    });
  }
}

function scheduleBirthdayChecks() {
  checkBirthdays().catch((error) => console.error(error));
  setInterval(() => {
    checkBirthdays().catch((error) => console.error(error));
  }, 60 * 60 * 1000);
}

function isSameLocalDay(value, date = new Date()) {
  if (!value) {
    return false;
  }

  const left = birthdayDateParts(new Date(value));
  const right = birthdayDateParts(date);
  return left.day === right.day && left.month === right.month && left.year === right.year;
}

function dailySummaryEmbed() {
  const acceptedReports = listAcceptedReports().filter((report) => isSameLocalDay(report.reviewedAt || report.updatedAt || report.createdAt));
  const today = birthdayDateParts();
  const todayBirthdays = listBirthdays().filter((birthday) => birthday.date === today.key);
  const activeEvents = listActiveEvents();
  const activeGiveaways = listActiveGiveaways();
  const topStats = getParticipantStats("week").slice(0, 3);

  return new EmbedBuilder()
    .setColor(0x22c55e)
    .setTitle("Итог дня семьи")
    .addFields(
      { name: "Контракты", value: `Принятых отчетов сегодня: **${acceptedReports.length}**`, inline: true },
      { name: "Активность", value: `Ивентов в записи: **${activeEvents.length}**\nРозыгрышей активных: **${activeGiveaways.length}**`, inline: true },
      { name: "Дни рождения", value: todayBirthdays.length ? todayBirthdays.map((birthday) => `<@${birthday.userId}>`).join("\n") : "Сегодня нет.", inline: true },
      { name: "Топ недели", value: topStats.length ? topStats.map((item, index) => `${index + 1}. <@${item.userId}> - **${item.count}**`).join("\n") : "Пока нет данных." }
    )
    .setFooter({ text: "Автоматическая ежедневная сводка" })
    .setTimestamp();
}

function parseRuLogDate(line) {
  const match = String(line || "").match(/^\[(\d{2})\.(\d{2})\.(\d{4}),\s*(\d{1,2}):(\d{2}):(\d{2})\]/);
  if (!match) {
    return null;
  }

  return new Date(
    Number(match[3]),
    Number(match[2]) - 1,
    Number(match[1]),
    Number(match[4]),
    Number(match[5]),
    Number(match[6])
  );
}

function isNoiseLogLine(line) {
  const text = String(line || "");
  return isDiscordNetworkTimeout(text)
    || /Failed to update Discord dashboard|Dashboard update failed|Failed to send Discord system log/i.test(text);
}

function importantBotLogLines(hours = 24) {
  const cutoff = Date.now() - hours * 60 * 60 * 1000;
  return readLog("bot", 6000)
    .split(/\r?\n/)
    .filter(Boolean)
    .filter((line) => /\[(ERROR|WARN)\]/.test(line))
    .filter((line) => {
      const date = parseRuLogDate(line);
      return !date || date.getTime() >= cutoff;
    })
    .filter((line) => !isNoiseLogLine(line));
}

function summarizeImportantLogs(lines) {
  const groups = new Map();

  for (const line of lines) {
    const clean = line
      .replace(/^\[[^\]]+\]\s*\[(ERROR|WARN)\]\s*/, "")
      .replace(/\s+at\s+.+$/, "")
      .slice(0, 220);
    const key = clean
      .replace(/\d{15,25}/g, "{id}")
      .replace(/#\d+/g, "#{n}")
      .replace(/\s+/g, " ")
      .trim();

    const item = groups.get(key) || { count: 0, sample: clean };
    item.count += 1;
    groups.set(key, item);
  }

  return [...groups.values()]
    .sort((left, right) => right.count - left.count)
    .slice(0, 8);
}

function errorReportEmbed() {
  const lines = importantBotLogLines(24);
  const errorCount = lines.filter((line) => line.includes("[ERROR]")).length;
  const warnCount = lines.filter((line) => line.includes("[WARN]")).length;
  const summary = summarizeImportantLogs(lines);

  const embed = new EmbedBuilder()
    .setColor(lines.length ? 0xf59e0b : 0x22c55e)
    .setTitle("Ежедневный отчет по ошибкам бота")
    .setDescription(lines.length
      ? "За последние 24 часа были важные предупреждения или ошибки. Сетевые таймауты Discord и dashboard в этот отчет не включаются."
      : "За последние 24 часа важных ошибок не найдено. Сетевые таймауты Discord и dashboard игнорируются.")
    .addFields(
      { name: "Ошибки", value: String(errorCount), inline: true },
      { name: "Предупреждения", value: String(warnCount), inline: true },
      { name: "Период", value: "Последние 24 часа", inline: true }
    )
    .setFooter({ text: "Автоматический отчет здоровья бота" })
    .setTimestamp();

  if (summary.length) {
    embed.addFields({
      name: "Что проверить",
      value: summary
        .map((item, index) => `${index + 1}. ${item.sample}${item.count > 1 ? ` (${item.count} раз)` : ""}`)
        .join("\n")
        .slice(0, 1000),
      inline: false
    });
  }

  return embed;
}

async function sendDailyErrorReport(readyClient = client) {
  const channelId = config.getBotSystemChannelId?.() || config.botSystemChannelId || config.logChannelId;
  if (!channelId) {
    return false;
  }

  const guild = await readyClient.guilds.fetch(config.guildId).catch(() => null);
  const channel = guild ? await guild.channels.fetch(channelId).catch(() => null) : null;

  if (!channel?.isTextBased()) {
    botLog("WARN", `Daily error report channel not found: ${channelId}`);
    return false;
  }

  return channel.send({
    embeds: [errorReportEmbed()],
    allowedMentions: { parse: [] }
  }).then(() => true).catch((error) => {
    console.error("Failed to send daily error report:", error);
    return false;
  });
}

async function sendDailySummary(readyClient = client) {
  if (!config.dailySummaryChannelId) {
    return false;
  }

  const guild = await readyClient.guilds.fetch(config.guildId).catch(() => null);
  const channel = guild ? await guild.channels.fetch(config.dailySummaryChannelId).catch(() => null) : null;

  if (!channel?.isTextBased()) {
    console.warn(`Daily summary channel not found: ${config.dailySummaryChannelId}`);
    return false;
  }

  const sent = await channel.send({ embeds: [dailySummaryEmbed()] }).then(() => true).catch((error) => {
    console.error("Failed to send daily summary:", error);
    return false;
  });
  return sent;
}

function nextDailySummaryDelay() {
  return nextLocalTimeDelay(config.dailySummaryTime || "23:00");
}

function nextLocalTimeDelay(timeText) {
  const match = String(timeText || "23:00").match(/^(\d{1,2}):(\d{2})$/);
  const targetHour = match ? Number(match[1]) : 23;
  const targetMinute = match ? Number(match[2]) : 0;
  const nowParts = new Intl.DateTimeFormat("ru-RU", {
    timeZone: config.birthdayTimezone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).formatToParts(new Date());
  const values = Object.fromEntries(nowParts.map((part) => [part.type, part.value]));
  const nowSeconds = Number(values.hour) * 3600 + Number(values.minute) * 60 + Number(values.second);
  const targetSeconds = targetHour * 3600 + targetMinute * 60;
  const secondsLeft = targetSeconds > nowSeconds ? targetSeconds - nowSeconds : 24 * 3600 - nowSeconds + targetSeconds;

  return secondsLeft * 1000;
}

function scheduleDailySummary() {
  setTimeout(() => {
    sendDailySummary().catch((error) => console.error(error));
    scheduleDailySummary();
  }, nextDailySummaryDelay());
}

function scheduleDailyErrorReport() {
  setTimeout(() => {
    sendDailyErrorReport().catch((error) => console.error(error));
    scheduleDailyErrorReport();
  }, nextDailySummaryDelay());
}

function scheduleDailyRestart() {
  if (!config.dailyRestartEnabled) {
    console.log("Daily bot restart is disabled.");
    return;
  }

  const delay = nextLocalTimeDelay(config.dailyRestartTime || "05:00");
  console.log(`Daily bot restart scheduled in ${Math.round(delay / 1000)} seconds.`);

  setTimeout(async () => {
    await sendSystemLog("info", "Плановый перезапуск", `Бот уходит на ежедневный перезапуск. Время: ${config.dailyRestartTime || "05:00"}.`);
    await updateDiscordDashboard("restarting", "Плановый ежедневный перезапуск. Бот скоро вернется.").catch(() => null);
    process.exit(23);
  }, delay);
}

function startLocalRefreshServer(readyClient) {
  const server = http.createServer(async (req, res) => {
    try {
      const requestUrl = new URL(req.url || "/", "http://127.0.0.1");

      if (requestUrl.pathname === "/site-application") {
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type");

        if (req.method === "OPTIONS") {
          res.writeHead(204);
          res.end();
          return;
        }

        if (req.method !== "POST") {
          res.writeHead(405, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ ok: false, error: "Method not allowed" }));
          return;
        }

        let raw = "";
        req.on("data", (chunk) => {
          raw += chunk;
          if (raw.length > 32 * 1024) {
            req.destroy();
          }
        });
        req.on("end", async () => {
          try {
            const payload = JSON.parse(raw || "{}");
            const result = await submitSiteApplication(readyClient, payload);
            res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
            res.end(JSON.stringify(result));
          } catch (error) {
            console.error("Failed to submit site application:", error);
            if (error.statusCode !== 400) {
              reportBotError("Ошибка заявки с сайта", error, [
                { name: "Endpoint", value: "/site-application", inline: true },
                { name: "HTTP status", value: String(error.statusCode || 500), inline: true },
                { name: "Body", value: truncateLogText(raw || "{}", 1000), inline: false }
              ]);
            }
            const safeMessage = error.statusCode === 400
              ? "Проверь, пожалуйста, что все поля анкеты заполнены."
              : "Заявку сейчас отправить не получится. Пожалуйста, обратитесь к администратору сайта.";
            res.writeHead(error.statusCode === 400 ? 400 : 500, { "Content-Type": "application/json; charset=utf-8" });
            res.end(JSON.stringify({ ok: false, error: safeMessage }));
          }
        });
        return;
      }

      if (req.method === "GET" && requestUrl.pathname === "/site-members") {
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader("Cache-Control", "no-store");

        const guild = readyClient.guilds.cache.get(config.guildId)
          || await readyClient.guilds.fetch(config.guildId).catch(() => null);
        const members = guild ? await getSiteFamilyMembers(guild) : [];

        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({
          ok: true,
          count: members.length,
          members,
          updatedAt: new Date().toISOString()
        }));
        return;
      }

      if (req.method === "GET" && requestUrl.pathname === "/site-discord") {
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader("Cache-Control", "no-store");

        const payload = await getSiteDiscordStats(readyClient);
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify(payload));
        return;
      }

      if (req.method === "GET" && requestUrl.pathname === "/health") {
        const payload = {
          ok: true,
          tag: readyClient.user.tag,
          userId: readyClient.user.id,
          guildId: config.guildId,
          guildCount: readyClient.guilds.cache.size,
          uptimeSeconds: Math.floor(process.uptime()),
          localRefreshPort: config.localRefreshPort,
          systemChannelConfigured: Boolean(config.getBotSystemChannelId?.() || config.botSystemChannelId),
          timestamp: new Date().toISOString()
        };

        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify(payload));
        return;
      }

      if (req.method === "POST" && requestUrl.pathname === "/system-log") {
        let raw = "";
        req.on("data", (chunk) => {
          raw += chunk;
          if (raw.length > 64 * 1024) {
            req.destroy();
          }
        });
        req.on("end", async () => {
          try {
            const payload = JSON.parse(raw || "{}");
            await sendSystemLog(payload.level || "info", payload.title || "Системное событие", payload.description || "", payload.fields || []);
            res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
            res.end("ok");
          } catch (error) {
            console.error("Failed to send local system log:", error);
            res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
            res.end(error.message);
          }
        });
        return;
      }

      if (req.method === "POST" && req.url === "/dashboard-state") {
        let raw = "";
        req.on("data", (chunk) => {
          raw += chunk;
          if (raw.length > 64 * 1024) {
            req.destroy();
          }
        });
        req.on("end", async () => {
          try {
            const payload = JSON.parse(raw || "{}");
            const updated = await updateDiscordDashboard(payload.status || "online", payload.note || "");
            res.writeHead(updated ? 200 : 500, { "Content-Type": "text/plain; charset=utf-8" });
            res.end(updated ? "ok" : "dashboard was not updated");
          } catch (error) {
            console.error("Failed to update dashboard by local endpoint:", error);
            res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
            res.end(error.message);
          }
        });
        return;
      }

      if (req.method !== "POST" || !["/refresh-birthdays", "/refresh-lists", "/send-daily-summary", "/send-error-report"].includes(req.url)) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not found");
        return;
      }

      if (req.url === "/send-daily-summary") {
        const sent = await sendDailySummary(readyClient);
        res.writeHead(sent ? 200 : 500, { "Content-Type": "text/plain; charset=utf-8" });
        res.end(sent ? "ok" : "daily summary was not sent");
        return;
      }

      if (req.url === "/send-error-report") {
        const sent = await sendDailyErrorReport(readyClient);
        res.writeHead(sent ? 200 : 500, { "Content-Type": "text/plain; charset=utf-8" });
        res.end(sent ? "ok" : "error report was not sent");
        return;
      }

      if (req.url === "/refresh-birthdays") {
        for (const guild of readyClient.guilds.cache.values()) {
          await refreshBirthdayMessages(guild);
        }
      } else {
        for (const guild of readyClient.guilds.cache.values()) {
          await syncBirthdayMembersFromGuild(guild);
          await refreshFamilyMemberMessages(guild);
          await refreshBirthdayMessages(guild);
        }
      }

      res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("ok");
    } catch (error) {
      console.error("Failed to refresh birthday messages by local endpoint:", error);
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end(error.message);
    }
  });

  server.on("error", (error) => {
    console.error(`Local refresh server failed on port ${config.localRefreshPort}:`, error);
    void sendSystemLog("error", "Внутренний порт бота не запустился", `LOCAL_REFRESH_PORT=${config.localRefreshPort}\n${error.message}`);
  });

  server.listen(config.localRefreshPort, "127.0.0.1", () => {
    console.log(`Local refresh server: http://127.0.0.1:${config.localRefreshPort}`);
  });
}

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`Logged in as ${readyClient.user.tag}`);
  setBotPresence();
  initTempVoice(client);
  initAuditLog(client);
  startLocalRefreshServer(readyClient);
  const mainGuild = readyClient.guilds.cache.get(config.guildId)
    || await readyClient.guilds.fetch(config.guildId).catch(() => null);
  await sendSystemLog("success", "Я снова вышел из спячки", "Подключился к Discord, размял кнопки и готов следить за семейными делами.", [
    { name: "Аккаунт", value: `${readyClient.user.tag} (${readyClient.user.id})`, inline: false },
    { name: "Сервер", value: mainGuild?.name || "Amateru", inline: true },
    { name: "Node.js", value: process.version, inline: true },
    { name: "Папка", value: process.cwd(), inline: false }
  ]);
  await recoverReadyReports(readyClient);
  recoverContractCooldowns();
  recoverScheduledAnnouncements();
  recoverPolls();
  recoverGiveaways();
  recoverEvents();
  scheduleBirthdayChecks();
  scheduleDailySummary();
  scheduleDailyErrorReport();
  scheduleDiscordDashboard();

  for (const guild of readyClient.guilds.cache.values()) {
    await syncBirthdayMembersFromGuild(guild).catch((error) => {
      console.error(`Failed to sync birthday members for guild ${guild.id}`, error);
      reportBotError("Не удалось синхронизировать дни рождения семьи", error, [
        { name: "Сервер", value: guild.id, inline: false }
      ]);
    });

    await refreshFamilyMemberMessages(guild).catch((error) => {
      console.error(`Failed to refresh family members for guild ${guild.id}`, error);
      reportBotError("Не удалось обновить список членов семьи", error, [
        { name: "Сервер", value: guild.id, inline: false }
      ]);
    });

    await refreshBirthdayMessages(guild).catch((error) => {
      console.error(`Failed to refresh birthday messages for guild ${guild.id}`, error);
      reportBotError("Не удалось обновить список дней рождения", error, [
        { name: "Сервер", value: guild.id, inline: false }
      ]);
    });
  }
});

client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
  try {
    await handleVoiceStateUpdate(oldState, newState);
  } catch (error) {
    console.error(error);
    reportBotError("Ошибка обработки изменения голосового канала", error, [
      { name: "Пользователь", value: `${newState.member?.user?.tag || newState.member?.id || oldState.member?.id || "Неизвестно"}`, inline: false }
    ]);
  }
});

client.on(Events.GuildMemberUpdate, async (oldMember, newMember) => {
  try {
    if (!config.teruRoleId) {
      return;
    }

    const hadRole = oldMember.roles.cache.has(config.teruRoleId);
    const hasRole = newMember.roles.cache.has(config.teruRoleId);

    if (hadRole !== hasRole) {
      if (hasRole) {
        ensureBirthdayMember(newMember.id, newMember.displayName);
        await sendFamilyWelcomeMessage(newMember);
        await sendFamilyWelcomeDm(newMember);
      } else {
        await handleFamilyRoleRemoved(oldMember);
        return;
      }

      await refreshFamilyMemberMessages(newMember.guild);
      await refreshBirthdayMessages(newMember.guild);
    }
  } catch (error) {
    console.error(error);
    reportBotError("Ошибка обработки роли TERU", error, [
      { name: "Пользователь", value: `${newMember.user.tag} (${newMember.id})`, inline: false }
    ]);
  }
});

client.on(Events.GuildMemberRemove, async (member) => {
  try {
    await handleFamilyMemberLeave(member);
  } catch (error) {
    console.error(error);
    reportBotError("Ошибка обработки выхода участника", error, [
      { name: "Пользователь", value: `${member.user?.tag || member.id} (${member.id})`, inline: false }
    ]);
  }
});

client.on(Events.MessageReactionAdd, async (reaction, user) => {
  try {
    await handleReactionRoleChange(reaction, user, "add");
  } catch (error) {
    console.error(error);
    void sendSystemLog("error", "Ошибка выдачи роли по реакции", error.stack || error.message, [
      { name: "Пользователь", value: user ? `${user.tag || user.id} (${user.id})` : "Неизвестно", inline: false }
    ]);
  }
});

client.on(Events.MessageReactionRemove, async (reaction, user) => {
  try {
    await handleReactionRoleChange(reaction, user, "remove");
  } catch (error) {
    console.error(error);
    void sendSystemLog("error", "Ошибка снятия роли по реакции", error.stack || error.message, [
      { name: "Пользователь", value: user ? `${user.tag || user.id} (${user.id})` : "Неизвестно", inline: false }
    ]);
  }
});

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    logInteractionAction(interaction);

    if (interaction.isChatInputCommand() && interaction.commandName === "контракты-панель") {
      if (!isResponsible(interaction.member)) {
        await interaction.reply({ content: "Эту команду может использовать только состав семьи.", flags: MessageFlags.Ephemeral });
        return;
      }

      await interaction.reply({
        embeds: [panelEmbed()],
        components: panelButtons()
      });
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "заявки-панель") {
      if (!isResponsible(interaction.member)) {
        await interaction.reply({ content: "Эту команду может использовать только состав семьи.", flags: MessageFlags.Ephemeral });
        return;
      }

      await interaction.reply({
        embeds: [applicationPanelEmbed()],
        components: applicationPanelButtons()
      });
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "контракты-статистика") {
      await sendStats(interaction);
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "члены-семьи") {
      await sendFamilyMembers(interaction);
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "день-рождения") {
      await sendBirthdays(interaction);
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "расписание") {
      await sendSchedule(interaction);
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "профиль-семьи") {
      await sendFamilyProfile(interaction);
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "топ-семьи") {
      await sendFamilyTop(interaction);
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "команды") {
      await sendCommandsHelp(interaction);
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "бот-дашборд") {
      await sendBotDashboardCommand(interaction);
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "роли-реакции") {
      await createReactionRolesCommand(interaction);
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "игровые-роли") {
      await createGameRolesCommand(interaction);
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "админка") {
      await openDiscordAdmin(interaction);
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "объявление") {
      await openAnnouncementModal(interaction);
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "сообщение") {
      await sendBotPlainMessageCommand(interaction);
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "голосование") {
      await createPollCommand(interaction);
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "техработы") {
      await sendMaintenanceCommand(interaction, false);
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "техработы-готово") {
      await sendMaintenanceCommand(interaction, true);
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "др") {
      await handleBirthdaySetCommand(interaction);
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "чейнджлог") {
      await sendChangelog(interaction);
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "чейнджлог-форма") {
      if (!isResponsible(interaction.member)) {
        await interaction.reply({ content: "Эту команду может использовать только состав семьи.", flags: MessageFlags.Ephemeral });
        return;
      }

      await interaction.showModal(changelogModal());
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "повторить-проверку") {
      await resendReportReviewCommand(interaction);
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "скрин-за-участника") {
      await requestReportForParticipantCommand(interaction);
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "добавить-в-контракт") {
      await addParticipantToContractCommand(interaction);
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "таймер-контракта") {
      await startContractCooldownCommand(interaction);
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "розыгрыш") {
      await createGiveawayCommand(interaction);
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "ивент") {
      await createEventCommand(interaction);
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "итоги-ивента") {
      await finishEventCommand(interaction);
      return;
    }

    if (
      interaction.isButton()
      && interaction.customId.startsWith("admin:")
    ) {
      await handleDiscordAdminButton(interaction);
      return;
    }

    if (
      interaction.isButton()
      && (
        interaction.customId.startsWith(ids.adminDbDeletePrefix)
        || interaction.customId.startsWith(ids.adminDbConfirmDeletePrefix)
      )
    ) {
      await handleDiscordAdminButton(interaction);
      return;
    }

    if (interaction.isStringSelectMenu() && interaction.customId === ids.adminDbTypeSelect) {
      if (!isResponsible(interaction.member)) {
        await interaction.reply({ content: "Эта панель доступна только ответственным.", flags: MessageFlags.Ephemeral });
        return;
      }

      await interaction.update(adminDatabaseRecordsPayload(interaction.values[0]));
      return;
    }

    if (interaction.isUserSelectMenu() && interaction.customId === ids.adminFamilyUserSelect) {
      if (!isResponsible(interaction.member)) {
        await interaction.reply({ content: "Эта панель доступна только ответственным.", flags: MessageFlags.Ephemeral });
        return;
      }

      const userId = interaction.values[0];
      await interaction.update({
        embeds: [
          new EmbedBuilder()
            .setColor(0x8b5cf6)
            .setTitle("Проверь выбранного участника")
            .setDescription(`Discord передал: <@${userId}>\nID: \`${userId}\`\n\nЕсли это нужный человек, нажми кнопку ниже.`)
            .setTimestamp()
        ],
        components: [
          new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setCustomId(`${ids.adminFamilyEditPrefix}${userId}`)
              .setLabel("Открыть форму")
              .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
              .setCustomId(ids.adminFamilyData)
              .setLabel("Назад к списку")
              .setStyle(ButtonStyle.Secondary)
          )
        ],
        allowedMentions: { users: [userId], roles: [], parse: [] },
      });
      return;
    }

    if (interaction.isStringSelectMenu() && interaction.customId.startsWith(ids.adminDbItemSelectPrefix)) {
      if (!isResponsible(interaction.member)) {
        await interaction.reply({ content: "Эта панель доступна только ответственным.", flags: MessageFlags.Ephemeral });
        return;
      }

      const type = interaction.customId.slice(ids.adminDbItemSelectPrefix.length);
      await interaction.update(adminDatabaseRecordPayload(type, interaction.values[0]));
      return;
    }

    if (
      interaction.isButton()
      && (
        interaction.customId.startsWith(ids.familyMembersPrevPrefix)
        || interaction.customId.startsWith(ids.familyMembersNextPrefix)
      )
    ) {
      await changeFamilyMembersPage(interaction);
      return;
    }

    if (
      interaction.isButton()
      && (
        interaction.customId.startsWith(ids.birthdaysPrevPrefix)
        || interaction.customId.startsWith(ids.birthdaysNextPrefix)
      )
    ) {
      await changeBirthdaysPage(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(ids.giveawayJoinPrefix)) {
      await joinGiveaway(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(ids.giveawayParticipantsPrefix)) {
      await showGiveawayParticipants(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(ids.giveawayProofAcceptPrefix)) {
      await decideGiveawayProof(interaction, true);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(ids.giveawayProofRejectPrefix)) {
      await decideGiveawayProof(interaction, false);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(ids.eventJoinPrefix)) {
      await joinEvent(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(ids.eventLeavePrefix)) {
      await leaveEvent(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(ids.eventClosePrefix)) {
      await closeEvent(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(ids.eventParticipantsPrefix)) {
      await showEventParticipants(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(ids.announcementSendPrefix)) {
      await handleAnnouncementSend(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(ids.announcementEditPrefix)) {
      await handleAnnouncementEdit(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(ids.announcementCancelPrefix)) {
      await handleAnnouncementCancel(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(ids.pollVotePrefix)) {
      await votePoll(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(ids.profilePrefix)) {
      await changeFamilyProfilePage(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId === ids.applicationOpen) {
      await interaction.showModal(applicationModal());
      return;
    }

    if (interaction.isModalSubmit() && interaction.customId.startsWith(ids.announcementSubmitPrefix)) {
      await handleAnnouncementSubmit(interaction);
      return;
    }

    if (interaction.isModalSubmit() && interaction.customId === ids.changelogSubmit) {
      await handleChangelogModalSubmit(interaction);
      return;
    }

    if (
      interaction.isModalSubmit()
      && (
        interaction.customId === ids.adminFamilyProfileSubmit
        || interaction.customId.startsWith(ids.adminFamilyProfileSubmitPrefix)
      )
    ) {
      await handleFamilyProfileModalSubmit(interaction);
      return;
    }

    if (interaction.isModalSubmit() && interaction.customId === ids.applicationSubmit) {
      await handleApplicationSubmit(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(ids.applicationTakePrefix)) {
      await takeApplication(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(ids.applicationAcceptPrefix)) {
      await closeApplication(interaction, "accepted");
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(ids.applicationRejectPrefix)) {
      await closeApplication(interaction, "rejected");
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(ids.applicationClosePrefix)) {
      await closeApplication(interaction, "closed");
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(ids.startPrefix)) {
      const contractKey = interaction.customId.slice(ids.startPrefix.length);
      const type = getContractTemplate(contractKey)?.name || contracts[contractKey];

      if (!type) {
        await interaction.reply({ content: "Неизвестный контракт.", flags: MessageFlags.Ephemeral });
        return;
      }

      await sendContractStarted(interaction, type);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(ids.joinPrefix)) {
      await joinContractButton(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(ids.leavePrefix)) {
      await leaveContractButton(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(ids.reportForPrefix)) {
      await requestReportForContract(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(ids.reportResendPrefix)) {
      await resendReportReview(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(ids.reportAcceptPrefix)) {
      await acceptReport(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(ids.reportRejectPrefix)) {
      await rejectReport(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId === ids.reportOpen) {
      await openReportSelect(interaction);
      return;
    }

    if (interaction.isStringSelectMenu() && interaction.customId === ids.reportSelect) {
      await selectReportContract(interaction);
    }
  } catch (error) {
    console.error(error);
    void sendSystemLog("error", "Ошибка обработки команды или кнопки", error.stack || error.message, [
      { name: "Пользователь", value: interaction.user ? `${interaction.user.tag} (${interaction.user.id})` : "Неизвестно", inline: false },
      { name: "Тип", value: interaction.commandName || interaction.customId || interaction.type || "Неизвестно", inline: false }
    ]);

    if (interaction.isRepliable()) {
      const payload = {
        content: "Что-то пошло не так. Проверь консоль бота.",
        flags: MessageFlags.Ephemeral
      };

      if (interaction.deferred || interaction.replied) {
        await interaction.followUp(payload).catch(() => null);
      } else {
        await interaction.reply(payload).catch(() => null);
      }
    }
  }
});

client.on(Events.MessageCreate, async (message) => {
  try {
    if (await handlePendingGiveawayProofMessage(message)) {
      return;
    }

    await handlePendingReportMessage(message);
  } catch (error) {
    console.error(error);
    void sendSystemLog("error", "Ошибка обработки сообщения", error.stack || error.message, [
      { name: "Автор", value: message.author ? `${message.author.tag} (${message.author.id})` : "Неизвестно", inline: false },
      { name: "Канал", value: message.channelId ? `<#${message.channelId}>` : "Неизвестно", inline: false }
    ]);
  }
});

process.on("unhandledRejection", (error) => {
  console.error("Unhandled rejection:", error);
  if (isDiscordNetworkTimeout(error)) {
    reportBotProblem("warn", "Сетевой таймаут Discord", errorDescription(error), [
      { name: "Источник", value: "unhandledRejection", inline: false },
      { name: "Действие", value: "Бот продолжит работу и Discord.js попробует восстановить соединение.", inline: false }
    ]);
    return;
  }

  reportBotError("Непойманная ошибка Promise", error);
});

process.on("uncaughtException", (error) => {
  console.error("Uncaught exception:", error);
  if (isDiscordNetworkTimeout(error)) {
    reportBotProblem("warn", "Сетевой таймаут Discord", errorDescription(error), [
      { name: "Источник", value: "uncaughtException", inline: false },
      { name: "Действие", value: "Бот продолжит работу и Discord.js попробует восстановить соединение.", inline: false }
    ]);
    return;
  }

  reportBotError("Критическая ошибка процесса", error);
});

async function gracefulShutdown(signal) {
  await updateDiscordDashboard("stopping", `Получен сигнал ${signal}. Бот завершает работу.`).catch(() => null);
  process.exit(0);
}

process.once("SIGINT", () => {
  void gracefulShutdown("SIGINT");
});

process.once("SIGTERM", () => {
  void gracefulShutdown("SIGTERM");
});

async function handleBirthdaySetCommand(interaction) {
  // Проверяем, есть ли у пользователя роль TERU
  if (!config.teruRoleId) {
    await interaction.reply({
      content: "Роль TERU не настроена. Обратитесь к администратору.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const member = interaction.member;
  const hasTeruRole = member.roles.cache.has(config.teruRoleId);
  if (!hasTeruRole) {
    await interaction.reply({
      content: "Эта команда доступна только участникам семьи (с ролью TERU).",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const rawDate = interaction.options.getString("дата", true).trim();
  const normalized = normalizeBirthdayDate(rawDate);
  if (!normalized) {
    await interaction.reply({
      content: "Неверный формат даты. Используй ДД.ММ или ДД-ММ, например 25.09",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const [month, day] = normalized.split("-").map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    await interaction.reply({
      content: "Некорректная дата. Убедись, что день и месяц существуют.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const userId = interaction.user.id;
  const displayName = member.displayName || interaction.user.username;
  setBirthday(userId, {
    displayName: displayName,
    date: normalized,
  });

  await refreshBirthdayMessages(interaction.guild);

  const formattedDate = `${String(day).padStart(2, "0")}.${String(month).padStart(2, "0")}`;
  await interaction.reply({
    content: `✅ Твой день рождения (${formattedDate}) сохранён в таблице семьи!`,
    flags: MessageFlags.Ephemeral,
  });

  await updateDiscordDashboard("online").catch(() => null);
}

client.login(config.token);

