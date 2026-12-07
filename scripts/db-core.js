const fs = require("node:fs");
const path = require("node:path");
const { changeLog } = require("../src/logger");

const projectDir = path.join(__dirname, "..");
const dataDir = path.join(projectDir, "data");
const dataPath = path.join(dataDir, "contracts.json");
const backupDir = path.join(dataDir, "backups");

const defaultContractTemplates = {
  metallurgy: {
    key: "metallurgy",
    name: "\u041c\u0435\u0442\u0430\u043b\u043b\u0443\u0440\u0433\u0438\u044f",
    description: "\u041a\u043e\u043d\u0442\u0440\u0430\u043a\u0442 \u0430\u043a\u0442\u0438\u0432\u0435\u043d.\n\n\u041d\u0430\u0436\u043c\u0438 **\u041f\u0440\u0438\u0441\u043e\u0435\u0434\u0438\u043d\u0438\u0442\u044c\u0441\u044f**, \u0435\u0441\u043b\u0438 \u043f\u043e\u043c\u043e\u0433\u0430\u0435\u0448\u044c \u0432\u044b\u043f\u043e\u043b\u043d\u044f\u0442\u044c \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442.",
    participantLimit: 5,
    requiredScreenshots: 5,
    mentionRoleId: "",
    imageTone: "gold",
    imageSubtitle: "\u0420\u0430\u0431\u043e\u0442\u0430\u0435\u043c \u0441 \u043c\u0435\u0442\u0430\u043b\u043b\u043e\u043c",
    enabled: true
  },
  ship_goods: {
    key: "ship_goods",
    name: "\u0422\u043e\u0432\u0430\u0440\u044b \u0441 \u043a\u043e\u0440\u0430\u0431\u043b\u044f",
    description: "\u041a\u043e\u043d\u0442\u0440\u0430\u043a\u0442 \u0430\u043a\u0442\u0438\u0432\u0435\u043d.\n\n\u041d\u0430\u0436\u043c\u0438 **\u041f\u0440\u0438\u0441\u043e\u0435\u0434\u0438\u043d\u0438\u0442\u044c\u0441\u044f**, \u0435\u0441\u043b\u0438 \u043f\u043e\u043c\u043e\u0433\u0430\u0435\u0448\u044c \u0432\u044b\u043f\u043e\u043b\u043d\u044f\u0442\u044c \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442.",
    participantLimit: 5,
    requiredScreenshots: 5,
    mentionRoleId: "",
    imageTone: "cyan",
    imageSubtitle: "\u0413\u0440\u0443\u0437 \u0441 \u043a\u043e\u0440\u0430\u0431\u043b\u044f",
    enabled: true
  }
};

const emptyData = {
  nextContractNumber: 1,
  nextReportNumber: 1,
  nextApplicationNumber: 1,
  nextAnnouncementNumber: 1,
  nextPollNumber: 1,
  contractTemplates: defaultContractTemplates,
  contracts: {},
  contractCooldowns: {},
  scheduledAnnouncements: {},
  polls: {},
  pendingReports: {},
  pendingGiveawayProofs: {},
  reports: {},
  applications: {},
  familyMemberMessages: [],
  birthdayMessages: [],
  familyMemberStaticIds: {},
  familyMemberDisplayNames: {},
  profileStatAdjustments: {},
  birthdays: {},
  birthdaySettings: {
    channelId: "",
    messageTemplate: "С днем рождения, {user}! Желаем счастья, удачи и ярких побед. Сегодня праздник у {name}!",
    messageTemplates: []
  },
  familyWelcomeSettings: {
    channelId: "",
    birthdaysChannelId: "",
    messageTemplate: "Рады видеть тебя, {user}!\n\n**Ник на сервере**\nПоставь ник по форме:\n`Имя в игре | Реальное имя`\nПример: `Yuu | Алексей`\n\n**День рождения**\nНапиши день и месяц рождения в канале {birthdaysChannel}.\nПример: `25.09`"
  },
  nextGiveawayNumber: 1,
  giveaways: {},
  nextEventNumber: 1,
  events: {}
};

function ensureDataFile() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  if (!fs.existsSync(dataPath)) {
    fs.writeFileSync(dataPath, JSON.stringify(emptyData, null, 2));
  }
}

function normalizeData(data) {
  const birthdaySettings = normalizeBirthdaySettings(data.birthdaySettings || {});
  return {
    ...emptyData,
    ...data,
    contractTemplates: {
      ...defaultContractTemplates,
      ...(data.contractTemplates || {})
    },
    nextAnnouncementNumber: data.nextAnnouncementNumber || 1,
    nextPollNumber: data.nextPollNumber || 1,
    contracts: data.contracts || {},
    contractCooldowns: data.contractCooldowns || {},
    scheduledAnnouncements: data.scheduledAnnouncements || {},
    polls: data.polls || {},
    pendingReports: data.pendingReports || {},
    pendingGiveawayProofs: data.pendingGiveawayProofs || {},
    reports: data.reports || {},
    applications: data.applications || {},
    familyMemberMessages: Array.isArray(data.familyMemberMessages) ? data.familyMemberMessages : [],
    birthdayMessages: Array.isArray(data.birthdayMessages) ? data.birthdayMessages : [],
    familyMemberStaticIds: data.familyMemberStaticIds || {},
    familyMemberDisplayNames: data.familyMemberDisplayNames || {},
    profileStatAdjustments: data.profileStatAdjustments || {},
    birthdays: data.birthdays || {},
    birthdaySettings,
    familyWelcomeSettings: {
      ...emptyData.familyWelcomeSettings,
      ...(data.familyWelcomeSettings || {})
    },
    nextGiveawayNumber: data.nextGiveawayNumber || 1,
    giveaways: data.giveaways || {},
    nextEventNumber: data.nextEventNumber || 1,
    events: data.events || {}
  };
}

function splitBirthdayTemplates(value) {
  return String(value || "")
    .split(/\r?\n\s*---\s*\r?\n/g)
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizeBirthdaySettings(settings = {}) {
  const savedTemplates = Array.isArray(settings.messageTemplates)
    ? settings.messageTemplates.map((item) => String(item || "").trim()).filter(Boolean)
    : [];
  const fallbackTemplate = String(settings.messageTemplate || emptyData.birthdaySettings.messageTemplate).trim();
  const templates = savedTemplates.length ? savedTemplates : splitBirthdayTemplates(fallbackTemplate);
  const messageTemplate = templates[0] || fallbackTemplate || emptyData.birthdaySettings.messageTemplate;

  return {
    ...emptyData.birthdaySettings,
    ...settings,
    channelId: String(settings.channelId || "").trim(),
    messageTemplate,
    messageTemplates: templates.length ? templates : [messageTemplate]
  };
}

function readData() {
  ensureDataFile();
  return normalizeData(JSON.parse(fs.readFileSync(dataPath, "utf8")));
}

function writeData(data) {
  fs.writeFileSync(dataPath, JSON.stringify(normalizeData(data), null, 2));
}

function backup() {
  ensureDataFile();
  fs.mkdirSync(backupDir, { recursive: true });

  const stamp = new Date().toISOString()
    .replace(/[-:]/g, "")
    .replace(/\..+$/, "")
    .replace("T", "-");
  const backupPath = path.join(backupDir, `contracts.${stamp}.json`);

  fs.copyFileSync(dataPath, backupPath);
  changeLog("BACKUP", { backupPath });
  return backupPath;
}

function count(value) {
  if (Array.isArray(value)) {
    return value.length;
  }

  if (value && typeof value === "object") {
    return Object.keys(value).length;
  }

  return value;
}

function status() {
  const data = readData();
  return {
    database: dataPath,
    contractTemplates: count(data.contractTemplates),
    scheduledAnnouncements: count(data.scheduledAnnouncements),
    polls: count(data.polls),
    nextContractNumber: data.nextContractNumber,
    nextReportNumber: data.nextReportNumber,
    contractCooldowns: count(data.contractCooldowns),
    nextApplicationNumber: data.nextApplicationNumber,
    nextGiveawayNumber: data.nextGiveawayNumber,
    contracts: count(data.contracts),
    pendingReports: count(data.pendingReports),
    reports: count(data.reports),
    applications: count(data.applications),
    familyMemberMessages: count(data.familyMemberMessages),
    birthdayMessages: count(data.birthdayMessages),
    familyMemberStaticIds: count(data.familyMemberStaticIds),
    familyMemberDisplayNames: count(data.familyMemberDisplayNames),
    profileStatAdjustments: count(data.profileStatAdjustments),
    birthdays: count(data.birthdays),
    giveaways: count(data.giveaways),
    events: count(data.events),
    nextEventNumber: data.nextEventNumber
  };
}

function attentionItems() {
  const data = readData();
  const contracts = Object.values(data.contracts || {});
  const reports = Object.values(data.reports || {});
  const scheduledAnnouncements = Object.values(data.scheduledAnnouncements || {});
  const polls = Object.values(data.polls || {});
  const giveaways = Object.values(data.giveaways || {});
  const events = Object.values(data.events || {});
  const birthdays = Object.values(data.birthdays || {});
  const staticIds = data.familyMemberStaticIds || {};
  const displayNames = data.familyMemberDisplayNames || {};

  const familyIds = new Set([
    ...birthdays.map((item) => String(item.userId || item.id || "")).filter(Boolean),
    ...Object.keys(staticIds),
    ...Object.keys(displayNames)
  ]);

  return [
    {
      title: "Отчеты ждут проверки",
      count: reports.filter((item) => item.status === "pending").length,
      href: "/records?type=reports",
      hint: "Нужно принять или отклонить отчет."
    },
    {
      title: "Активные контракты",
      count: contracts.filter((item) => ["active", "started", "pending_report", "review"].includes(item.status)).length,
      href: "/records?type=contracts",
      hint: "Контракты, которые еще не закрыты."
    },
    {
      title: "Таймеры контрактов",
      count: count(data.contractCooldowns),
      href: "/records?type=contractCooldowns",
      hint: "Ручные КД, которые сейчас идут."
    },
    {
      title: "Запланированные объявления",
      count: scheduledAnnouncements.filter((item) => item.status === "scheduled").length,
      href: "/announcements",
      hint: "Сообщения, которые бот отправит позже."
    },
    {
      title: "Активные голосования",
      count: polls.filter((item) => item.status === "active").length,
      href: "/records?type=polls",
      hint: "Голосования, которые еще открыты."
    },
    {
      title: "Активные розыгрыши",
      count: giveaways.filter((item) => item.status === "active").length,
      href: "/records?type=giveaways",
      hint: "Розыгрыши, где еще идет участие."
    },
    {
      title: "Активные ивенты",
      count: events.filter((item) => item.status === "active").length,
      href: "/records?type=events",
      hint: "Ивенты, где еще идет запись."
    },
    {
      title: "Дни рождения без даты",
      count: birthdays.filter((item) => !item.date).length,
      href: "/birthdays",
      hint: "Участники есть в базе, но дата не заполнена."
    },
    {
      title: "Без игрового ID",
      count: [...familyIds].filter((id) => !staticIds[id]).length,
      href: "/family",
      hint: "Можно дописать статик вручную."
    },
    {
      title: "Без ручного ника",
      count: [...familyIds].filter((id) => !displayNames[id]).length,
      href: "/family",
      hint: "Можно дописать красивый ник вручную."
    }
  ];
}

function normalizeContractTemplate(key, template = {}) {
  const base = defaultContractTemplates[key] || {};
  const normalized = {
    ...base,
    ...template,
    key: template.key || key
  };

  normalized.name = String(normalized.name || key).trim();
  normalized.description = String(normalized.description || "").trim();
  normalized.participantLimit = Math.max(1, Math.min(25, Number(normalized.participantLimit) || 5));
  normalized.requiredScreenshots = Math.max(1, Math.min(25, Number(normalized.requiredScreenshots) || normalized.participantLimit || 5));
  normalized.mentionRoleId = String(normalized.mentionRoleId || "").trim();
  normalized.imageTone = ["violet", "cyan", "gold"].includes(normalized.imageTone) ? normalized.imageTone : "violet";
  normalized.imageSubtitle = String(normalized.imageSubtitle || "").trim();
  normalized.enabled = normalized.enabled !== false;

  return normalized;
}

function listContractTemplates() {
  const data = readData();
  return Object.entries(data.contractTemplates || {}).map(([key, template]) => normalizeContractTemplate(key, template));
}

function setContractTemplates(templates) {
  const data = readData();
  const backupPath = backup();
  const next = {};

  for (const [key, template] of Object.entries(templates || {})) {
    next[key] = normalizeContractTemplate(key, template);
  }

  data.contractTemplates = {
    ...defaultContractTemplates,
    ...next
  };

  writeData(data);
  changeLog("CONTRACT_TEMPLATES_UPDATE", { backupPath });
  return { backupPath, message: "Contract templates saved." };
}

function listStaticIds() {
  const data = readData();
  const userIds = new Set([
    ...Object.keys(data.familyMemberStaticIds || {}),
    ...Object.keys(data.familyMemberDisplayNames || {})
  ]);

  return [...userIds].map((userId) => ({
    userId,
    staticId: data.familyMemberStaticIds?.[userId] || "",
    displayName: data.familyMemberDisplayNames?.[userId] || ""
  }));
}

function setFamilyMemberMeta(userId, { staticId = "", displayName = "" }) {
  if (!userId) {
    throw new Error("Discord user ID is required.");
  }

  const data = readData();
  const backupPath = backup();
  data.familyMemberStaticIds = data.familyMemberStaticIds || {};
  data.familyMemberDisplayNames = data.familyMemberDisplayNames || {};
  const cleanUserId = String(userId).trim();

  if (String(staticId || "").trim()) {
    data.familyMemberStaticIds[cleanUserId] = String(staticId).trim();
  } else {
    delete data.familyMemberStaticIds[cleanUserId];
  }

  if (String(displayName || "").trim()) {
    data.familyMemberDisplayNames[cleanUserId] = String(displayName).trim();
  } else {
    delete data.familyMemberDisplayNames[cleanUserId];
  }

  writeData(data);
  changeLog("FAMILY_MEMBER_META_SAVE", {
    userId: cleanUserId,
    staticId: String(staticId || "").trim(),
    displayName: String(displayName || "").trim(),
    backupPath
  });
  return { backupPath, message: `Member data saved for ${userId}.` };
}

function setStaticId(userId, staticId) {
  return setFamilyMemberMeta(userId, { staticId });
}

function setFamilyMembersMeta(entries) {
  const data = readData();
  const backupPath = backup();
  data.familyMemberStaticIds = data.familyMemberStaticIds || {};
  data.familyMemberDisplayNames = data.familyMemberDisplayNames || {};
  let saved = 0;

  for (const [userId, meta] of Object.entries(entries)) {
    if (!userId) {
      continue;
    }

    const cleanUserId = String(userId).trim();
    const staticId = meta?.staticId;
    const displayName = meta?.displayName;

    if (String(staticId || "").trim()) {
      data.familyMemberStaticIds[cleanUserId] = String(staticId).trim();
    } else {
      delete data.familyMemberStaticIds[cleanUserId];
    }

    if (String(displayName || "").trim()) {
      data.familyMemberDisplayNames[cleanUserId] = String(displayName).trim();
    } else {
      delete data.familyMemberDisplayNames[cleanUserId];
    }

    saved += 1;
  }

  writeData(data);
  changeLog("FAMILY_MEMBERS_META_SAVE", { saved, backupPath });
  return { backupPath, message: `Member data saved: ${saved}.` };
}

function setStaticIds(entries) {
  return setFamilyMembersMeta(Object.fromEntries(
    Object.entries(entries).map(([userId, staticId]) => [userId, { staticId }])
  ));
}

function normalizeBirthdayDate(value) {
  const text = String(value || "").trim();
  if (!text) {
    return "";
  }

  const iso = text.match(/^\d{4}-(\d{2})-(\d{2})$/);
  if (iso) {
    return `${iso[1]}-${iso[2]}`;
  }

  const match = text.match(/^(\d{1,2})[.\-/](\d{1,2})$/);
  if (!match) {
    return "";
  }

  const day = Number(match[1]);
  const month = Number(match[2]);

  if (day < 1 || day > 31 || month < 1 || month > 12) {
    return "";
  }

  return `${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function formatBirthdayDate(value) {
  const match = String(value || "").match(/^(\d{2})-(\d{2})$/);
  return match ? `${match[2]}.${match[1]}` : "";
}

function normalizeContract(contract) {
  return {
    ...contract,
    participants: Array.isArray(contract.participants) && contract.participants.length
      ? contract.participants
      : [contract.userId].filter(Boolean),
    reportSubmissions: contract.reportSubmissions || {}
  };
}

function numberValue(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.trunc(number) : 0;
}

function statAdjustment(data, userId, key, period = "all") {
  return numberValue(data.profileStatAdjustments?.[userId]?.[key]?.[period]);
}

function addNonNegative(value, adjustment) {
  return Math.max(0, value + adjustment);
}

function collectProfileUserIds(data) {
  const ids = new Set([
    ...Object.keys(data.familyMemberStaticIds || {}),
    ...Object.keys(data.familyMemberDisplayNames || {}),
    ...Object.keys(data.birthdays || {}),
    ...Object.keys(data.profileStatAdjustments || {})
  ]);

  for (const contract of Object.values(data.contracts || {})) {
    const normalized = normalizeContract(contract);
    if (normalized.userId) ids.add(normalized.userId);
    for (const userId of normalized.participants) ids.add(userId);
  }

  for (const giveaway of Object.values(data.giveaways || {})) {
    for (const userId of Array.isArray(giveaway.participants) ? giveaway.participants : []) ids.add(userId);
    if (giveaway.winnerId) ids.add(giveaway.winnerId);
  }

  return [...ids];
}

function profileRawStats(data, userId) {
  const contracts = Object.values(data.contracts || {}).map(normalizeContract);
  const userContracts = contracts.filter((contract) => contract.participants.includes(userId));
  const acceptedReports = Object.values(data.reports || {}).filter((report) => {
    const contract = contracts.find((item) => item.id === report.contractId);
    return report.status === "accepted" && contract?.participants.includes(userId);
  });
  const giveaways = Object.values(data.giveaways || {});

  return {
    contractsStarted: contracts.filter((contract) => contract.userId === userId).length,
    contractsParticipated: userContracts.length,
    acceptedReports: acceptedReports.length,
    giveawayParticipated: giveaways.filter((giveaway) => Array.isArray(giveaway.participants) && giveaway.participants.includes(userId)).length,
    giveawayWins: giveaways.filter((giveaway) => giveaway.winnerId === userId).length
  };
}

function listProfileStats() {
  const data = readData();
  return collectProfileUserIds(data).map((userId) => {
    const raw = profileRawStats(data, userId);
    const adjustments = data.profileStatAdjustments?.[userId] || {};
    const total = Object.fromEntries(Object.keys(raw).map((key) => [
      key,
      addNonNegative(raw[key], statAdjustment(data, userId, key, "all"))
    ]));

    return {
      userId,
      displayName: data.familyMemberDisplayNames?.[userId] || data.birthdays?.[userId]?.displayName || "",
      staticId: data.familyMemberStaticIds?.[userId] || "",
      birthday: formatBirthdayDate(data.birthdays?.[userId]?.date || ""),
      raw,
      adjustments,
      total
    };
  }).sort((left, right) => {
    return (right.total.contractsParticipated - left.total.contractsParticipated)
      || String(left.displayName || left.userId).localeCompare(String(right.displayName || right.userId), "ru");
  });
}

function setProfileStats(userId, values) {
  const cleanUserId = String(userId || "").trim();
  if (!cleanUserId) {
    throw new Error("Discord user ID is required.");
  }

  const data = readData();
  const backupPath = backup();
  data.profileStatAdjustments = data.profileStatAdjustments || {};
  data.profileStatAdjustments[cleanUserId] = data.profileStatAdjustments[cleanUserId] || {};

  for (const key of ["contractsStarted", "contractsParticipated", "acceptedReports", "giveawayParticipated", "giveawayWins"]) {
    data.profileStatAdjustments[cleanUserId][key] = data.profileStatAdjustments[cleanUserId][key] || {};
    for (const period of ["all", "month", "week"]) {
      data.profileStatAdjustments[cleanUserId][key][period] = numberValue(values?.[`${key}_${period}`]);
    }
  }

  writeData(data);
  changeLog("PROFILE_STATS_SAVE", { userId: cleanUserId, backupPath });
  return { backupPath, message: `Profile stats saved for ${cleanUserId}.` };
}

function listBirthdays() {
  return Object.values(readData().birthdays || {})
    .map((birthday) => ({
      ...birthday,
      dateText: formatBirthdayDate(birthday.date)
    }))
    .sort((left, right) => String(left.date || "").localeCompare(String(right.date || "")));
}

function getBirthdaySettings() {
  return readData().birthdaySettings;
}

function setBirthdaySettings(settings) {
  const data = readData();
  const backupPath = backup();
  const templates = Array.isArray(settings.messageTemplates)
    ? settings.messageTemplates.map((item) => String(item || "").trim()).filter(Boolean)
    : splitBirthdayTemplates(settings.messageTemplate);
  const messageTemplate = templates[0] || String(settings.messageTemplate || emptyData.birthdaySettings.messageTemplate).trim();
  data.birthdaySettings = {
    ...data.birthdaySettings,
    channelId: String(settings.channelId || "").trim(),
    messageTemplate,
    messageTemplates: templates.length ? templates : [messageTemplate]
  };

  writeData(data);
  changeLog("BIRTHDAY_SETTINGS_SAVE", { backupPath });
  return { backupPath, message: "Настройки поздравлений сохранены." };
}

function getFamilyWelcomeSettings() {
  return readData().familyWelcomeSettings;
}

function setFamilyWelcomeSettings(settings) {
  const data = readData();
  const backupPath = backup();
  data.familyWelcomeSettings = {
    ...data.familyWelcomeSettings,
    channelId: String(settings.channelId || "").trim(),
    birthdaysChannelId: String(settings.birthdaysChannelId || "").trim(),
    messageTemplate: String(settings.messageTemplate || emptyData.familyWelcomeSettings.messageTemplate).trim()
  };

  writeData(data);
  changeLog("FAMILY_WELCOME_SETTINGS_SAVE", { backupPath });
  return { backupPath, message: "Настройки приветствия TERU сохранены." };
}

function setBirthdays(entries) {
  const data = readData();
  const backupPath = backup();
  let saved = 0;

  for (const [userId, entry] of Object.entries(entries)) {
    const cleanUserId = String(userId || "").trim();
    if (!cleanUserId) {
      continue;
    }

    const birthdayDate = normalizeBirthdayDate(entry?.date);
    data.birthdays[cleanUserId] = {
      ...(data.birthdays[cleanUserId] || {}),
      userId: cleanUserId,
      displayName: String(entry?.displayName || "").trim(),
      date: birthdayDate,
      updatedAt: new Date().toISOString()
    };

    if (!data.birthdays[cleanUserId].createdAt) {
      data.birthdays[cleanUserId].createdAt = new Date().toISOString();
    }

    saved += 1;
  }

  writeData(data);
  changeLog("BIRTHDAYS_SAVE", { saved, backupPath });
  return { backupPath, message: `Дни рождения сохранены: ${saved}.` };
}

function setBirthday(userId, entry) {
  return setBirthdays({ [userId]: entry });
}

function short(value, max = 70) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max - 3)}...` : text;
}

function formatDate(value) {
  if (!value) {
    return "";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function statusLabel(value) {
  return {
    open: "Ожидает рассмотрения",
    in_review: "На рассмотрении",
    accepted: "Принята",
    rejected: "Отклонена",
    closed: "Закрыта",
    active: "Активен",
    pending_review: "На проверке",
    approved: "Принят",
    denied: "Отклонен",
    completed: "Завершен",
    cancelled: "Отменен",
    scheduled: "Запланирован",
    ended: "Завершен"
  }[value] || value || "";
}

function list(type) {
  const data = readData();

  if (type === "contracts") {
    return Object.values(data.contracts).map((contract) => ({
      id: contract.id,
      type: contract.type,
      status: contract.status,
      participants: Array.isArray(contract.participants) ? contract.participants.length : 0,
      reportId: contract.reportId || "",
      startedAt: contract.startedAt || ""
    }));
  }

  if (type === "contractCooldowns") {
    return Object.values(data.contractCooldowns || {}).map((cooldown) => ({
      id: cooldown.type,
      type: cooldown.type,
      status: cooldown.status || "active",
      endsAt: cooldown.endsAt || "",
      createdBy: cooldown.createdBy || "",
      channelId: cooldown.channelId || "",
      messageId: cooldown.messageId || "",
      pingMessageId: cooldown.pingMessageId || "",
      createdAt: cooldown.createdAt || ""
    }));
  }

  if (type === "reports") {
    return Object.values(data.reports).map((report) => ({
      id: report.id,
      contractId: report.contractId,
      status: report.status,
      userId: report.userId || "",
      screenshots: Array.isArray(report.screenshots) ? report.screenshots.length : 0,
      createdAt: report.createdAt || ""
    }));
  }

  if (type === "applications") {
    return Object.values(data.applications).map((application) => ({
      id: application.id,
      number: application.number || application.id,
      statusText: statusLabel(application.status),
      userId: application.userId,
      nickname: short(application.answers?.nickname, 80),
      age: short(application.answers?.age, 40),
      online: short(application.answers?.online, 90),
      experience: short(application.answers?.experience, 140),
      reason: short(application.answers?.reason, 160),
      reviewerId: application.reviewerId || "",
      handledBy: application.handledBy || "",
      messageId: application.messageId || "",
      channelId: application.channelId || "",
      createdAtText: formatDate(application.createdAt),
      reviewedAtText: formatDate(application.reviewedAt),
      closedAtText: formatDate(application.closedAt)
    }));
  }

  if (type === "giveaways") {
    return Object.values(data.giveaways).map((giveaway) => ({
      id: giveaway.id,
      status: giveaway.status,
      prize: short(giveaway.prize),
      participants: Array.isArray(giveaway.participants) ? giveaway.participants.length : 0,
      winnerId: giveaway.winnerId || "",
      endsAt: giveaway.endsAt || ""
    }));
  }

  if (type === "events") {
    return Object.values(data.events || {}).map((event) => ({
      id: event.id,
      status: event.status,
      title: short(event.title),
      participants: Array.isArray(event.participants) ? event.participants.length : 0,
      participantLimit: event.participantLimit || 0,
      winnerId: event.winnerId || "",
      resultText: short(event.resultText || ""),
      startsAt: event.startsAt || ""
    }));
  }

  throw new Error(`Unknown list type: ${type}`);
}

function collectionName(type) {
  const map = {
    contract: "contracts",
    contractCooldown: "contractCooldowns",
    report: "reports",
    application: "applications",
    giveaway: "giveaways",
    event: "events"
  };

  return map[type] || null;
}

function getItem(type, id) {
  const collection = collectionName(type);
  if (!collection) {
    throw new Error(`Unknown item type: ${type}`);
  }

  return readData()[collection][id] || null;
}

function updateItem(type, id, item) {
  const collection = collectionName(type);
  if (!collection) {
    throw new Error(`Unknown item type: ${type}`);
  }

  const data = readData();
  if (!data[collection][id]) {
    return { backupPath: backup(), message: `${type} ${id} not found.` };
  }

  const backupPath = backup();
  data[collection][id] = {
    ...item,
    id: String(item.id || id),
    updatedAt: new Date().toISOString()
  };

  if (String(data[collection][id].id) !== String(id)) {
    delete data[collection][id];
    data[collection][String(item.id)] = {
      ...item,
      id: String(item.id),
      updatedAt: new Date().toISOString()
    };
  }

  writeData(data);
  changeLog("ITEM_SAVE", { type, id, newId: String(item.id || id), backupPath });
  return { backupPath, message: `Saved ${type} ${id}.` };
}

const sections = {
  contracts(data) {
    data.nextContractNumber = 1;
    data.nextReportNumber = 1;
    data.contracts = {};
    data.pendingReports = {};
    data.reports = {};
  },
  contractCooldowns(data) {
    data.contractCooldowns = {};
  },
  reports(data) {
    data.nextReportNumber = 1;
    data.pendingReports = {};
    data.reports = {};
    for (const contract of Object.values(data.contracts || {})) {
      contract.status = "started";
      contract.reportId = null;
      contract.reportedBy = null;
      contract.reportSubmissions = {};
    }
  },
  applications(data) {
    data.nextApplicationNumber = 1;
    data.applications = {};
  },
  giveaways(data) {
    data.nextGiveawayNumber = 1;
    data.giveaways = {};
  },
  events(data) {
    data.nextEventNumber = 1;
    data.events = {};
  },
  familyListMessages(data) {
    data.familyMemberMessages = [];
  },
  birthdayListMessages(data) {
    data.birthdayMessages = [];
  },
  pendingReports(data) {
    data.pendingReports = {};
  },
  profileStatAdjustments(data) {
    data.profileStatAdjustments = {};
  },
  birthdays(data) {
    data.birthdays = {};
    data.birthdaySettings = { ...emptyData.birthdaySettings };
  }
};

function clearSection(section) {
  const data = readData();
  const backupPath = backup();

  if (section === "all") {
    writeData(emptyData);
    changeLog("SECTION_CLEAR", { section, backupPath });
    return { backupPath, message: "Cleared all database sections." };
  }

  const handler = sections[section];
  if (!handler) {
    throw new Error(`Unknown section: ${section}`);
  }

  handler(data);
  writeData(data);
  changeLog("SECTION_CLEAR", { section, backupPath });
  return { backupPath, message: `Cleared section: ${section}` };
}

function deleteItem(type, id) {
  const data = readData();
  const backupPath = backup();

  if (type === "contract") {
    const contract = data.contracts[id];
    if (!contract) {
      return { backupPath, message: `Contract ${id} not found.` };
    }

    if (contract.reportId) {
      delete data.reports[contract.reportId];
    }

    for (const [reportId, report] of Object.entries(data.reports || {})) {
      if (report.contractId === id) {
        delete data.reports[reportId];
      }
    }

    for (const [userId, pending] of Object.entries(data.pendingReports || {})) {
      if (pending.contractId === id) {
        delete data.pendingReports[userId];
      }
    }

    delete data.contracts[id];
    writeData(data);
    changeLog("ITEM_DELETE", { type, id, backupPath });
    return { backupPath, message: `Deleted contract ${id} and linked report data.` };
  }

  if (type === "contractCooldown") {
    if (!data.contractCooldowns?.[id]) {
      return { backupPath, message: `Contract cooldown ${id} not found.` };
    }

    delete data.contractCooldowns[id];
    writeData(data);
    changeLog("ITEM_DELETE", { type, id, backupPath });
    return { backupPath, message: `Deleted contract cooldown ${id}.` };
  }

  if (type === "report") {
    const report = data.reports[id];
    if (!report) {
      return { backupPath, message: `Report ${id} not found.` };
    }

    const contract = data.contracts[report.contractId];
    if (contract) {
      contract.status = "started";
      contract.reportId = null;
      contract.reportedBy = null;
      contract.reportSubmissions = {};
      contract.updatedAt = new Date().toISOString();
    }

    delete data.reports[id];
    writeData(data);
    changeLog("ITEM_DELETE", { type, id, backupPath });
    return { backupPath, message: `Deleted report ${id}.` };
  }

  if (type === "application") {
    if (!data.applications[id]) {
      return { backupPath, message: `Application ${id} not found.` };
    }

    delete data.applications[id];
    writeData(data);
    changeLog("ITEM_DELETE", { type, id, backupPath });
    return { backupPath, message: `Deleted application ${id}.` };
  }

  if (type === "giveaway") {
    if (!data.giveaways[id]) {
      return { backupPath, message: `Giveaway ${id} not found.` };
    }

    delete data.giveaways[id];
    writeData(data);
    changeLog("ITEM_DELETE", { type, id, backupPath });
    return { backupPath, message: `Deleted giveaway ${id}.` };
  }

  if (type === "event") {
    if (!data.events?.[id]) {
      return { backupPath, message: `Event ${id} not found.` };
    }

    delete data.events[id];
    writeData(data);
    changeLog("ITEM_DELETE", { type, id, backupPath });
    return { backupPath, message: `Deleted event ${id}.` };
  }

  throw new Error(`Unknown delete type: ${type}`);
}

module.exports = {
  attentionItems,
  backup,
  clearSection,
  dataPath,
  deleteItem,
  getItem,
  getBirthdaySettings,
  getFamilyWelcomeSettings,
  list,
  listBirthdays,
  listContractTemplates,
  listProfileStats,
  status,
  listStaticIds,
  setBirthday,
  setBirthdaySettings,
  setBirthdays,
  setContractTemplates,
  setProfileStats,
  setFamilyWelcomeSettings,
  setFamilyMemberMeta,
  setFamilyMembersMeta,
  setStaticId,
  setStaticIds,
  updateItem
};
