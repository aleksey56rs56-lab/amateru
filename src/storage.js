const fs = require("node:fs");
const path = require("node:path");
const { changeLog } = require("./logger");

const dataDir = path.join(__dirname, "..", "data");
const dataPath = path.join(dataDir, "contracts.json");
const requiredReportParticipants = 5;

const defaultContractTemplates = {
  metallurgy: {
    key: "metallurgy",
    name: "Металлургия",
    description: "Контракт активен.\n\nНажми **Присоединиться**, если помогаешь выполнять контракт.",
    participantLimit: 5,
    requiredScreenshots: 5,
    mentionRoleId: "",
    imageTone: "gold",
    imageSubtitle: "Работаем с металлом",
    enabled: true
  },
  ship_goods: {
    key: "ship_goods",
    name: "Товары с корабля",
    description: "Контракт активен.\n\nНажми **Присоединиться**, если помогаешь выполнять контракт.",
    participantLimit: 5,
    requiredScreenshots: 5,
    mentionRoleId: "",
    imageTone: "cyan",
    imageSubtitle: "Груз с корабля",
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
  events: {},
  nextReactionRolePanelNumber: 1,
  reactionRolePanels: {},
  systemDashboard: {
    channelId: "",
    messageId: "",
    updatedAt: ""
  }
};

function ensureDataFile() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  if (!fs.existsSync(dataPath)) {
    fs.writeFileSync(dataPath, JSON.stringify(emptyData, null, 2));
    return;
  }

  const stat = fs.statSync(dataPath);
  if (!stat.size && stat.isFile()) {
    fs.writeFileSync(dataPath, JSON.stringify(emptyData, null, 2));
  }
}

function findLatestBackup() {
  const backupDir = path.join(dataDir, "backups");
  if (!fs.existsSync(backupDir)) {
    return null;
  }

  const entries = fs.readdirSync(backupDir)
    .filter((name) => name.startsWith("contracts.") && name.endsWith(".json"))
    .map((name) => {
      const fullPath = path.join(backupDir, name);
      const stat = fs.statSync(fullPath);
      return { name, fullPath, size: stat.size, mtime: stat.mtimeMs };
    })
    .filter((entry) => entry.size > 0)
    .sort((a, b) => b.mtime - a.mtime);

  return entries.length ? entries[0] : null;
}

function readData() {
  ensureDataFile();
  const raw = fs.readFileSync(dataPath, "utf8");
  try {
    return normalizeData(JSON.parse(raw));
  } catch (err) {
    changeLog("BOT_DATA_READ_ERROR", { error: String(err && err.message ? err.message : err) });
    const backup = findLatestBackup();
    if (backup) {
      try {
        const backupRaw = fs.readFileSync(backup.fullPath, "utf8");
        const parsed = JSON.parse(backupRaw);
        fs.writeFileSync(dataPath, backupRaw);
        changeLog("BOT_DATA_RECOVERED", { backup: backup.name });
        return normalizeData(parsed);
      } catch (backupErr) {
        changeLog("BOT_DATA_RECOVER_FAILED", { backup: backup.name, error: String(backupErr && backupErr.message ? backupErr.message : backupErr) });
      }
    }
    fs.writeFileSync(dataPath, JSON.stringify(emptyData, null, 2));
    return normalizeData(emptyData);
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
    events: data.events || {},
    nextReactionRolePanelNumber: data.nextReactionRolePanelNumber || 1,
    reactionRolePanels: data.reactionRolePanels || {},
    systemDashboard: {
      ...emptyData.systemDashboard,
      ...(data.systemDashboard || {})
    }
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

function writeData(data) {
  ensureDataFile();
  fs.writeFileSync(dataPath, JSON.stringify(normalizeData(data), null, 2));
  const caller = new Error().stack?.split("\n")[2]?.trim().replace(/^at\s+/, "") || "unknown";
  changeLog("BOT_DATA_WRITE", { caller });
}

function backupData(reason = "manual") {
  ensureDataFile();
  const backupDir = path.join(dataDir, "backups");
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  const stamp = new Date().toISOString()
    .replace(/[-:]/g, "")
    .replace(/\..+$/, "")
    .replace("T", "-");
  const backupPath = path.join(backupDir, `contracts.${stamp}.${reason}.json`);
  fs.copyFileSync(dataPath, backupPath);
  changeLog("BOT_DATA_BACKUP", { backupPath, reason });
  return backupPath;
}

function createContract(type, userId, messageId = null) {
  const data = readData();
  const id = String(data.nextContractNumber);
  const template = Object.values(data.contractTemplates || {}).find((item) => item.name === type) || null;

  data.nextContractNumber += 1;
  data.contracts[id] = {
    id,
    type,
    templateKey: template?.key || null,
    participantLimit: Number(template?.participantLimit) || 5,
    requiredScreenshots: Number(template?.requiredScreenshots) || requiredReportParticipants,
    imageTone: template?.imageTone || null,
    imageSubtitle: template?.imageSubtitle || "",
    userId,
    participants: [userId],
    reportSubmissions: {},
    messageId,
    cardImage: true,
    status: "started",
    startedAt: new Date().toISOString()
  };

  writeData(data);
  return data.contracts[id];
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

function getContractTemplate(keyOrName) {
  const value = String(keyOrName || "");
  return listContractTemplates().find((template) => template.key === value || template.name === value) || null;
}

function updateContractTemplates(templates) {
  const data = readData();
  const next = {};

  for (const [key, template] of Object.entries(templates || {})) {
    next[key] = normalizeContractTemplate(key, template);
  }

  data.contractTemplates = {
    ...defaultContractTemplates,
    ...next
  };

  writeData(data);
  return listContractTemplates();
}

function listStartedContracts(limit = 25) {
  const data = readData();

  return Object.values(data.contracts)
    .map(normalizeContract)
    .filter((contract) => contract.status === "started")
    .sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt))
    .slice(0, limit);
}

function findActiveContractByType(type) {
  const data = readData();

  return Object.values(data.contracts)
    .map(normalizeContract)
    .find((contract) => {
      return contract.type === type && ["started", "pending_report"].includes(contract.status);
    }) || null;
}

function listActiveContractsByType(type) {
  const data = readData();

  return Object.values(data.contracts)
    .map(normalizeContract)
    .filter((contract) => {
      return contract.type === type && ["started", "pending_report"].includes(contract.status);
    })
    .sort((left, right) => new Date(left.startedAt) - new Date(right.startedAt));
}

function listContractsReadyForReport() {
  const data = readData();

  return Object.values(data.contracts)
    .map(normalizeContract)
    .filter((contract) => {
      return contract.status === "started"
        && contract.participants.length >= requiredReportParticipants
        && getMissingReportParticipants(contract).length === 0;
    });
}

function getContract(contractId) {
  const contract = readData().contracts[contractId] || null;

  if (!contract) {
    return null;
  }

  return normalizeContract(contract);
}

function normalizeContract(contract) {
  return {
    ...contract,
    participants: Array.isArray(contract.participants) && contract.participants.length
      ? contract.participants
      : [contract.userId].filter(Boolean),
    participantLimit: Math.max(1, Number(contract.participantLimit) || 5),
    requiredScreenshots: Math.max(1, Number(contract.requiredScreenshots) || requiredReportParticipants),
    reportSubmissions: contract.reportSubmissions || {},
    cardImage: Boolean(contract.cardImage),
    cleanupMessages: Array.isArray(contract.cleanupMessages) ? contract.cleanupMessages : []
  };
}

function updateContract(contractId, patch) {
  const data = readData();

  if (!data.contracts[contractId]) {
    return null;
  }

  data.contracts[contractId] = {
    ...data.contracts[contractId],
    ...patch,
    updatedAt: new Date().toISOString()
  };

  writeData(data);
  return data.contracts[contractId];
}

function joinContract(contractId, userId, limit = 5) {
  const data = readData();
  const contract = data.contracts[contractId];

  if (!contract) {
    return { ok: false, reason: "not_found", contract: null };
  }

  if (contract.status !== "started") {
    return { ok: false, reason: "not_active", contract: normalizeContract(contract) };
  }

  const participants = normalizeContract(contract).participants;

  if (participants.includes(userId)) {
    return { ok: true, reason: "already_joined", contract: normalizeContract(contract) };
  }

  if (participants.length >= limit) {
    return { ok: false, reason: "full", contract: normalizeContract(contract) };
  }

  data.contracts[contractId] = {
    ...contract,
    participants: [...participants, userId],
    updatedAt: new Date().toISOString()
  };

  writeData(data);
  return { ok: true, reason: "joined", contract: normalizeContract(data.contracts[contractId]) };
}

function leaveContract(contractId, userId) {
  const data = readData();
  const contract = data.contracts[contractId];

  if (!contract) {
    return { ok: false, reason: "not_found", contract: null };
  }

  if (contract.status !== "started") {
    return { ok: false, reason: "not_active", contract: normalizeContract(contract) };
  }

  const participants = normalizeContract(contract).participants;

  if (!participants.includes(userId)) {
    return { ok: false, reason: "not_participant", contract: normalizeContract(contract) };
  }

  if (contract.userId === userId) {
    return { ok: false, reason: "owner", contract: normalizeContract(contract) };
  }

  data.contracts[contractId] = {
    ...contract,
    participants: participants.filter((participantId) => participantId !== userId),
    reportSubmissions: Object.fromEntries(
      Object.entries(normalizeContract(contract).reportSubmissions)
        .filter(([participantId]) => participantId !== userId)
    ),
    updatedAt: new Date().toISOString()
  };

  writeData(data);
  return { ok: true, reason: "left", contract: normalizeContract(data.contracts[contractId]) };
}

function getStatsCutoff(period) {
  const now = Date.now();

  if (period === "week") {
    return now - 7 * 24 * 60 * 60 * 1000;
  }

  if (period === "month") {
    return now - 30 * 24 * 60 * 60 * 1000;
  }

  return null;
}

function statAdjustment(data, userId, key, period = "all") {
  const value = data.profileStatAdjustments?.[userId]?.[key]?.[period];
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function applyCountAdjustment(value, adjustment) {
  return Math.max(0, value + adjustment);
}

function getParticipantStats(period = "all") {
  const data = readData();
  const stats = new Map();
  const cutoff = getStatsCutoff(period);

  for (const contract of Object.values(data.contracts)) {
    const normalizedContract = normalizeContract(contract);
    const startedAt = new Date(normalizedContract.startedAt).getTime();

    if (cutoff && (!Number.isFinite(startedAt) || startedAt < cutoff)) {
      continue;
    }

    for (const userId of normalizedContract.participants) {
      stats.set(userId, (stats.get(userId) || 0) + 1);
    }
  }

  for (const userId of Object.keys(data.profileStatAdjustments || {})) {
    const adjustment = statAdjustment(data, userId, "contractsParticipated", period);
    if (adjustment) {
      stats.set(userId, applyCountAdjustment(stats.get(userId) || 0, adjustment));
    }
  }

  return [...stats.entries()]
    .filter(([, count]) => count > 0)
    .map(([userId, count]) => ({ userId, count }))
    .sort((a, b) => b.count - a.count || a.userId.localeCompare(b.userId));
}

function getGiveawayStats(period = "all") {
  const data = readData();
  const stats = new Map();
  const cutoff = getStatsCutoff(period);

  function ensure(userId) {
    if (!stats.has(userId)) {
      stats.set(userId, { userId, participated: 0, wins: 0 });
    }

    return stats.get(userId);
  }

  for (const giveaway of Object.values(data.giveaways || {})) {
    const relevantAt = new Date(giveaway.finishedAt || giveaway.createdAt || Date.now()).getTime();

    if (cutoff && (!Number.isFinite(relevantAt) || relevantAt < cutoff)) {
      continue;
    }

    for (const userId of Array.isArray(giveaway.participants) ? giveaway.participants : []) {
      ensure(userId).participated += 1;
    }

    const winnerIds = Array.isArray(giveaway.winnerIds)
      ? giveaway.winnerIds
      : giveaway.winnerId
        ? [giveaway.winnerId]
        : [];

    for (const userId of winnerIds) {
      ensure(userId).wins += 1;
    }
  }

  for (const userId of Object.keys(data.profileStatAdjustments || {})) {
    const participatedAdjustment = statAdjustment(data, userId, "giveawayParticipated", period);
    const winsAdjustment = statAdjustment(data, userId, "giveawayWins", period);

    if (participatedAdjustment || winsAdjustment) {
      const item = ensure(userId);
      item.participated = applyCountAdjustment(item.participated, participatedAdjustment);
      item.wins = applyCountAdjustment(item.wins, winsAdjustment);
    }
  }

  return [...stats.values()]
    .filter((item) => item.participated > 0 || item.wins > 0)
    .sort((a, b) => b.wins - a.wins || b.participated - a.participated || a.userId.localeCompare(b.userId));
}

function getFamilyProfile(userId) {
  const data = readData();
  const contracts = Object.values(data.contracts || {}).map(normalizeContract);
  const userContracts = contracts.filter((contract) => contract.participants.includes(userId));
  const acceptedReports = Object.values(data.reports || {}).filter((report) => {
    const contract = contracts.find((item) => item.id === report.contractId);
    return report.status === "accepted" && contract?.participants.includes(userId);
  });
  const giveaways = Object.values(data.giveaways || {});
  const giveawayParticipated = giveaways.filter((giveaway) => {
    return Array.isArray(giveaway.participants) && giveaway.participants.includes(userId);
  });
  const giveawayWins = giveaways.filter((giveaway) => {
    const winnerIds = Array.isArray(giveaway.winnerIds)
      ? giveaway.winnerIds
      : giveaway.winnerId
        ? [giveaway.winnerId]
        : [];
    return winnerIds.includes(userId);
  });
  const adjustments = data.profileStatAdjustments?.[userId] || {};
  const adjust = (key) => {
    const value = Number(adjustments?.[key]?.all);
    return Number.isFinite(value) ? value : 0;
  };

  return {
    userId,
    displayName: data.familyMemberDisplayNames?.[userId] || "",
    staticId: data.familyMemberStaticIds?.[userId] || "",
    birthday: data.birthdays?.[userId] || null,
    contractsStarted: applyCountAdjustment(contracts.filter((contract) => contract.userId === userId).length, adjust("contractsStarted")),
    contractsParticipated: applyCountAdjustment(userContracts.length, adjust("contractsParticipated")),
    acceptedReports: applyCountAdjustment(acceptedReports.length, adjust("acceptedReports")),
    giveawayParticipated: applyCountAdjustment(giveawayParticipated.length, adjust("giveawayParticipated")),
    giveawayWins: applyCountAdjustment(giveawayWins.length, adjust("giveawayWins")),
    lastContractAt: userContracts
      .map((contract) => contract.startedAt)
      .filter(Boolean)
      .sort((a, b) => new Date(b) - new Date(a))[0] || null
  };
}

function setPendingReport(userId, contractId, channelId, expiresAt, submitAsUserId = null) {
  const data = readData();

  data.pendingReports[userId] = {
    contractId,
    channelId,
    submitAsUserId,
    expiresAt,
    createdAt: new Date().toISOString()
  };

  writeData(data);
  return data.pendingReports[userId];
}

function getPendingReport(userId) {
  const data = readData();
  const pending = data.pendingReports[userId] || null;

  if (!pending) {
    return null;
  }

  if (new Date(pending.expiresAt).getTime() <= Date.now()) {
    delete data.pendingReports[userId];
    writeData(data);
    return null;
  }

  return pending;
}

function clearPendingReport(userId) {
  const data = readData();
  delete data.pendingReports[userId];
  writeData(data);
}

function addReportSubmission(contractId, userId, channelId, messageId, imageUrl) {
  const data = readData();
  const contract = data.contracts[contractId];

  if (!contract) {
    return null;
  }

  const normalizedContract = normalizeContract(contract);
  data.contracts[contractId] = {
    ...contract,
    reportSubmissions: {
      ...normalizedContract.reportSubmissions,
      [userId]: {
        userId,
        channelId,
        messageId,
        imageUrl,
        createdAt: new Date().toISOString()
      }
    },
    updatedAt: new Date().toISOString()
  };

  writeData(data);
  return normalizeContract(data.contracts[contractId]);
}

function addCleanupMessage(contractId, channelId, messageId) {
  const data = readData();
  const contract = data.contracts[contractId];

  if (!contract || !channelId || !messageId) {
    return null;
  }

  const normalizedContract = normalizeContract(contract);
  const cleanupMessages = normalizedContract.cleanupMessages.filter((item) => {
    return !(item.channelId === channelId && item.messageId === messageId);
  });

  data.contracts[contractId] = {
    ...contract,
    cleanupMessages: [
      ...cleanupMessages,
      { channelId, messageId, createdAt: new Date().toISOString() }
    ],
    updatedAt: new Date().toISOString()
  };

  writeData(data);
  return normalizeContract(data.contracts[contractId]);
}

function getMissingReportParticipants(contract) {
  const normalizedContract = normalizeContract(contract);
  const required = getRequiredReportParticipants(normalizedContract);
  return normalizedContract.participants.filter((userId) => {
    return !normalizedContract.reportSubmissions[userId]?.imageUrl;
  }).slice(0, required);
}

function getReadyReportParticipantCount(contract) {
  const normalizedContract = normalizeContract(contract);
  return normalizedContract.participants.filter((userId) => {
    return Boolean(normalizedContract.reportSubmissions[userId]?.imageUrl);
  }).length;
}

function getRequiredReportParticipants(contract = null) {
  if (contract?.requiredScreenshots) {
    return Math.max(1, Number(contract.requiredScreenshots) || requiredReportParticipants);
  }

  return requiredReportParticipants;
}

function setContractCooldown(type, endsAt, createdBy, channelId = null, messageId = null) {
  const data = readData();

  data.contractCooldowns[type] = {
    type,
    endsAt,
    createdBy,
    channelId,
    messageId,
    pingMessageId: null,
    status: "active",
    createdAt: new Date().toISOString()
  };

  writeData(data);
  return data.contractCooldowns[type];
}

function getContractCooldownRecord(type) {
  const data = readData();
  return data.contractCooldowns?.[type] || null;
}

function getContractCooldown(type) {
  const data = readData();
  const cooldown = data.contractCooldowns?.[type] || null;

  if (!cooldown) {
    return null;
  }

  if (cooldown.status === "available") {
    return null;
  }

  if (new Date(cooldown.endsAt).getTime() <= Date.now()) {
    return null;
  }

  return cooldown;
}

function listContractCooldowns() {
  return Object.values(readData().contractCooldowns || {});
}

function updateContractCooldown(type, patch) {
  const data = readData();

  if (!data.contractCooldowns?.[type]) {
    return null;
  }

  data.contractCooldowns[type] = {
    ...data.contractCooldowns[type],
    ...patch,
    updatedAt: new Date().toISOString()
  };

  writeData(data);
  return data.contractCooldowns[type];
}

function clearContractCooldown(type) {
  const data = readData();
  delete data.contractCooldowns[type];
  writeData(data);
}

function createReport(contractId) {
  const data = readData();
  const contract = normalizeContract(data.contracts[contractId] || {});

  if (contract.reportId && data.reports[contract.reportId]) {
    return data.reports[contract.reportId];
  }

  const id = String(data.nextReportNumber);
  const screenshots = contract.participants.map((userId) => contract.reportSubmissions[userId]).filter(Boolean);

  data.nextReportNumber += 1;
  data.reports[id] = {
    id,
    contractId,
    screenshots,
    status: "pending_review",
    createdAt: new Date().toISOString()
  };

  if (data.contracts[contractId]) {
    data.contracts[contractId] = {
      ...data.contracts[contractId],
      status: "pending_report",
      reportedBy: contract.participants,
      reportId: id,
      updatedAt: new Date().toISOString()
    };
  }

  for (const userId of contract.participants) {
    delete data.pendingReports[userId];
  }

  writeData(data);
  return data.reports[id];
}

function getReport(reportId) {
  return readData().reports[reportId] || null;
}

function listAcceptedReports() {
  const data = readData();
  return Object.values(data.reports).filter((report) => report.status === "accepted");
}

function updateReport(reportId, patch) {
  const data = readData();

  if (!data.reports[reportId]) {
    return null;
  }

  data.reports[reportId] = {
    ...data.reports[reportId],
    ...patch,
    updatedAt: new Date().toISOString()
  };

  writeData(data);
  return data.reports[reportId];
}

function createApplication(userId, answers, messageId = null) {
  const data = readData();
  const id = String(data.nextApplicationNumber);

  data.nextApplicationNumber += 1;
  data.applications[id] = {
    id,
    number: id,
    userId,
    answers,
    messageId,
    status: "open",
    createdAt: new Date().toISOString()
  };

  writeData(data);
  return data.applications[id];
}

function getApplication(applicationId) {
  return readData().applications[applicationId] || null;
}

function findActiveApplicationByUser(userId) {
  const data = readData();

  return Object.values(data.applications).find((application) => {
    return application.userId === userId && ["open", "in_review"].includes(application.status);
  }) || null;
}

function updateApplication(applicationId, patch) {
  const data = readData();

  if (!data.applications[applicationId]) {
    return null;
  }

  data.applications[applicationId] = {
    ...data.applications[applicationId],
    ...patch,
    updatedAt: new Date().toISOString()
  };

  writeData(data);
  return data.applications[applicationId];
}

function addFamilyMemberMessage(guildId, channelId, messageId) {
  const data = readData();
  const messages = data.familyMemberMessages.filter((message) => {
    return !(message.guildId === guildId && message.channelId === channelId && message.messageId === messageId);
  });

  data.familyMemberMessages = [
    ...messages,
    { guildId, channelId, messageId, createdAt: new Date().toISOString() }
  ];

  writeData(data);
  return data.familyMemberMessages;
}

function listFamilyMemberMessages(guildId = null) {
  const messages = readData().familyMemberMessages;

  return guildId
    ? messages.filter((message) => message.guildId === guildId)
    : messages;
}

function removeFamilyMemberMessage(guildId, channelId, messageId) {
  const data = readData();

  data.familyMemberMessages = data.familyMemberMessages.filter((message) => {
    return !(message.guildId === guildId && message.channelId === channelId && message.messageId === messageId);
  });

  writeData(data);
  return data.familyMemberMessages;
}

function addBirthdayMessage(guildId, channelId, messageId) {
  const data = readData();
  const messages = data.birthdayMessages.filter((message) => {
    return !(message.guildId === guildId && message.channelId === channelId && message.messageId === messageId);
  });

  data.birthdayMessages = [
    ...messages,
    { guildId, channelId, messageId, createdAt: new Date().toISOString() }
  ];

  writeData(data);
  return data.birthdayMessages;
}

function listBirthdayMessages(guildId = null) {
  const messages = readData().birthdayMessages;

  return guildId
    ? messages.filter((message) => message.guildId === guildId)
    : messages;
}

function removeBirthdayMessage(guildId, channelId, messageId) {
  const data = readData();

  data.birthdayMessages = data.birthdayMessages.filter((message) => {
    return !(message.guildId === guildId && message.channelId === channelId && message.messageId === messageId);
  });

  writeData(data);
  return data.birthdayMessages;
}

function getFamilyMemberStaticIds() {
  return readData().familyMemberStaticIds || {};
}

function getFamilyMemberDisplayNames() {
  return readData().familyMemberDisplayNames || {};
}

function setFamilyMemberMeta(userId, { staticId = "", displayName = "" }) {
  const cleanUserId = String(userId || "").trim();
  if (!cleanUserId) {
    return null;
  }

  const data = readData();
  data.familyMemberStaticIds = data.familyMemberStaticIds || {};
  data.familyMemberDisplayNames = data.familyMemberDisplayNames || {};

  const cleanStaticId = String(staticId || "").trim();
  const cleanDisplayName = String(displayName || "").trim();

  if (cleanStaticId) {
    data.familyMemberStaticIds[cleanUserId] = cleanStaticId;
  } else {
    delete data.familyMemberStaticIds[cleanUserId];
  }

  if (cleanDisplayName) {
    data.familyMemberDisplayNames[cleanUserId] = cleanDisplayName;
  } else {
    delete data.familyMemberDisplayNames[cleanUserId];
  }

  writeData(data);
  changeLog("FAMILY_MEMBER_META_SAVE_DISCORD", {
    userId: cleanUserId,
    staticId: cleanStaticId,
    displayName: cleanDisplayName
  });
  return {
    userId: cleanUserId,
    staticId: cleanStaticId,
    displayName: cleanDisplayName
  };
}

function removeFamilyMemberMeta(userId) {
  const data = readData();
  const cleanUserId = String(userId || "").trim();

  if (!cleanUserId) {
    return { staticId: "", displayName: "", removed: false };
  }

  const staticId = data.familyMemberStaticIds?.[cleanUserId] || "";
  const displayName = data.familyMemberDisplayNames?.[cleanUserId] || "";

  if (data.familyMemberStaticIds) {
    delete data.familyMemberStaticIds[cleanUserId];
  }

  if (data.familyMemberDisplayNames) {
    delete data.familyMemberDisplayNames[cleanUserId];
  }

  writeData(data);
  return { staticId, displayName, removed: Boolean(staticId || displayName) };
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

function listBirthdays() {
  return Object.values(readData().birthdays || {})
    .sort((left, right) => {
      return String(left.date || "").localeCompare(String(right.date || ""));
    });
}

function setBirthday(userId, { displayName = "", date = "" }) {
  const cleanUserId = String(userId || "").trim();
  if (!cleanUserId) {
    return null;
  }

  const birthdayDate = normalizeBirthdayDate(date);
  const data = readData();

  data.birthdays[cleanUserId] = {
    ...(data.birthdays[cleanUserId] || {}),
    userId: cleanUserId,
    displayName: String(displayName || "").trim(),
    date: birthdayDate,
    updatedAt: new Date().toISOString()
  };

  if (!data.birthdays[cleanUserId].createdAt) {
    data.birthdays[cleanUserId].createdAt = new Date().toISOString();
  }

  writeData(data);
  return data.birthdays[cleanUserId];
}

function ensureBirthdayMember(userId, displayName = "") {
  const cleanUserId = String(userId || "").trim();
  if (!cleanUserId) {
    return null;
  }

  const data = readData();
  const existing = data.birthdays[cleanUserId] || {};

  data.birthdays[cleanUserId] = {
    ...existing,
    userId: cleanUserId,
    displayName: existing.displayName || String(displayName || "").trim(),
    date: existing.date || "",
    updatedAt: new Date().toISOString()
  };

  if (!data.birthdays[cleanUserId].createdAt) {
    data.birthdays[cleanUserId].createdAt = new Date().toISOString();
  }

  writeData(data);
  return data.birthdays[cleanUserId];
}

function removeBirthday(userId) {
  const cleanUserId = String(userId || "").trim();
  if (!cleanUserId) {
    return false;
  }

  const data = readData();
  const existed = Boolean(data.birthdays[cleanUserId]);
  delete data.birthdays[cleanUserId];
  writeData(data);
  return existed;
}

function syncBirthdayMembers(members) {
  const data = readData();
  const allowedIds = new Set();
  let changed = false;

  for (const member of members) {
    const userId = String(member.userId || "").trim();
    if (!userId) {
      continue;
    }

    allowedIds.add(userId);
    const existing = data.birthdays[userId] || {};
    data.birthdays[userId] = {
      ...existing,
      userId,
      displayName: existing.displayName || String(member.displayName || "").trim(),
      date: existing.date || "",
      updatedAt: existing.updatedAt || new Date().toISOString(),
      createdAt: existing.createdAt || new Date().toISOString()
    };
    changed = true;
  }

  for (const userId of Object.keys(data.birthdays || {})) {
    if (!allowedIds.has(userId)) {
      delete data.birthdays[userId];
      changed = true;
    }
  }

  if (changed) {
    writeData(data);
  }

  return data.birthdays;
}

function setBirthdays(entries) {
  let saved = 0;
  for (const [userId, entry] of Object.entries(entries)) {
    setBirthday(userId, entry);
    saved += 1;
  }

  return saved;
}

function getBirthdaySettings() {
  return readData().birthdaySettings;
}

function setBirthdaySettings(settings) {
  const data = readData();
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
  return data.birthdaySettings;
}

function getFamilyWelcomeSettings() {
  return readData().familyWelcomeSettings;
}

function setFamilyWelcomeSettings(settings) {
  const data = readData();
  data.familyWelcomeSettings = {
    ...data.familyWelcomeSettings,
    channelId: String(settings.channelId || "").trim(),
    birthdaysChannelId: String(settings.birthdaysChannelId || "").trim(),
    messageTemplate: String(settings.messageTemplate || emptyData.familyWelcomeSettings.messageTemplate).trim()
  };

  writeData(data);
  return data.familyWelcomeSettings;
}

function listDueBirthdays(todayKey, year) {
  return listBirthdays().filter((birthday) => {
    return birthday.date === todayKey && birthday.lastCongratulatedYear !== year;
  });
}

function markBirthdayCongratulated(userId, year) {
  const data = readData();
  if (!data.birthdays[userId]) {
    return null;
  }

  data.birthdays[userId] = {
    ...data.birthdays[userId],
    lastCongratulatedYear: year,
    congratulatedAt: new Date().toISOString()
  };

  writeData(data);
  return data.birthdays[userId];
}

function createScheduledAnnouncement({ guildId, channelId, creatorId, title, text, mentions = "", imageUrl = "", sendAt }) {
  const data = readData();
  const id = String(data.nextAnnouncementNumber);

  data.nextAnnouncementNumber += 1;
  data.scheduledAnnouncements[id] = {
    id,
    guildId,
    channelId,
    creatorId,
    title,
    text,
    mentions,
    imageUrl,
    sendAt,
    status: "scheduled",
    createdAt: new Date().toISOString()
  };

  writeData(data);
  return data.scheduledAnnouncements[id];
}

function listScheduledAnnouncements() {
  return Object.values(readData().scheduledAnnouncements || {});
}

function updateScheduledAnnouncement(id, patch) {
  const data = readData();

  if (!data.scheduledAnnouncements[id]) {
    return null;
  }

  data.scheduledAnnouncements[id] = {
    ...data.scheduledAnnouncements[id],
    ...patch,
    updatedAt: new Date().toISOString()
  };

  writeData(data);
  return data.scheduledAnnouncements[id];
}

function createPoll({ guildId, channelId, messageId = null, creatorId, question, options, endsAt }) {
  const data = readData();
  const id = String(data.nextPollNumber);

  data.nextPollNumber += 1;
  data.polls[id] = {
    id,
    guildId,
    channelId,
    messageId,
    creatorId,
    question,
    options,
    votes: {},
    endsAt,
    status: "active",
    createdAt: new Date().toISOString()
  };

  writeData(data);
  return data.polls[id];
}

function getPoll(id) {
  return readData().polls?.[id] || null;
}

function listActivePolls() {
  return Object.values(readData().polls || {}).filter((poll) => poll.status === "active");
}

function updatePoll(id, patch) {
  const data = readData();

  if (!data.polls[id]) {
    return null;
  }

  data.polls[id] = {
    ...data.polls[id],
    ...patch,
    updatedAt: new Date().toISOString()
  };

  writeData(data);
  return data.polls[id];
}

function addPollVote(id, userId, optionIndex) {
  const data = readData();
  const poll = data.polls?.[id];

  if (!poll || poll.status !== "active") {
    return { ok: false, reason: "closed", poll: poll || null };
  }

  const index = Number(optionIndex);
  if (!Array.isArray(poll.options) || index < 0 || index >= poll.options.length) {
    return { ok: false, reason: "bad_option", poll };
  }

  poll.votes = {
    ...(poll.votes || {}),
    [userId]: index
  };
  poll.updatedAt = new Date().toISOString();

  writeData(data);
  return { ok: true, poll };
}

function createGiveaway({ guildId, channelId, messageId, creatorId, prize, conditions, endsAt, winnerCount = 1, proofRequired = false }) {
  const data = readData();
  const id = String(data.nextGiveawayNumber);

  data.nextGiveawayNumber += 1;
  data.giveaways[id] = {
    id,
    guildId,
    channelId,
    messageId,
    creatorId,
    prize,
    conditions,
    endsAt,
    winnerCount: Math.max(1, Number(winnerCount) || 1),
    proofRequired: Boolean(proofRequired),
    proofSubmissions: {},
    participants: [],
    status: "active",
    createdAt: new Date().toISOString()
  };

  writeData(data);
  return data.giveaways[id];
}

function getPendingGiveawayProof(userId) {
  const pending = readData().pendingGiveawayProofs?.[userId] || null;
  if (!pending) {
    return null;
  }

  if (pending.expiresAt && new Date(pending.expiresAt).getTime() < Date.now()) {
    clearPendingGiveawayProof(userId);
    return null;
  }

  return pending;
}

function setPendingGiveawayProof(userId, giveawayId, channelId, expiresAt) {
  const data = readData();
  data.pendingGiveawayProofs = data.pendingGiveawayProofs || {};
  data.pendingGiveawayProofs[userId] = {
    giveawayId: String(giveawayId),
    channelId: String(channelId),
    expiresAt,
    createdAt: new Date().toISOString()
  };

  writeData(data);
  return data.pendingGiveawayProofs[userId];
}

function clearPendingGiveawayProof(userId) {
  const data = readData();
  if (!data.pendingGiveawayProofs?.[userId]) {
    return;
  }

  delete data.pendingGiveawayProofs[userId];
  writeData(data);
}

function setGiveawayProofSubmission(giveawayId, userId, patch) {
  const data = readData();
  const giveaway = data.giveaways[giveawayId];

  if (!giveaway) {
    return null;
  }

  const proofSubmissions = giveaway.proofSubmissions || {};
  proofSubmissions[userId] = {
    ...(proofSubmissions[userId] || {}),
    ...patch,
    userId,
    updatedAt: new Date().toISOString()
  };

  data.giveaways[giveawayId] = {
    ...giveaway,
    proofSubmissions,
    updatedAt: new Date().toISOString()
  };

  writeData(data);
  return data.giveaways[giveawayId];
}

function getGiveaway(giveawayId) {
  return readData().giveaways[giveawayId] || null;
}

function updateGiveaway(giveawayId, patch) {
  const data = readData();

  if (!data.giveaways[giveawayId]) {
    return null;
  }

  data.giveaways[giveawayId] = {
    ...data.giveaways[giveawayId],
    ...patch,
    updatedAt: new Date().toISOString()
  };

  writeData(data);
  return data.giveaways[giveawayId];
}

function addGiveawayParticipant(giveawayId, userId) {
  const data = readData();
  const giveaway = data.giveaways[giveawayId];

  if (!giveaway || giveaway.status !== "active") {
    return { ok: false, reason: "closed", giveaway: giveaway || null };
  }

  const participants = Array.isArray(giveaway.participants) ? giveaway.participants : [];
  if (participants.includes(userId)) {
    return { ok: true, reason: "already_joined", giveaway };
  }

  data.giveaways[giveawayId] = {
    ...giveaway,
    participants: [...participants, userId],
    updatedAt: new Date().toISOString()
  };

  writeData(data);
  return { ok: true, reason: "joined", giveaway: data.giveaways[giveawayId] };
}

function listActiveGiveaways() {
  return Object.values(readData().giveaways).filter((giveaway) => giveaway.status === "active");
}

function createEvent({ guildId, channelId, messageId, creatorId, title, description, reward = "", startsAt, participantLimit = 0 }) {
  const data = readData();
  const id = String(data.nextEventNumber);

  data.nextEventNumber += 1;
  data.events[id] = {
    id,
    guildId,
    channelId,
    messageId,
    creatorId,
    title,
    description,
    reward,
    startsAt,
    participantLimit,
    participants: [],
    status: "active",
    createdAt: new Date().toISOString()
  };

  writeData(data);
  return data.events[id];
}

function getEvent(eventId) {
  return readData().events[eventId] || null;
}

function updateEvent(eventId, patch) {
  const data = readData();

  if (!data.events[eventId]) {
    return null;
  }

  data.events[eventId] = {
    ...data.events[eventId],
    ...patch,
    updatedAt: new Date().toISOString()
  };

  writeData(data);
  return data.events[eventId];
}

function addEventParticipant(eventId, userId) {
  const data = readData();
  const event = data.events[eventId];

  if (!event || event.status !== "active") {
    return { ok: false, reason: "closed", event: event || null };
  }

  const participants = Array.isArray(event.participants) ? event.participants : [];
  if (participants.includes(userId)) {
    return { ok: true, reason: "already_joined", event };
  }

  if (event.participantLimit > 0 && participants.length >= event.participantLimit) {
    return { ok: false, reason: "full", event };
  }

  data.events[eventId] = {
    ...event,
    participants: [...participants, userId],
    updatedAt: new Date().toISOString()
  };

  writeData(data);
  return { ok: true, reason: "joined", event: data.events[eventId] };
}

function removeEventParticipant(eventId, userId) {
  const data = readData();
  const event = data.events[eventId];

  if (!event || event.status !== "active") {
    return { ok: false, reason: "closed", event: event || null };
  }

  const participants = Array.isArray(event.participants) ? event.participants : [];
  if (!participants.includes(userId)) {
    return { ok: false, reason: "not_joined", event };
  }

  data.events[eventId] = {
    ...event,
    participants: participants.filter((id) => id !== userId),
    updatedAt: new Date().toISOString()
  };

  writeData(data);
  return { ok: true, reason: "left", event: data.events[eventId] };
}

function listActiveEvents() {
  return Object.values(readData().events || {}).filter((event) => event.status === "active");
}

function getSystemDashboard() {
  return readData().systemDashboard || { channelId: "", messageId: "", updatedAt: "" };
}

function updateSystemDashboard(patch) {
  const data = readData();
  data.systemDashboard = {
    ...(data.systemDashboard || {}),
    ...patch,
    updatedAt: new Date().toISOString()
  };
  writeData(data);
  return data.systemDashboard;
}

function createReactionRolePanel(panel) {
  const data = readData();
  const id = String(data.nextReactionRolePanelNumber || 1);
  data.nextReactionRolePanelNumber = Number(data.nextReactionRolePanelNumber || 1) + 1;
  data.reactionRolePanels[id] = {
    id,
    guildId: String(panel.guildId || ""),
    channelId: String(panel.channelId || ""),
    messageId: String(panel.messageId || ""),
    title: String(panel.title || ""),
    description: String(panel.description || ""),
    items: Array.isArray(panel.items) ? panel.items : [],
    createdBy: String(panel.createdBy || ""),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  writeData(data);
  return data.reactionRolePanels[id];
}

function getReactionRolePanelByMessage(messageId) {
  const id = String(messageId || "");
  return Object.values(readData().reactionRolePanels || {}).find((panel) => panel.messageId === id) || null;
}

const adminRecordCollections = {
  contracts: "contracts",
  reports: "reports",
  applications: "applications",
  contractCooldowns: "contractCooldowns",
  giveaways: "giveaways",
  events: "events",
  scheduledAnnouncements: "scheduledAnnouncements",
  polls: "polls",
  reactionRolePanels: "reactionRolePanels",
  birthdays: "birthdays",
  pendingReports: "pendingReports",
  pendingGiveawayProofs: "pendingGiveawayProofs"
};

function adminRecordLabel(type, id, item) {
  if (type === "contracts") return `#${id} ${item.type || "контракт"} (${item.status || "?"})`;
  if (type === "reports") return `#${id} отчет к контракту ${item.contractId || "?"} (${item.status || "?"})`;
  if (type === "applications") return `#${id} ${item.nickname || item.userId || "заявка"} (${item.status || "?"})`;
  if (type === "contractCooldowns") return `${id} до ${item.endsAt ? new Date(item.endsAt).toLocaleString("ru-RU") : "?"}`;
  if (type === "giveaways") return `#${id} ${item.prize || "розыгрыш"} (${item.status || "?"})`;
  if (type === "events") return `#${id} ${item.title || "ивент"} (${item.status || "?"})`;
  if (type === "scheduledAnnouncements") return `#${id} ${item.title || "объявление"} (${item.status || "?"})`;
  if (type === "polls") return `#${id} ${item.question || "голосование"} (${item.status || "?"})`;
  if (type === "birthdays") return `${item.displayName || id} ${item.date || "без даты"}`;
  if (type === "pendingReports") return `${id} контракт ${item.contractId || "?"}`;
  if (type === "pendingGiveawayProofs") return `${id} розыгрыш ${item.giveawayId || "?"}`;
  return `${id}`;
}

function adminRecordDescription(item) {
  const date = item.updatedAt || item.createdAt || item.startedAt || item.sendAt || item.endsAt || item.startsAt || item.date || "";
  return String(date || "без даты").slice(0, 90);
}

function listAdminRecords(type, limit = 25) {
  const collection = adminRecordCollections[type];
  if (!collection) {
    return [];
  }

  const data = readData();
  return Object.entries(data[collection] || {})
    .map(([id, item]) => ({
      id,
      type,
      label: adminRecordLabel(type, id, item).slice(0, 100),
      description: adminRecordDescription(item),
      item
    }))
    .sort((left, right) => {
      const leftDate = left.item.updatedAt || left.item.createdAt || left.item.startedAt || left.item.sendAt || left.item.endsAt || "";
      const rightDate = right.item.updatedAt || right.item.createdAt || right.item.startedAt || right.item.sendAt || right.item.endsAt || "";
      return new Date(rightDate || 0) - new Date(leftDate || 0);
    })
    .slice(0, limit);
}

function getAdminRecord(type, id) {
  const collection = adminRecordCollections[type];
  if (!collection) {
    return null;
  }

  const item = readData()[collection]?.[id] || null;
  return item ? { id, type, item, label: adminRecordLabel(type, id, item) } : null;
}

function deleteAdminRecord(type, id) {
  const collection = adminRecordCollections[type];
  if (!collection) {
    return { ok: false, message: "Неизвестный раздел базы." };
  }

  const data = readData();
  if (!data[collection]?.[id]) {
    return { ok: false, message: "Запись уже удалена или не найдена." };
  }

  const backupPath = backupData("discord-delete");

  if (type === "contracts") {
    const contract = data.contracts[id];
    if (contract?.reportId) {
      delete data.reports[contract.reportId];
    }
    for (const [reportId, report] of Object.entries(data.reports || {})) {
      if (report.contractId === id) delete data.reports[reportId];
    }
    for (const [userId, pending] of Object.entries(data.pendingReports || {})) {
      if (pending.contractId === id) delete data.pendingReports[userId];
    }
    delete data.contracts[id];
  } else if (type === "reports") {
    const report = data.reports[id];
    const contract = data.contracts?.[report.contractId];
    if (contract) {
      contract.status = "started";
      contract.reportId = null;
      contract.reportedBy = null;
      contract.reportSubmissions = {};
      contract.updatedAt = new Date().toISOString();
    }
    delete data.reports[id];
  } else {
    delete data[collection][id];
  }

  writeData(data);
  changeLog("DISCORD_ITEM_DELETE", { type, id, backupPath });
  return { ok: true, message: `Запись удалена. Бэкап: ${backupPath}`, backupPath };
}

module.exports = {
  addCleanupMessage,
  addBirthdayMessage,
  addFamilyMemberMessage,
  addGiveawayParticipant,
  addPollVote,
  addEventParticipant,
  addReportSubmission,
  clearPendingReport,
  clearPendingGiveawayProof,
  clearContractCooldown,
  createApplication,
  createContract,
  createGiveaway,
  createEvent,
  createPoll,
  createReactionRolePanel,
  createReport,
  createScheduledAnnouncement,
  findActiveContractByType,
  findActiveApplicationByUser,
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
  getGiveawayStats,
  getGiveaway,
  getEvent,
  getPoll,
  getAdminRecord,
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
  listActiveGiveaways,
  listActivePolls,
  listContractCooldowns,
  listContractTemplates,
  listActiveEvents,
  listActiveContractsByType,
  listBirthdayMessages,
  listBirthdays,
  listContractsReadyForReport,
  listDueBirthdays,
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
  setBirthday,
  setBirthdaySettings,
  setBirthdays,
  setContractCooldown,
  setFamilyMemberMeta,
  setFamilyWelcomeSettings,
  syncBirthdayMembers,
  setPendingReport,
  setPendingGiveawayProof,
  setGiveawayProofSubmission,
  updateContractCooldown,
  updateApplication,
  updateContract,
  updateContractTemplates,
  updateGiveaway,
  updatePoll,
  updateScheduledAnnouncement,
  updateEvent,
  updateReport,
  updateSystemDashboard,
  deleteAdminRecord,
  normalizeBirthdayDate, // <-- ВОТ ЭТО ДОБАВЛЕНО
};