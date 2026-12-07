const childProcess = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { URL } = require("node:url");
const { REST, Routes } = require("discord.js");
const db = require("./db-core");
const { generateBirthdayImage } = require("../src/birthday-image");
const { adminLog, adminLogPath, botLogPath, changeLog, changesLogPath, clearLog, readLog } = require("../src/logger");

const projectDir = path.join(__dirname, "..");
const envPath = path.join(projectDir, ".env");
const backupDir = path.join(projectDir, "data", "backups");
const adminUsersPath = path.join(projectDir, "data", "admin-users.json");
require("dotenv").config({ path: envPath });
const host = process.env.ADMIN_HOST || "127.0.0.1";
const port = Number(process.env.ADMIN_PORT || 3010);
const localRefreshPort = Number(process.env.LOCAL_REFRESH_PORT || 3021);

const pages = [
  ["/system", "Диагностика"],
  ["/", "Обзор"],
  ["/bot", "Бот"],
  ["/settings", "Настройки"],
  ["/family", "Члены семьи"],
  ["/profiles", "Профили и топы"],
  ["/welcome", "Приветствие TERU"],
  ["/birthdays", "Дни рождения"],
  ["/announce", "Объявления"],
  ["/database", "База"],
  ["/users", "Пользователи"],
  ["/logs", "Логи"],
  ["/records?type=contracts", "Записи"]
];

pages.splice(3, 0, ["/contract-templates", "Шаблоны контрактов"]);

const permissionLabels = {
  bot: "Управление ботом",
  settings: "Настройки .env",
  family: "Члены семьи и игровые ID",
  profiles: "Профили и топы",
  welcome: "Приветствие TERU",
  birthdays: "Дни рождения",
  announce: "Публикация объявлений",
  database: "База и записи",
  logs: "Логи",
  users: "Пользователи панели"
};

const sessions = new Map();
let renderUserContext = null;

const recordTypes = [
  { key: "applications", title: "Заявки", single: "application", empty: "Заявок пока нет." },
  { key: "contracts", title: "Контракты", single: "contract", empty: "Контрактов пока нет." },
  { key: "contractCooldowns", title: "Таймеры контрактов", single: "contractCooldown", empty: "Таймеров контрактов пока нет." },
  { key: "reports", title: "Отчеты", single: "report", empty: "Отчетов пока нет." },
  { key: "giveaways", title: "Розыгрыши", single: "giveaway", empty: "Розыгрышей пока нет." },
  { key: "events", title: "Ивенты", single: "event", empty: "Ивентов пока нет." }
];

const recordColumns = {
  contracts: [
    ["id", "ID"],
    ["type", "Тип контракта"],
    ["status", "Статус"],
    ["participants", "Участников"],
    ["reportId", "ID отчета"],
    ["startedAt", "Дата старта"]
  ],
  reports: [
    ["id", "ID"],
    ["contractId", "ID контракта"],
    ["status", "Статус"],
    ["userId", "Discord ID"],
    ["screenshots", "Скриншотов"],
    ["createdAt", "Создан"]
  ],
  contractCooldowns: [
    ["id", "ID"],
    ["status", "Status"],
    ["type", "Тип контракта"],
    ["endsAt", "Доступен после"],
    ["createdBy", "Запустил"],
    ["channelId", "ID канала"],
    ["createdAt", "Создан"]
  ],
  applications: [
    ["id", "ID записи"],
    ["number", "Номер заявки"],
    ["statusText", "Статус"],
    ["userId", "Discord ID игрока"],
    ["nickname", "Ник / имя"],
    ["age", "Возраст"],
    ["online", "Онлайн"],
    ["experience", "Опыт / прошлые семьи"],
    ["reason", "Почему хочет к нам"],
    ["reviewerId", "Кто рассматривает"],
    ["handledBy", "Кто принял решение"],
    ["createdAtText", "Создана"],
    ["reviewedAtText", "Взята в работу"],
    ["closedAtText", "Решение принято"],
    ["channelId", "ID канала"],
    ["messageId", "ID сообщения"]
  ],
  giveaways: [
    ["id", "ID"],
    ["status", "Статус"],
    ["prize", "Приз"],
    ["participants", "Участников"],
    ["winnerId", "Победитель"],
    ["endsAt", "Дата окончания"]
  ],
  events: [
    ["id", "ID"],
    ["status", "Статус"],
    ["title", "Название"],
    ["participants", "Участников"],
    ["participantLimit", "Лимит"],
    ["winnerId", "Победитель"],
    ["resultText", "Итоги"],
    ["startsAt", "Запись до"]
  ]
};

const whatsNewItems = [
  {
    title: "Удаленная админ-панель",
    text: "Добавлен вход по логину и паролю, пользователи панели и права доступа по разделам."
  },
  {
    title: "Профили и топы",
    text: "Появились команды /профиль-семьи и /топ-семьи, а в админке добавлена ручная правка профилей и рейтингов."
  },
  {
    title: "Новый дизайн панели",
    text: "Обновлен внешний вид админки: навигация, карточки, таблицы, формы и адаптив под маленький экран."
  },
  {
    title: "Дни рождения",
    text: "Список /день-рождения теперь автообновляется, показывает таймер до даты и поддерживает тест поздравления."
  },
  {
    title: "Розыгрыши",
    text: "При старте розыгрыша бот тегает роль TERU, а итоги отправляются красивой карточкой с победителем и призом."
  },
  {
    title: "Приветствие TERU",
    text: "При выдаче роли TERU бот отправляет настраиваемое приветствие, а в админке есть тест отправки."
  }
];

const clearSections = [
  { key: "contracts", title: "Контракты, отчеты и статистика" },
  { key: "contractCooldowns", title: "Таймеры контрактов" },
  { key: "reports", title: "Только отчеты" },
  { key: "applications", title: "Заявки" },
  { key: "giveaways", title: "Розыгрыши" },
  { key: "events", title: "Ивенты" },
  { key: "familyListMessages", title: "Сохраненные сообщения /члены-семьи" },
  { key: "birthdayListMessages", title: "Сохраненные сообщения /день-рождения" },
  { key: "profileStatAdjustments", title: "Ручные поправки профилей и топов" },
  { key: "pendingReports", title: "Ожидающие скриншоты отчетов" },
  { key: "birthdays", title: "Дни рождения и поздравления" },
  { key: "all", title: "Вся база" }
];

const envFields = [
  ["CLIENT_ID", "ID приложения бота"],
  ["GUILD_ID", "ID сервера"],
  ["RESPONSIBLE_ROLE_ID", "Роль ответственных"],
  ["TERU_ROLE_ID", "Роль TERU для списка семьи"],
  ["FAMILY_LEAVE_NOTIFY_ROLE_ID", "Роль для уведомлений о выходе из семьи"],
  ["FAMILY_LEAVE_CHANNEL_ID", "Канал уведомлений о выходе из семьи"],
  ["FAMILY_ROLE_ID", "Роль семьи при принятии заявки"],
  ["APPLICATION_CHANNEL_ID", "Канал заявок"],
  ["REPORT_REVIEW_CHANNEL_ID", "Канал проверки отчетов"],
  ["CHANGELOG_CHANNEL_ID", "Канал списка изменений"],
  ["CHANGELOG_MENTION_ROLE_ID", "Роль для пинга списка изменений"],
  ["CONTRACT_MENTION_ROLE_ID", "Роль для пинга при старте контракта"],
  ["BIRTHDAY_CHANNEL_ID", "Запасной канал поздравлений с днем рождения"],
  ["BIRTHDAY_TIMEZONE", "Часовой пояс поздравлений"],
  ["STATS_CHANNEL_ID", "Канал статистики"],
  ["DAILY_SUMMARY_CHANNEL_ID", "Канал ежедневной сводки"],
  ["DAILY_SUMMARY_TIME", "Время ежедневной сводки"],
  ["BOT_SYSTEM_CHANNEL_ID", "Канал системных уведомлений бота"],
  ["BOT_ERROR_MENTION_USER_ID", "Кого тегать при ошибках бота"],
  ["LOG_CHANNEL_ID", "Запасной канал"],
  ["CONTRACT_LOG_CHANNEL_ID", "Запасной канал контрактов"],
  ["MESSAGE_CONTENT_INTENT", "Чтение сообщений для скринов"],
  ["BOT_ACTIVITY_TYPE", "Тип активности"],
  ["BOT_ACTIVITY_TEXT", "Текст активности"],
  ["BOT_ONLINE_STATUS", "Статус бота"],
  ["COMMAND_SCOPE", "Регистрация slash-команд"],
  ["ADMIN_HOST", "Адрес запуска админ-панели"],
  ["ADMIN_PORT", "Порт админ-панели"],
  ["LOCAL_REFRESH_PORT", "Внутренний порт автообновления"]
];

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function tableValue(value) {
  return value === undefined || value === null || value === "" ? "-" : value;
}

function ensureAdminUsersFile() {
  const dir = path.dirname(adminUsersPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  if (!fs.existsSync(adminUsersPath)) {
    fs.writeFileSync(adminUsersPath, JSON.stringify({ users: [] }, null, 2));
  }
}

function readAdminUsers() {
  ensureAdminUsersFile();
  const data = JSON.parse(fs.readFileSync(adminUsersPath, "utf8"));
  return {
    users: Array.isArray(data.users) ? data.users : []
  };
}

function writeAdminUsers(data) {
  ensureAdminUsersFile();
  fs.writeFileSync(adminUsersPath, JSON.stringify({ users: data.users || [] }, null, 2));
  changeLog("ADMIN_USERS_WRITE", { count: (data.users || []).length });
}

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.pbkdf2Sync(String(password), salt, 120000, 32, "sha256").toString("hex");
  return { salt, hash };
}

function verifyPassword(password, user) {
  if (!user?.salt || !user?.passwordHash) {
    return false;
  }

  const { hash } = hashPassword(password, user.salt);
  return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(user.passwordHash, "hex"));
}

function cleanLogin(value) {
  return String(value || "").trim().toLowerCase();
}

function hasPermission(user, permission) {
  return Boolean(user?.owner || user?.permissions?.includes(permission));
}

function createSession(user) {
  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, {
    userId: user.id,
    expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000
  });
  return token;
}

function parseCookies(req) {
  return Object.fromEntries(String(req.headers.cookie || "")
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const index = part.indexOf("=");
      return index === -1 ? [part, ""] : [part.slice(0, index), decodeURIComponent(part.slice(index + 1))];
    }));
}

function currentUser(req) {
  const token = parseCookies(req).admin_session;
  const session = token ? sessions.get(token) : null;

  if (!session || session.expiresAt <= Date.now()) {
    if (token) {
      sessions.delete(token);
    }
    return null;
  }

  const user = readAdminUsers().users.find((item) => item.id === session.userId && item.active !== false);
  if (!user) {
    sessions.delete(token);
    return null;
  }

  return user;
}

function setSessionCookie(res, token) {
  res.setHeader("Set-Cookie", `admin_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${7 * 24 * 60 * 60}`);
}

function clearSessionCookie(res) {
  res.setHeader("Set-Cookie", "admin_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0");
}

function requestInfo(req) {
  return {
    ip: String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim(),
    userAgent: req.headers["user-agent"] || ""
  };
}

function redirectToLogin(res, message = "") {
  redirect(res, "/login", message);
}

function forbiddenPage(message = "Нет прав для этого раздела.") {
  return layout({
    title: "Доступ закрыт",
    subtitle: "Попроси владельца панели выдать нужное право.",
    currentPath: "/",
    message,
    content: `<section><h2>Недостаточно прав</h2><p>Эта страница или действие недоступны для твоего аккаунта.</p></section>`
  });
}

function redirect(res, target, message = "") {
  const glue = target.includes("?") ? "&" : "?";
  const location = message ? `${target}${glue}message=${encodeURIComponent(message)}` : target;
  res.writeHead(303, { Location: location });
  res.end();
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 2 * 1024 * 1024) {
        reject(new Error("Слишком большой запрос."));
        req.destroy();
      }
    });
    req.on("end", () => resolve(new URLSearchParams(body)));
    req.on("error", reject);
  });
}

function triggerLocalBot(pathname) {
  return new Promise((resolve) => {
    const req = http.request({
      hostname: "127.0.0.1",
      port: localRefreshPort,
      path: pathname,
      method: "POST",
      timeout: 2500
    }, (res) => {
      res.resume();
      res.on("end", () => resolve(res.statusCode >= 200 && res.statusCode < 300));
    });

    req.on("error", () => resolve(false));
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
    req.end();
  });
}

function readLocalBotJson(pathname) {
  return new Promise((resolve) => {
    let raw = "";
    const req = http.request({
      hostname: "127.0.0.1",
      port: localRefreshPort,
      path: pathname,
      method: "GET",
      timeout: 2500
    }, (res) => {
      res.setEncoding("utf8");
      res.on("data", (chunk) => {
        raw += chunk;
      });
      res.on("end", () => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          resolve({ ok: false, error: `HTTP ${res.statusCode}`, raw });
          return;
        }

        try {
          resolve(JSON.parse(raw));
        } catch (error) {
          resolve({ ok: false, error: error.message, raw });
        }
      });
    });

    req.on("error", (error) => resolve({ ok: false, error: error.message }));
    req.on("timeout", () => {
      req.destroy();
      resolve({ ok: false, error: "timeout" });
    });
    req.end();
  });
}

function sendLocalSystemLog(payload) {
  return new Promise((resolve) => {
    const body = JSON.stringify(payload);
    const req = http.request({
      hostname: "127.0.0.1",
      port: localRefreshPort,
      path: "/system-log",
      method: "POST",
      timeout: 2500,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Length": Buffer.byteLength(body)
      }
    }, (res) => {
      res.resume();
      res.on("end", () => resolve(res.statusCode >= 200 && res.statusCode < 300));
    });

    req.on("error", () => resolve(false));
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
    req.end(body);
  });
}

function sendLocalDashboardState(status, note = "") {
  return new Promise((resolve) => {
    const body = JSON.stringify({ status, note });
    const req = http.request({
      hostname: "127.0.0.1",
      port: localRefreshPort,
      path: "/dashboard-state",
      method: "POST",
      timeout: 2500,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Length": Buffer.byteLength(body)
      }
    }, (res) => {
      res.resume();
      res.on("end", () => resolve(res.statusCode >= 200 && res.statusCode < 300));
    });

    req.on("error", () => resolve(false));
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
    req.end(body);
  });
}

function triggerBirthdayRefresh() {
  return triggerLocalBot("/refresh-birthdays");
}

function triggerListsRefresh() {
  return triggerLocalBot("/refresh-lists");
}

function triggerDailySummaryTest() {
  return triggerLocalBot("/send-daily-summary");
}

function runPowerShell(command) {
  return childProcess.execFileSync("powershell.exe", ["-NoProfile", "-Command", command], {
    cwd: projectDir,
    encoding: "utf8",
    windowsHide: true
  }).trim();
}

function syntaxCheckFiles() {
  const files = [
    "src/index.js",
    "src/config.js",
    "src/register-commands.js",
    "scripts/admin-panel.js",
    "scripts/db-core.js"
  ];

  return files.map((file) => {
    try {
      childProcess.execFileSync(process.execPath, ["--check", path.join(projectDir, file)], {
        cwd: projectDir,
        encoding: "utf8",
        windowsHide: true
      });
      return { file, ok: true };
    } catch (error) {
      const output = String(error.stderr || error.stdout || error.message || "").trim();
      return { file, ok: false, error: output || error.message };
    }
  });
}

function expectedCommandCount() {
  try {
    const source = fs.readFileSync(path.join(projectDir, "src", "register-commands.js"), "utf8");
    return (source.match(/new SlashCommandBuilder\(\)/g) || []).length;
  } catch {
    return 0;
  }
}

function configuredIds(env, suffix) {
  return Object.entries(env)
    .filter(([key, value]) => key.endsWith(suffix) && String(value || "").trim())
    .map(([key, value]) => ({ key, id: String(value).trim() }));
}

async function discordSystemChecks(env) {
  if (!env.DISCORD_TOKEN || !env.GUILD_ID || !env.CLIENT_ID) {
    return [{
      state: "warn",
      title: "Discord API проверка пропущена",
      text: "Для проверки каналов, ролей и команд нужны DISCORD_TOKEN, GUILD_ID и CLIENT_ID."
    }];
  }

  const checks = [];
  const rest = new REST({ version: "10" }).setToken(env.DISCORD_TOKEN);

  try {
    const [channels, roles] = await Promise.all([
      rest.get(Routes.guildChannels(env.GUILD_ID)),
      rest.get(Routes.guildRoles(env.GUILD_ID))
    ]);

    const channelIds = new Set((Array.isArray(channels) ? channels : []).map((item) => item.id));
    const roleIds = new Set((Array.isArray(roles) ? roles : []).map((item) => item.id));
    const configuredChannels = configuredIds(env, "CHANNEL_ID");
    const configuredRoles = configuredIds(env, "ROLE_ID");
    const missingChannels = configuredChannels.filter((item) => !channelIds.has(item.id));
    const missingRoles = configuredRoles.filter((item) => !roleIds.has(item.id));

    checks.push(missingChannels.length
      ? { state: "error", title: "Некоторые каналы не найдены", text: missingChannels.map((item) => `${item.key}: ${item.id}`).join("; ") }
      : { state: "ok", title: "Каналы Discord найдены", text: configuredChannels.length ? `Проверено каналов: ${configuredChannels.length}.` : "Каналы в .env пока не указаны." });

    checks.push(missingRoles.length
      ? { state: "error", title: "Некоторые роли не найдены", text: missingRoles.map((item) => `${item.key}: ${item.id}`).join("; ") }
      : { state: "ok", title: "Роли Discord найдены", text: configuredRoles.length ? `Проверено ролей: ${configuredRoles.length}.` : "Роли в .env пока не указаны." });
  } catch (error) {
    checks.push({
      state: "error",
      title: "Не удалось проверить каналы и роли",
      text: error.message || String(error)
    });
  }

  try {
    const scope = String(env.COMMAND_SCOPE || "global").toLowerCase();
    const commands = scope === "guild" || scope === "all"
      ? await rest.get(Routes.applicationGuildCommands(env.CLIENT_ID, env.GUILD_ID))
      : await rest.get(Routes.applicationCommands(env.CLIENT_ID));
    const commandList = Array.isArray(commands) ? commands : [];
    const expected = expectedCommandCount();
    const names = commandList.map((item) => item.name);
    const duplicateNames = names.filter((name, index) => names.indexOf(name) !== index);

    if (duplicateNames.length) {
      checks.push({
        state: "warn",
        title: "Есть дубли slash-команд",
        text: [...new Set(duplicateNames)].join(", ")
      });
    } else if (expected && commandList.length < expected) {
      checks.push({
        state: "warn",
        title: "Slash-команд меньше, чем в коде",
        text: `В Discord: ${commandList.length}, в коде: ${expected}. Нажми обновление команд.`
      });
    } else {
      checks.push({
        state: "ok",
        title: "Slash-команды Discord проверены",
        text: `Найдено команд: ${commandList.length}${expected ? ` из ${expected}` : ""}. Режим: ${scope}.`
      });
    }
  } catch (error) {
    checks.push({
      state: "error",
      title: "Не удалось проверить slash-команды",
      text: error.message || String(error)
    });
  }

  return checks;
}

function psString(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

function botProcess() {
  const output = runPowerShell("Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -match 'src[\\\\/]index[.]js' } | Select-Object -First 1 ProcessId,CommandLine | ConvertTo-Json -Compress");
  if (!output) {
    return null;
  }

  try {
    return JSON.parse(output);
  } catch {
    return null;
  }
}

function stopBotLaunchers() {
  const command = "$launchers = Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'powershell.exe' -and $_.ProcessId -ne $PID -and $_.CommandLine -match 'family-ticket-bot' -and ($_.CommandLine -match 'Family bot launcher' -or $_.CommandLine -match 'start_bot_visible[.]ps1' -or $_.CommandLine -match 'npm start') }; foreach ($launcher in $launchers) { taskkill /PID $launcher.ProcessId /T /F | Out-Null }; if ($launchers) { 'launchers-stopped' } else { 'no-launchers' }";

  return runPowerShell(command);
}

function startBot() {
  if (botProcess()) {
    return "Бот уже запущен.";
  }

  stopBotLaunchers();

  const command = [
    `Set-Location -LiteralPath ${psString(projectDir)}`,
    "Write-Host 'Family bot launcher' -ForegroundColor Magenta",
    "Write-Host 'Starting bot in this visible window...' -ForegroundColor Green",
    "Write-Host 'Do not close this window while you want the bot online.'",
    "npm start",
    "Write-Host ''",
    "Write-Host 'Bot process ended. Press any key to close...'",
    "$null = $Host.UI.RawUI.ReadKey('NoEcho,IncludeKeyDown')"
  ].join("; ");

  runPowerShell(`Start-Process powershell.exe -WorkingDirectory ${psString(projectDir)} -ArgumentList @('-NoExit','-ExecutionPolicy','Bypass','-Command',${psString(command)})`);

  const started = waitForBotStart();
  return started ? "Бот запущен в отдельном окне." : "Окно запуска открыто, но процесс бота пока не найден. Проверь окно запуска.";
}

function waitForBotStart(timeoutMs = 8000) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    if (botProcess()) {
      return true;
    }

    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250);
  }

  return Boolean(botProcess());
}

function waitForBotExit(timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    if (!botProcess()) {
      return true;
    }

    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250);
  }

  return !botProcess();
}

function stopBot() {
  const output = runPowerShell("$p = Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -match 'src[\\\\/]index[.]js' }; if ($p) { $p | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }; 'stopped' } else { 'not-running' }");
  stopBotLaunchers();
  return output.includes("stopped") ? "Бот остановлен." : "Бот уже не был запущен.";
}

function restartBot() {
  const stopped = stopBot();
  const exited = waitForBotExit();

  if (!exited) {
    return `${stopped} Старый процесс не успел закрыться, новый запуск отменен. Нажми перезапуск еще раз.`;
  }

  const started = startBot();
  return `${stopped} ${started}`;
}

function parseEnv() {
  if (!fs.existsSync(envPath)) {
    return {};
  }

  const result = {};
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([^#=\s]+)=(.*)$/);
    if (match) {
      result[match[1]] = match[2];
    }
  }
  return result;
}

function saveEnv(values) {
  const current = parseEnv();
  const next = { ...current };

  for (const [key] of envFields) {
    if (Object.hasOwn(values, key)) {
      next[key] = values[key];
    }
  }

  if (values.DISCORD_TOKEN) {
    next.DISCORD_TOKEN = values.DISCORD_TOKEN;
  }

  fs.mkdirSync(backupDir, { recursive: true });
  fs.copyFileSync(envPath, path.join(backupDir, `.env.${Date.now()}.backup`));

  const orderedKeys = [
    "DISCORD_TOKEN",
    ...envFields.map(([key]) => key),
    ...Object.keys(next).filter((key) => key !== "DISCORD_TOKEN" && !envFields.some(([field]) => field === key))
  ];
  const uniqueKeys = [...new Set(orderedKeys)].filter((key) => Object.hasOwn(next, key));
  fs.writeFileSync(envPath, uniqueKeys.map((key) => `${key}=${next[key] ?? ""}`).join("\n") + "\n");
  changeLog("ENV_SAVE", {
    keys: Object.keys(values).filter((key) => key !== "DISCORD_TOKEN"),
    tokenChanged: Boolean(values.DISCORD_TOKEN)
  });
}

function pagePermission(href) {
  const pathname = href.split("?")[0];
  if (pathname === "/") return null;
  return routePermission("GET", pathname);
}

function nav(currentPath, user = renderUserContext) {
  return pages.filter(([href]) => {
    const permission = pagePermission(href);
    return !permission || hasPermission(user, permission);
  }).map(([href, label]) => {
    const pagePath = href.split("?")[0];
    const active = currentPath === pagePath || (currentPath === "/" && href === "/");
    return `<a class="${active ? "active" : ""}" href="${href}">${label}</a>`;
  }).join("");
}

function layout({ title, subtitle = "", currentPath, message = "", content, user = renderUserContext }) {
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} · Управление ботом</title>
  <style>
    :root {
      color-scheme: dark;
      --bg:#0c0712;
      --surface:#15101d;
      --surface-2:#1d1428;
      --surface-3:#261733;
      --text:#fff8ff;
      --muted:#b9a9c8;
      --soft:#806993;
      --line:#3b2a4b;
      --line-strong:#63447b;
      --accent:#8b5cf6;
      --accent-2:#06b6d4;
      --danger:#ef4444;
      --warn:#f59e0b;
      --ok:#22c55e;
      --shadow:0 18px 55px rgba(0,0,0,.38);
    }
    * { box-sizing:border-box; }
    html { min-height:100%; background:var(--bg); }
    body {
      margin:0;
      min-height:100vh;
      display:grid;
      grid-template-columns:292px minmax(0, 1fr);
      color:var(--text);
      background:
        radial-gradient(circle at 16% 8%, rgba(139,92,246,.22), transparent 32rem),
        radial-gradient(circle at 82% 0%, rgba(6,182,212,.12), transparent 28rem),
        linear-gradient(135deg, #09060d 0%, #14091d 48%, #0b0710 100%);
      font:15px/1.5 Inter, "Segoe UI", Arial, sans-serif;
      letter-spacing:0;
    }
    body::before {
      content:"";
      position:fixed;
      inset:0;
      pointer-events:none;
      background-image:linear-gradient(rgba(255,255,255,.028) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.022) 1px, transparent 1px);
      background-size:42px 42px;
      mask-image:linear-gradient(to bottom, rgba(0,0,0,.8), transparent 72%);
    }
    aside {
      position:sticky;
      top:0;
      height:100vh;
      padding:22px 18px;
      background:rgba(18,12,25,.86);
      border-right:1px solid rgba(255,255,255,.08);
      box-shadow:16px 0 40px rgba(0,0,0,.18);
      backdrop-filter:blur(18px);
      z-index:1;
    }
    main {
      min-width:0;
      width:min(1560px, 100%);
      padding:30px;
      z-index:1;
    }
    h1, h2, h3, p { margin-top:0; }
    h1 { margin-bottom:6px; font-size:34px; line-height:1.1; letter-spacing:0; }
    h2 { font-size:20px; margin-bottom:12px; letter-spacing:0; }
    h3 { font-size:16px; margin-bottom:8px; letter-spacing:0; }
    p { color:var(--muted); margin-bottom:14px; }
    a { color:inherit; }
    .brand {
      display:flex;
      align-items:center;
      gap:12px;
      font-weight:900;
      font-size:22px;
      margin-bottom:22px;
      letter-spacing:0;
    }
    .brand::before {
      content:"A";
      display:grid;
      place-items:center;
      width:38px;
      height:38px;
      border-radius:12px;
      color:white;
      background:linear-gradient(135deg, var(--accent), var(--accent-2));
      box-shadow:0 12px 30px rgba(139,92,246,.34);
      font-size:18px;
    }
    nav { display:grid; gap:6px; }
    nav a, .button {
      color:var(--text);
      text-decoration:none;
      background:transparent;
      border:1px solid transparent;
      border-radius:10px;
      padding:10px 12px;
      font-weight:750;
      transition:background .15s ease, border-color .15s ease, transform .15s ease;
    }
    nav a:hover, .button:hover {
      background:rgba(255,255,255,.06);
      border-color:rgba(255,255,255,.09);
      transform:translateY(-1px);
    }
    nav a.active {
      background:linear-gradient(135deg, rgba(139,92,246,.24), rgba(6,182,212,.12));
      border-color:rgba(167,139,250,.46);
      box-shadow:inset 3px 0 0 var(--accent);
    }
    .top {
      display:flex;
      justify-content:space-between;
      gap:18px;
      align-items:flex-start;
      margin-bottom:22px;
      padding:6px 2px 2px;
    }
    .top p { max-width:760px; margin-bottom:0; }
    .notice {
      background:rgba(34,197,94,.1);
      border:1px solid rgba(34,197,94,.24);
      border-left:4px solid var(--ok);
      border-radius:12px;
      padding:13px 15px;
      margin-bottom:18px;
      box-shadow:0 14px 34px rgba(0,0,0,.14);
    }
    .grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(230px, 1fr)); gap:14px; }
    section, .card {
      background:linear-gradient(180deg, rgba(32,22,43,.94), rgba(24,16,34,.94));
      border:1px solid rgba(255,255,255,.09);
      border-radius:14px;
      padding:20px;
      margin-bottom:18px;
      box-shadow:var(--shadow);
    }
    section > :last-child { margin-bottom:0; }
    .card {
      position:relative;
      overflow:hidden;
      min-height:132px;
    }
    .card::after {
      content:"";
      position:absolute;
      inset:auto -28px -42px auto;
      width:120px;
      height:120px;
      border-radius:999px;
      background:rgba(139,92,246,.12);
      pointer-events:none;
    }
    .card strong { display:block; font-size:36px; line-height:1; margin:9px 0 10px; }
    .card span, .muted { color:var(--muted); }
    .health { display:flex; gap:14px; align-items:center; }
    .dot {
      width:13px;
      height:13px;
      flex:0 0 auto;
      border-radius:50%;
      background:var(--danger);
      box-shadow:0 0 0 7px rgba(239,68,68,.12);
    }
    .dot.ok {
      background:var(--ok);
      box-shadow:0 0 0 7px rgba(34,197,94,.12);
    }
    .toolbar { display:flex; gap:10px; flex-wrap:wrap; align-items:center; margin-top:12px; }
    button, input, select, textarea {
      border-radius:10px;
      border:1px solid rgba(255,255,255,.11);
      background:rgba(14,9,20,.72);
      color:var(--text);
      padding:10px 12px;
      font:inherit;
      outline:none;
    }
    input:focus, select:focus, textarea:focus {
      border-color:rgba(139,92,246,.85);
      box-shadow:0 0 0 3px rgba(139,92,246,.16);
    }
    button {
      border:0;
      background:linear-gradient(135deg, var(--accent), #6d5dfc);
      font-weight:850;
      cursor:pointer;
      box-shadow:0 10px 24px rgba(139,92,246,.24);
    }
    button:hover { filter:brightness(1.08); transform:translateY(-1px); }
    button.danger { background:linear-gradient(135deg, #ef4444, #dc2626); box-shadow:0 10px 24px rgba(239,68,68,.2); }
    button.warn { background:linear-gradient(135deg, #f59e0b, #d97706); box-shadow:0 10px 24px rgba(245,158,11,.18); }
    button.small, .button.small { padding:7px 10px; font-size:13px; border-radius:9px; }
    label span { display:block; color:var(--muted); margin-bottom:6px; font-size:13px; }
    input, select, textarea { width:100%; }
    .settings-grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(330px, 1fr)); gap:14px; }
    .table-wrap {
      overflow-x:auto;
      border:1px solid rgba(255,255,255,.08);
      border-radius:12px;
      background:rgba(12,7,18,.34);
    }
    table { width:100%; border-collapse:collapse; min-width:880px; }
    table.records-wide { min-width:1500px; }
    th, td { border-bottom:1px solid rgba(255,255,255,.07); padding:12px 11px; text-align:left; vertical-align:top; }
    tr:last-child td { border-bottom:0; }
    tbody tr:hover { background:rgba(255,255,255,.035); }
    th {
      color:#d9cdf0;
      font-size:12px;
      text-transform:uppercase;
      background:rgba(255,255,255,.035);
      position:sticky;
      top:0;
      z-index:1;
    }
    td { max-width:280px; overflow-wrap:anywhere; }
    td.actions { width:190px; }
    td.actions .row-actions { display:flex; gap:8px; align-items:center; }
    form { margin:0; }
    code {
      color:#e9d5ff;
      background:rgba(139,92,246,.14);
      border:1px solid rgba(139,92,246,.18);
      border-radius:7px;
      padding:1px 5px;
    }
    textarea { min-height:360px; font-family:Consolas, monospace; resize:vertical; }
    .log-view {
      min-height:560px;
      max-height:70vh;
      overflow:auto;
      white-space:pre-wrap;
      word-break:break-word;
      font:13px/1.45 Consolas, monospace;
      background:#09060d;
      border:1px solid rgba(255,255,255,.08);
      border-radius:12px;
      padding:15px;
      color:#eadcff;
    }
    .tabs {
      display:flex;
      gap:8px;
      flex-wrap:wrap;
      margin-bottom:16px;
      padding:5px;
      border-radius:12px;
      background:rgba(10,6,15,.42);
      width:max-content;
      max-width:100%;
    }
    .tabs a {
      color:var(--text);
      text-decoration:none;
      padding:8px 12px;
      border-radius:9px;
      background:transparent;
      border:1px solid transparent;
      font-weight:750;
    }
    .tabs a:hover { background:rgba(255,255,255,.06); }
    .tabs a.active { background:var(--accent); border-color:var(--accent); box-shadow:0 10px 20px rgba(139,92,246,.22); }
    .danger-zone { border-color:rgba(239,68,68,.32); }
    .help { font-size:13px; color:var(--muted); margin-top:7px; }
    .auth-shell {
      min-height:100vh;
      display:grid;
      grid-template-columns:1fr;
      place-items:center;
      padding:24px;
      background:
        radial-gradient(circle at 30% 10%, rgba(139,92,246,.26), transparent 34rem),
        radial-gradient(circle at 80% 80%, rgba(6,182,212,.16), transparent 30rem),
        var(--bg);
    }
    .auth-card {
      width:min(480px, 100%);
      background:linear-gradient(180deg, rgba(32,22,43,.96), rgba(20,13,29,.96));
      border:1px solid rgba(255,255,255,.1);
      border-radius:18px;
      padding:26px;
      box-shadow:var(--shadow);
    }
    .auth-card h1 { font-size:28px; }
    .auth-card form { display:grid; gap:14px; }
    .permission-grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:10px; }
    .check-row {
      display:flex;
      gap:9px;
      align-items:center;
      padding:10px 11px;
      border:1px solid rgba(255,255,255,.08);
      border-radius:10px;
      background:rgba(10,6,15,.34);
    }
    .check-row input { width:auto; }
    .user-pill {
      display:inline-flex;
      align-items:center;
      gap:8px;
      padding:5px 9px;
      border-radius:999px;
      background:rgba(139,92,246,.15);
      color:#eadcff;
      font-size:13px;
      font-weight:750;
    }
    section:has(.news-list) { display:none; }
    .news-list { display:grid; gap:10px; margin-top:14px; }
    .system-list { display:grid; gap:10px; margin-top:14px; }
    .news-item {
      padding:13px 14px;
      border:1px solid rgba(255,255,255,.08);
      border-radius:12px;
      background:rgba(10,6,15,.34);
    }
    .news-item strong { display:block; margin-bottom:4px; }
    .news-item p { margin:0; }
    ::placeholder { color:#857293; }
    ::selection { background:rgba(139,92,246,.55); }
    @media (max-width: 980px) {
      body { grid-template-columns:1fr; }
      aside { position:relative; height:auto; padding:16px; }
      nav { grid-template-columns:repeat(auto-fit, minmax(138px, 1fr)); }
      main { padding:18px; }
      h1 { font-size:28px; }
      .settings-grid { grid-template-columns:1fr; }
    }
  </style>
</head>
<body>
  <aside>
    <div class="brand"><span>Amateru Bot</span></div>
    <nav>${nav(currentPath, user)}</nav>
  </aside>
  <main>
    <div class="top">
      <div>
        <h1>${escapeHtml(title)}</h1>
        ${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ""}
      </div>
      ${user ? `
        <div class="toolbar" style="margin-top:0; justify-content:flex-end">
          <span class="user-pill">${escapeHtml(user.name || user.login)}${user.owner ? " · владелец" : ""}</span>
          <form method="post" action="/logout"><button class="small" type="submit">Выйти</button></form>
        </div>
      ` : ""}
    </div>
    ${message ? `<div class="notice">${escapeHtml(message)}</div>` : ""}
    ${content}
  </main>
</body>
</html>`;
}

function overviewPage(message = "") {
  const status = db.status();
  const attention = db.attentionItems ? db.attentionItems() : [];
  const activeAttention = attention.filter((item) => item.count > 0);
  const proc = botProcess();
  const content = `
    <section>
      <div class="health">
        <span class="dot ${proc ? "ok" : ""}"></span>
        <div>
          <h2>${proc ? "Бот работает" : "Бот выключен"}</h2>
          <p>${proc ? `Процесс активен, PID ${proc.ProcessId}` : "Запусти бота на странице управления."}</p>
        </div>
      </div>
    </section>
    <section>
      <h2>Что нового</h2>
      <p>Последние изменения, которые добавили в панель и бота ночью.</p>
      <div class="news-list">
        ${whatsNewItems.map((item) => `
          <div class="news-item">
            <strong>${escapeHtml(item.title)}</strong>
            <p>${escapeHtml(item.text)}</p>
          </div>
        `).join("")}
      </div>
    </section>
    <section>
      <h2>Что требует внимания</h2>
      ${activeAttention.length ? `
        <div class="grid">
          ${activeAttention.map((item) => `
            <a class="card button" href="${escapeHtml(item.href)}">
              <span>${escapeHtml(item.title)}</span>
              <strong>${item.count}</strong>
              <p>${escapeHtml(item.hint)}</p>
            </a>
          `).join("")}
        </div>
      ` : "<p>Критичных задач нет. Можно спокойно жить.</p>"}
    </section>
    <div class="grid">
      <a class="card button" href="/records?type=applications"><span>Заявки</span><strong>${status.applications}</strong><p>Анкеты игроков на вступление</p></a>
      <a class="card button" href="/records?type=contracts"><span>Контракты</span><strong>${status.contracts}</strong><p>Активные и сохраненные контракты</p></a>
      <a class="card button" href="/records?type=contractCooldowns"><span>Таймеры</span><strong>${status.contractCooldowns}</strong><p>Ручные КД контрактов</p></a>
      <a class="card button" href="/records?type=reports"><span>Отчеты</span><strong>${status.reports}</strong><p>Отчеты по контрактам</p></a>
      <a class="card button" href="/records?type=giveaways"><span>Розыгрыши</span><strong>${status.giveaways}</strong><p>Созданные розыгрыши</p></a>
      <a class="card button" href="/family"><span>Игровые ID</span><strong>${status.familyMemberStaticIds}</strong><p>Вручную заполненные ID членов семьи</p></a>
    </div>
  `;
  return layout({ title: "Обзор", subtitle: "Короткая сводка без технических счетчиков.", currentPath: "/", message, content });
}

function botPage(message = "") {
  const proc = botProcess();
  const content = `
    <section>
      <h2>Состояние</h2>
      <p>${proc ? `Бот запущен. PID процесса: ${proc.ProcessId}` : "Бот сейчас не запущен."}</p>
      <div class="toolbar">
        <form method="post" action="/bot/start"><button type="submit">Запустить</button></form>
        <form method="post" action="/bot/stop" onsubmit="return confirm('Остановить бота?')"><button class="danger" type="submit">Остановить</button></form>
        <form method="post" action="/bot/restart" onsubmit="return confirm('Перезапустить бота?')"><button class="warn" type="submit">Перезапустить</button></form>
      </div>
    </section>
    <section>
      <h2>Slash-команды</h2>
      <p>Нажимай после добавления новых команд или переноса бота на другой сервер.</p>
      <form method="post" action="/register"><button type="submit">Обновить команды в Discord</button></form>
    </section>
  `;
  return layout({ title: "Бот", subtitle: "Запуск, остановка и регистрация команд.", currentPath: "/bot", message, content });
}

function checkRow(state, title, text) {
  const colors = {
    ok: "#22c55e",
    warn: "#f59e0b",
    error: "#ef4444"
  };
  const labels = {
    ok: "OK",
    warn: "Внимание",
    error: "Ошибка"
  };

  return `
    <div class="news-item">
      <strong><span style="color:${colors[state] || colors.warn}">${labels[state] || labels.warn}</span> · ${escapeHtml(title)}</strong>
      <p>${escapeHtml(text)}</p>
    </div>
  `;
}

async function systemPage(message = "") {
  const env = parseEnv();
  const proc = botProcess();
  const health = await readLocalBotJson("/health");
  const attention = db.attentionItems ? db.attentionItems() : [];
  const requiredEnv = ["DISCORD_TOKEN", "CLIENT_ID", "GUILD_ID", "RESPONSIBLE_ROLE_ID"];
  const missingEnv = requiredEnv.filter((key) => !env[key]);
  const nodeModulesOk = fs.existsSync(path.join(projectDir, "node_modules"));
  const packageOk = fs.existsSync(path.join(projectDir, "package.json"));
  const dataOk = fs.existsSync(db.dataPath);
  const systemChannel = env.BOT_SYSTEM_CHANNEL_ID || env.LOG_CHANNEL_ID;
  const warningAttention = attention.filter((item) => item.count > 0);
  const syntaxResults = syntaxCheckFiles();
  const syntaxErrors = syntaxResults.filter((item) => !item.ok);
  const discordChecks = await discordSystemChecks(env);
  const checks = [
    proc
      ? { state: "ok", title: "Процесс бота найден", text: `PID ${proc.ProcessId}.` }
      : { state: "error", title: "Процесс бота не найден", text: "Админка не видит node.exe с src/index.js. Запусти бота или проверь путь запуска." },
    health.ok
      ? { state: "ok", title: "Бот отвечает изнутри", text: `${health.tag || "Discord bot"} · uptime ${Math.floor((health.uptimeSeconds || 0) / 60)} мин.` }
      : {
        state: proc ? "warn" : "error",
        title: "Внутренний health-check не отвечает",
        text: proc
          ? `Процесс бота есть, но порт LOCAL_REFRESH_PORT=${localRefreshPort} не отвечает: ${health.error || "нет ответа"}. Обычно это значит, что бот запущен старой версией, его не перезапустили после обновления, или LOCAL_REFRESH_PORT в .env у бота и админки отличается.`
          : `Процесс бота не найден, поэтому порт LOCAL_REFRESH_PORT=${localRefreshPort} не отвечает: ${health.error || "нет ответа"}.`
      },
    missingEnv.length
      ? { state: "error", title: "Не заполнены важные настройки", text: missingEnv.join(", ") }
      : { state: "ok", title: ".env выглядит рабочим", text: "Главные обязательные поля заполнены." },
    systemChannel
      ? { state: "ok", title: "Канал системных логов указан", text: `BOT_SYSTEM_CHANNEL_ID/LOG_CHANNEL_ID: ${systemChannel}` }
      : { state: "warn", title: "Канал системных логов не указан", text: "Заполни BOT_SYSTEM_CHANNEL_ID, чтобы бот писал запуск и ошибки в Discord." },
    nodeModulesOk
      ? { state: "ok", title: "Зависимости установлены", text: "Папка node_modules найдена." }
      : { state: "error", title: "Зависимости не найдены", text: "Запусти npm install в папке проекта." },
    packageOk
      ? { state: "ok", title: "package.json найден", text: "Проект выглядит на месте." }
      : { state: "error", title: "package.json не найден", text: "Проверь, что админка запущена из папки проекта." },
    dataOk
      ? { state: "ok", title: "База найдена", text: db.dataPath }
      : { state: "warn", title: "База пока не найдена", text: "Файл базы появится после первой записи, но если бот уже работал — проверь перенос data." },
    syntaxErrors.length
      ? { state: "error", title: "Есть ошибки в JS-файлах", text: syntaxErrors.map((item) => `${item.file}: ${item.error}`).join("; ") }
      : { state: "ok", title: "Синтаксис ключевых файлов в порядке", text: syntaxResults.map((item) => item.file).join(", ") },
    warningAttention.length
      ? { state: "warn", title: "Есть задачи в базе", text: warningAttention.map((item) => `${item.title}: ${item.count}`).join("; ") }
      : { state: "ok", title: "Критичных задач в базе нет", text: "Главная админки не видит открытых задач." },
    ...discordChecks
  ];

  const content = `
    <section>
      <div class="health">
        <span class="dot ${health.ok ? "ok" : ""}"></span>
        <div>
          <h2>${health.ok ? "Бот живой и отвечает" : "Нужна проверка"}</h2>
          <p>${health.ok ? `Внутренний health-check получен от ${escapeHtml(health.tag || "бота")}.` : "Админка не смогла получить подтверждение от бота."}</p>
        </div>
      </div>
      <div class="toolbar">
        <a class="button" href="/system">Обновить проверку</a>
        <a class="button" href="/bot">Управление запуском</a>
        <a class="button" href="/logs">Открыть логи</a>
        <form method="post" action="/system/register"><button type="submit">Обновить команды</button></form>
        <form method="post" action="/system/refresh-lists"><button type="submit">Синхронизировать списки</button></form>
        <form method="post" action="/system/backup"><button type="submit">Создать бэкап</button></form>
      </div>
    </section>
    <section>
      <h2>Проверки</h2>
      <div class="system-list">
        ${checks.map((item) => checkRow(item.state, item.title, item.text)).join("")}
      </div>
    </section>
  `;

  return layout({ title: "Диагностика", subtitle: "Быстрая проверка запуска, настроек, базы и связи с ботом.", currentPath: "/system", message, content });
}

function settingsPage(message = "") {
  const env = parseEnv();
  const content = `
    <section>
      <h2>Настройки .env</h2>
      <p>После сохранения перезапусти бота. Токен скрыт: заполняй поле токена только если хочешь заменить его.</p>
      <form method="post" action="/env" class="settings-grid">
        <label>
          <span>Токен бота</span>
          <input type="password" name="DISCORD_TOKEN" placeholder="Оставить текущий токен">
        </label>
        ${envFields.map(([key, label]) => `
          <label>
            <span>${escapeHtml(label)} <code>${escapeHtml(key)}</code></span>
            <input name="${escapeHtml(key)}" value="${escapeHtml(env[key] || "")}">
          </label>
        `).join("")}
        <div><button type="submit">Сохранить настройки</button></div>
      </form>
    </section>
    <section>
      <h2>Тест ежедневной сводки</h2>
      <p>Отправит сводку в <code>DAILY_SUMMARY_CHANNEL_ID</code>. Если канал пустой, бот использует <code>STATS_CHANNEL_ID</code>.</p>
      <form method="post" action="/daily-summary-test">
        <button type="submit">Отправить тест сводки</button>
      </form>
    </section>
  `;
  return layout({ title: "Настройки", subtitle: "ID сервера, ролей, каналов и активность бота.", currentPath: "/settings", message, content });
}

function authPage({ title, subtitle, action, button, message = "", login = "", name = "", setup = false }) {
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} · Amateru Bot</title>
  <style>${layout({ title: "", content: "", currentPath: "" }).match(/<style>([\s\S]*?)<\/style>/)?.[1] || ""}</style>
</head>
<body class="auth-shell">
  <section class="auth-card">
    <h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(subtitle)}</p>
    ${message ? `<div class="notice">${escapeHtml(message)}</div>` : ""}
    <form method="post" action="${escapeHtml(action)}">
      ${setup ? `
        <label>
          <span>Имя в панели</span>
          <input name="name" value="${escapeHtml(name)}" required>
        </label>
      ` : ""}
      <label>
        <span>Логин</span>
        <input name="login" value="${escapeHtml(login)}" autocomplete="username" required>
      </label>
      <label>
        <span>Пароль</span>
        <input type="password" name="password" autocomplete="${setup ? "new-password" : "current-password"}" required>
      </label>
      ${setup ? `
        <label>
          <span>Повтори пароль</span>
          <input type="password" name="password2" autocomplete="new-password" required>
        </label>
      ` : ""}
      <button type="submit">${escapeHtml(button)}</button>
    </form>
  </section>
</body>
</html>`;
}

function loginPage(message = "") {
  return authPage({
    title: "Вход в панель",
    subtitle: "Введи логин и пароль администратора.",
    action: "/login",
    button: "Войти",
    message
  });
}

function setupPage(message = "") {
  return authPage({
    title: "Первичная настройка",
    subtitle: "Создай первого владельца панели. Этот аккаунт получит все права.",
    action: "/setup",
    button: "Создать владельца",
    message,
    setup: true,
    name: "Владелец"
  });
}

function permissionCheckboxes(selected = [], disabled = false) {
  return Object.entries(permissionLabels).map(([key, label]) => `
    <label class="check-row">
      <input type="checkbox" name="perm_${escapeHtml(key)}" value="1" ${selected.includes(key) ? "checked" : ""} ${disabled ? "disabled" : ""}>
      <span>${escapeHtml(label)}</span>
    </label>
  `).join("");
}

function usersPage(message = "") {
  const users = readAdminUsers().users;
  const content = `
    <section>
      <h2>Добавить пользователя</h2>
      <p>Создай аккаунт для человека и выбери, какие разделы панели ему доступны.</p>
      <form method="post" action="/users/create" class="settings-grid">
        <label>
          <span>Имя в панели</span>
          <input name="name" placeholder="Например: Алексей" required>
        </label>
        <label>
          <span>Логин</span>
          <input name="login" placeholder="Например: alex" required>
        </label>
        <label>
          <span>Пароль</span>
          <input type="password" name="password" placeholder="Минимум 6 символов" required>
        </label>
        <div style="grid-column:1 / -1">
          <span class="muted">Права</span>
          <div class="permission-grid">${permissionCheckboxes()}</div>
        </div>
        <div><button type="submit">Добавить пользователя</button></div>
      </form>
    </section>
    <section>
      <h2>Пользователи панели</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Имя</th><th>Логин</th><th>Роль</th><th>Права</th><th>Создан</th><th>Действия</th></tr></thead>
          <tbody>
            ${users.map((user) => `
              <tr>
                <td>${escapeHtml(user.name || user.login)}</td>
                <td><code>${escapeHtml(user.login)}</code></td>
                <td>${user.owner ? "Владелец" : "Пользователь"}${user.active === false ? " · выключен" : ""}</td>
                <td>${user.owner ? "Все права" : (user.permissions || []).map((key) => escapeHtml(permissionLabels[key] || key)).join(", ") || "-"}</td>
                <td>${escapeHtml(user.createdAt || "-")}</td>
                <td class="actions">
                  <div class="row-actions">
                    <a class="button small" href="/users/edit?id=${encodeURIComponent(user.id)}">Открыть</a>
                    ${user.owner ? "" : `
                      <form method="post" action="/users/delete" onsubmit="return confirm('Удалить пользователя ${escapeHtml(user.login)}?')">
                        <input type="hidden" name="id" value="${escapeHtml(user.id)}">
                        <button class="danger small" type="submit">Удалить</button>
                      </form>
                    `}
                  </div>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </section>
  `;

  return layout({ title: "Пользователи", subtitle: "Доступы к удаленной панели управления.", currentPath: "/users", message, content });
}

function editUserPage(id, message = "") {
  const user = readAdminUsers().users.find((item) => item.id === id);
  if (!user) {
    return layout({ title: "Пользователь не найден", currentPath: "/users", message, content: "<section><p>Такого пользователя нет.</p></section>" });
  }

  const content = `
    <section>
      <h2>${escapeHtml(user.name || user.login)}</h2>
      <form method="post" action="/users/save" class="settings-grid">
        <input type="hidden" name="id" value="${escapeHtml(user.id)}">
        <label>
          <span>Имя в панели</span>
          <input name="name" value="${escapeHtml(user.name || "")}" required>
        </label>
        <label>
          <span>Логин</span>
          <input name="login" value="${escapeHtml(user.login)}" required ${user.owner ? "readonly" : ""}>
        </label>
        <label>
          <span>Новый пароль</span>
          <input type="password" name="password" placeholder="Оставь пустым, если не меняешь">
        </label>
        <label class="check-row">
          <input type="checkbox" name="active" value="1" ${user.active !== false ? "checked" : ""} ${user.owner ? "disabled" : ""}>
          <span>Аккаунт включен</span>
        </label>
        <div style="grid-column:1 / -1">
          <span class="muted">Права</span>
          <div class="permission-grid">${permissionCheckboxes(user.permissions || [], user.owner)}</div>
          ${user.owner ? `<p class="help">Владелец всегда имеет все права.</p>` : ""}
        </div>
        <div class="toolbar">
          <button type="submit">Сохранить пользователя</button>
          <a class="button" href="/users">Назад</a>
        </div>
      </form>
    </section>
  `;

  return layout({ title: "Редактирование пользователя", subtitle: "Права и пароль доступа к панели.", currentPath: "/users", message, content });
}

async function getTeruMembers() {
  const env = parseEnv();
  if (!env.DISCORD_TOKEN || !env.GUILD_ID || !env.TERU_ROLE_ID) {
    return { members: [], error: "Не заполнены DISCORD_TOKEN, GUILD_ID или TERU_ROLE_ID." };
  }

  try {
    const rest = new REST({ version: "10" }).setToken(env.DISCORD_TOKEN);
    const fetchedMembers = await rest.get(Routes.guildMembers(env.GUILD_ID), {
      query: new URLSearchParams({ limit: "1000" })
    });

    const members = fetchedMembers
      .filter((member) => Array.isArray(member.roles) && member.roles.includes(env.TERU_ROLE_ID))
      .map((member) => ({
        userId: member.user.id,
        name: member.nick || member.user.global_name || member.user.username || member.user.id,
        username: member.user.username || member.user.id
      }))
      .sort((left, right) => left.name.localeCompare(right.name, "ru"));

    return { members, error: "" };
  } catch (error) {
    return { members: [], error: error.message };
  }
}

function manualStaticIdForm() {
  return `
    <section>
      <h2>Добавить вручную</h2>
      <p>Если участника нет в списке, вставь Discord ID участника и его статический ID из игры.</p>
      <form method="post" action="/static-id-one" class="toolbar">
        <input name="userId" placeholder="Discord ID участника" style="max-width:260px">
        <input name="displayName" placeholder="Ник в таблице" style="max-width:260px">
        <input name="staticId" placeholder="Статический ID из игры" style="max-width:260px">
        <button type="submit">Сохранить</button>
      </form>
    </section>
  `;
}

async function familyPage(message = "") {
  const { members, error } = await getTeruMembers();
  const savedMeta = Object.fromEntries(db.listStaticIds().map((item) => [item.userId, item]));
  const content = `
    <section>
      <h2>Статические ID из игры</h2>
      <p>Бот не узнает эти ID сам. Ты вписываешь их руками напротив каждого участника, а таблица /члены-семьи показывает сохраненное значение.</p>
      ${error ? `<div class="notice">${escapeHtml(error)}</div>` : ""}
      ${members.length ? `
        <form method="post" action="/static-ids">
          <div class="table-wrap">
            <table>
              <thead><tr><th>Участник</th><th>Discord ID</th><th>Ник в таблице</th><th>Статический ID из игры</th></tr></thead>
              <tbody>
                ${members.map((member) => `
                  <tr>
                    <td>${escapeHtml(member.name)} <span class="muted">@${escapeHtml(member.username)}</span></td>
                    <td><code>${escapeHtml(member.userId)}</code></td>
                    <td><input name="name_${escapeHtml(member.userId)}" value="${escapeHtml(savedMeta[member.userId]?.displayName || "")}" placeholder="${escapeHtml(member.name)}"></td>
                    <td><input name="static_${escapeHtml(member.userId)}" value="${escapeHtml(savedMeta[member.userId]?.staticId || "")}" placeholder="Например: 12345"></td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
          <div class="toolbar"><button type="submit">Сохранить игровые ID</button></div>
        </form>
      ` : `<p class="muted">Участников TERU не удалось показать.</p>`}
    </section>
    ${manualStaticIdForm()}
  `;
  return layout({ title: "Члены семьи", subtitle: "Ручное заполнение игровых статических ID.", currentPath: "/family", message, content });
}

function adjustmentValue(profile, key, period) {
  return profile.adjustments?.[key]?.[period] ?? 0;
}

function profilesPage(message = "") {
  const profiles = db.listProfileStats();
  const content = `
    <section>
      <h2>Профили семьи</h2>
      <p>Здесь можно исправлять данные, которые используются в команде <code>/профиль-семьи</code> и в топах. Поправки добавляются к тому, что бот насчитал сам.</p>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Участник</th><th>Статик</th><th>ДР</th><th>Контракты</th><th>Стартовал</th><th>Отчеты</th><th>Розыгрыши</th><th>Победы</th><th>Действия</th></tr></thead>
          <tbody>
            ${profiles.map((profile) => `
              <tr>
                <td>${escapeHtml(profile.displayName || "-")}<br><code>${escapeHtml(profile.userId)}</code></td>
                <td>${escapeHtml(profile.staticId || "-")}</td>
                <td>${escapeHtml(profile.birthday || "-")}</td>
                <td><strong>${profile.total.contractsParticipated}</strong> <span class="muted">(${adjustmentValue(profile, "contractsParticipated", "all") >= 0 ? "+" : ""}${adjustmentValue(profile, "contractsParticipated", "all")})</span></td>
                <td><strong>${profile.total.contractsStarted}</strong> <span class="muted">(${adjustmentValue(profile, "contractsStarted", "all") >= 0 ? "+" : ""}${adjustmentValue(profile, "contractsStarted", "all")})</span></td>
                <td><strong>${profile.total.acceptedReports}</strong> <span class="muted">(${adjustmentValue(profile, "acceptedReports", "all") >= 0 ? "+" : ""}${adjustmentValue(profile, "acceptedReports", "all")})</span></td>
                <td><strong>${profile.total.giveawayParticipated}</strong> <span class="muted">(${adjustmentValue(profile, "giveawayParticipated", "all") >= 0 ? "+" : ""}${adjustmentValue(profile, "giveawayParticipated", "all")})</span></td>
                <td><strong>${profile.total.giveawayWins}</strong> <span class="muted">(${adjustmentValue(profile, "giveawayWins", "all") >= 0 ? "+" : ""}${adjustmentValue(profile, "giveawayWins", "all")})</span></td>
                <td class="actions"><a class="button small" href="/profiles/edit?userId=${encodeURIComponent(profile.userId)}">Изменить</a></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </section>
    <section>
      <h2>Добавить профиль вручную</h2>
      <form method="get" action="/profiles/edit" class="toolbar">
        <input name="userId" placeholder="Discord ID участника" style="max-width:320px">
        <button type="submit">Открыть профиль</button>
      </form>
    </section>
  `;

  return layout({ title: "Профили и топы", subtitle: "Ручные поправки для профилей и рейтингов.", currentPath: "/profiles", message, content });
}

function statInput(profile, key, label) {
  const raw = profile.raw?.[key] ?? 0;
  const total = profile.total?.[key] ?? raw;
  return `
    <section>
      <h2>${escapeHtml(label)}</h2>
      <p>Бот насчитал: <strong>${raw}</strong>. Сейчас в профиле за все время: <strong>${total}</strong>.</p>
      <div class="settings-grid">
        <label><span>Поправка за все время</span><input type="number" name="${key}_all" value="${escapeHtml(adjustmentValue(profile, key, "all"))}"></label>
        <label><span>Поправка за месяц</span><input type="number" name="${key}_month" value="${escapeHtml(adjustmentValue(profile, key, "month"))}"></label>
        <label><span>Поправка за неделю</span><input type="number" name="${key}_week" value="${escapeHtml(adjustmentValue(profile, key, "week"))}"></label>
      </div>
    </section>
  `;
}

function profileEditPage(userId, message = "") {
  if (!String(userId || "").trim()) {
    return layout({
      title: "Профиль семьи",
      subtitle: "Укажи Discord ID участника.",
      currentPath: "/profiles",
      message,
      content: `<section><h2>Нужен Discord ID</h2><p>Вернись назад и вставь Discord ID участника, чей профиль нужно открыть.</p><a class="button" href="/profiles">Назад</a></section>`
    });
  }

  userId = String(userId).trim();
  const profile = db.listProfileStats().find((item) => item.userId === userId) || {
    userId,
    displayName: "",
    staticId: "",
    birthday: "",
    raw: { contractsStarted: 0, contractsParticipated: 0, acceptedReports: 0, giveawayParticipated: 0, giveawayWins: 0 },
    total: { contractsStarted: 0, contractsParticipated: 0, acceptedReports: 0, giveawayParticipated: 0, giveawayWins: 0 },
    adjustments: {}
  };
  const content = `
    <form method="post" action="/profiles/save">
      <input type="hidden" name="userId" value="${escapeHtml(profile.userId)}">
      <section>
        <h2>Основная информация</h2>
        <div class="settings-grid">
          <label><span>Discord ID</span><input value="${escapeHtml(profile.userId)}" readonly></label>
          <label><span>Ник в профиле/таблице</span><input name="displayName" value="${escapeHtml(profile.displayName || "")}"></label>
          <label><span>Статический ID</span><input name="staticId" value="${escapeHtml(profile.staticId || "")}"></label>
          <label><span>День рождения</span><input name="birthday" value="${escapeHtml(profile.birthday || "")}" placeholder="ДД.ММ"></label>
        </div>
      </section>
      ${statInput(profile, "contractsParticipated", "Участия в контрактах")}
      ${statInput(profile, "contractsStarted", "Начал контрактов")}
      ${statInput(profile, "acceptedReports", "Принятые отчеты")}
      ${statInput(profile, "giveawayParticipated", "Участия в розыгрышах")}
      ${statInput(profile, "giveawayWins", "Победы в розыгрышах")}
      <section>
        <div class="toolbar">
          <button type="submit">Сохранить профиль</button>
          <a class="button" href="/profiles">Назад</a>
        </div>
      </section>
    </form>
  `;

  return layout({ title: "Профиль семьи", subtitle: "Данные профиля и ручные поправки статистики.", currentPath: "/profiles", message, content });
}

function welcomeTestForm(members = []) {
  return `
    <section>
      <h2>Тест приветствия</h2>
      <p>Отправит приветствие сразу в выбранный канал. Выдавать роль TERU для теста не нужно.</p>
      <form method="post" action="/welcome-test" class="settings-grid">
        <label>
          <span>Выбрать участника TERU</span>
          <select name="savedUserId">
            <option value="">Не выбирать, заполню вручную</option>
            ${members.map((member) => `
              <option value="${escapeHtml(member.userId)}" data-name="${escapeHtml(member.name)}">${escapeHtml(member.name)} — @${escapeHtml(member.username)}</option>
            `).join("")}
          </select>
        </label>
        <label>
          <span>Discord ID для ручного теста</span>
          <input name="userId" placeholder="Если не выбрал из списка">
        </label>
        <label>
          <span>Ник для ручного теста</span>
          <input name="displayName" placeholder="Например: Teiker">
        </label>
        <div><button type="submit">Отправить тест приветствия</button></div>
      </form>
    </section>
  `;
}

async function welcomePage(message = "") {
  const settings = db.getFamilyWelcomeSettings();
  const { members, error } = await getTeruMembers();
  const content = `
    <section>
      <h2>Приветствие при выдаче TERU</h2>
      <p>Когда участнику выдают роль TERU, бот отправит это сообщение в выбранный канал.</p>
      <form method="post" action="/welcome-settings">
        <label>
          <span>ID канала для приветствия</span>
          <input name="channelId" value="${escapeHtml(settings.channelId || "")}" placeholder="Канал, куда бот отправит приветствие">
        </label>
        <label>
          <span>ID канала, где писать день рождения</span>
          <input name="birthdaysChannelId" value="${escapeHtml(settings.birthdaysChannelId || "")}" placeholder="Можно использовать в тексте как {birthdaysChannel}">
        </label>
        <label>
          <span>Текст приветствия</span>
          <textarea name="messageTemplate" style="min-height:220px">${escapeHtml(settings.messageTemplate || "")}</textarea>
        </label>
        <p class="help">Шаблоны: <code>{user}</code> — упоминание участника, <code>{name}</code> — серверный ник, <code>{birthdaysChannel}</code> — канал для даты рождения.</p>
        <div class="toolbar"><button type="submit">Сохранить приветствие</button></div>
      </form>
    </section>
    ${error ? `<div class="notice">${escapeHtml(error)}</div>` : ""}
    ${welcomeTestForm(members)}
  `;

  return layout({ title: "Приветствие TERU", subtitle: "Сообщение для новых членов семьи.", currentPath: "/welcome", message, content });
}

function manualBirthdayForm() {
  return `
    <section>
      <h2>Добавить день рождения вручную</h2>
      <p>Если участника нет в списке TERU, вставь его Discord ID, имя для поздравления и дату в формате ДД.ММ.</p>
      <form method="post" action="/birthday-one" class="toolbar">
        <input name="userId" placeholder="Discord ID участника" style="max-width:260px">
        <input name="displayName" placeholder="Имя для поздравления" style="max-width:260px">
        <input name="date" placeholder="Например: 15.08" style="max-width:180px">
        <button type="submit">Сохранить</button>
      </form>
    </section>
  `;
}

function birthdayDateText(value) {
  return String(value || "").replace(/^(\d{2})-(\d{2})$/, "$2.$1") || "";
}

function birthdayTestForm(savedBirthdays) {
  const birthdays = Object.values(savedBirthdays);

  return `
    <section>
      <h2>Тест поздравления</h2>
      <p>Отправит тестовое поздравление сразу в выбранный канал. Реальная дата ДР не нужна.</p>
      <form method="post" action="/birthday-test" class="settings-grid">
        <label>
          <span>Выбрать из сохраненных</span>
          <select name="savedUserId">
            <option value="">Не выбирать, заполню вручную</option>
            ${birthdays.map((birthday) => `
              <option value="${escapeHtml(birthday.userId)}">${escapeHtml(birthday.displayName || birthday.userId)} — ${escapeHtml(birthday.dateText || birthdayDateText(birthday.date))}</option>
            `).join("")}
          </select>
        </label>
        <label>
          <span>Discord ID для ручного теста</span>
          <input name="userId" placeholder="Если не выбрал из списка">
        </label>
        <label>
          <span>Имя для ручного теста</span>
          <input name="displayName" placeholder="Например: Teiker">
        </label>
        <label>
          <span>Дата для ручного теста</span>
          <input name="date" placeholder="Например: 15.08">
        </label>
        <div><button type="submit">Отправить тест поздравления</button></div>
      </form>
    </section>
  `;
}

async function birthdaysPage(message = "") {
  const { members, error } = await getTeruMembers();
  const savedBirthdays = Object.fromEntries(db.listBirthdays().map((item) => [item.userId, item]));
  const savedMeta = Object.fromEntries(db.listStaticIds().map((item) => [item.userId, item]));
  const settings = db.getBirthdaySettings();
  const content = `
    <section>
      <h2>Тексты поздравлений</h2>
      <p>Можно добавить несколько вариантов. Бот выберет один случайно. Разделяй варианты строкой <code>---</code>. Шаблоны: <code>{user}</code> — упоминание в Discord, <code>{name}</code> — имя, <code>{date}</code> — дата ДР.</p>
      <form method="post" action="/birthday-settings">
        <label>
          <span>ID канала для поздравлений</span>
          <input name="channelId" value="${escapeHtml(settings.channelId || "")}" placeholder="Если пусто, бот возьмет BIRTHDAY_CHANNEL_ID, STATS_CHANNEL_ID или LOG_CHANNEL_ID">
        </label>
        <label>
          <span>Варианты поздравлений</span>
          <textarea name="messageTemplate" style="min-height:260px" placeholder="С днем рождения, {user}! ...&#10;---&#10;{name}, поздравляем с днем рождения! ...">${escapeHtml(birthdayTemplatesText(settings))}</textarea>
        </label>
        <div class="toolbar"><button type="submit">Сохранить поздравления</button></div>
      </form>
    </section>
    <section>
      <h2>Дни рождения участников</h2>
      <p>Дата указывается как <code>ДД.ММ</code>. Если дата пустая, участник останется в таблице, но бот не будет поздравлять его автоматически.</p>
      ${error ? `<div class="notice">${escapeHtml(error)}</div>` : ""}
      ${members.length ? `
        <form method="post" action="/birthdays">
          <div class="table-wrap">
            <table>
              <thead><tr><th>Участник</th><th>Discord ID</th><th>Имя в поздравлении</th><th>День рождения</th><th>Последний раз поздравляли</th></tr></thead>
              <tbody>
                ${members.map((member) => {
                  const saved = savedBirthdays[member.userId] || {};
                  const defaultName = saved.displayName || savedMeta[member.userId]?.displayName || member.name;
                  return `
                    <tr>
                      <td>${escapeHtml(member.name)} <span class="muted">@${escapeHtml(member.username)}</span></td>
                      <td><code>${escapeHtml(member.userId)}</code></td>
                      <td><input name="name_${escapeHtml(member.userId)}" value="${escapeHtml(defaultName)}" placeholder="${escapeHtml(member.name)}"></td>
                      <td><input name="birthday_${escapeHtml(member.userId)}" value="${escapeHtml(saved.dateText || "")}" placeholder="ДД.ММ"></td>
                      <td>${escapeHtml(saved.lastCongratulatedYear || "-")}</td>
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>
          <div class="toolbar"><button type="submit">Сохранить дни рождения</button></div>
        </form>
      ` : `<p class="muted">Участников TERU не удалось показать.</p>`}
    </section>
    ${birthdayTestForm(savedBirthdays)}
    ${manualBirthdayForm()}
  `;

  return layout({ title: "Дни рождения", subtitle: "Автоматические поздравления участников семьи.", currentPath: "/birthdays", message, content });
}

function contractTemplatesPage(message = "") {
  const templates = db.listContractTemplates();
  const cards = templates.map((template) => `
    <section>
      <h2>${escapeHtml(template.name)}</h2>
      <p>Key: <code>${escapeHtml(template.key)}</code></p>
      <input type="hidden" name="key_${escapeHtml(template.key)}" value="${escapeHtml(template.key)}">
      <label>
        <span>Включен</span>
        <select name="enabled_${escapeHtml(template.key)}">
          <option value="true"${template.enabled ? " selected" : ""}>Да</option>
          <option value="false"${!template.enabled ? " selected" : ""}>Нет</option>
        </select>
      </label>
      <label>
        <span>Название</span>
        <input name="name_${escapeHtml(template.key)}" value="${escapeHtml(template.name)}">
      </label>
      <label>
        <span>Лимит участников</span>
        <input type="number" min="1" max="25" name="participantLimit_${escapeHtml(template.key)}" value="${escapeHtml(template.participantLimit)}">
      </label>
      <label>
        <span>Сколько скринов нужно для отчета</span>
        <input type="number" min="1" max="25" name="requiredScreenshots_${escapeHtml(template.key)}" value="${escapeHtml(template.requiredScreenshots)}">
      </label>
      <label>
        <span>ID роли для пинга</span>
        <input name="mentionRoleId_${escapeHtml(template.key)}" value="${escapeHtml(template.mentionRoleId)}" placeholder="Пусто = CONTRACT_MENTION_ROLE_ID">
      </label>
      <label>
        <span>Стиль картинки</span>
        <select name="imageTone_${escapeHtml(template.key)}">
          <option value="gold"${template.imageTone === "gold" ? " selected" : ""}>Gold</option>
          <option value="cyan"${template.imageTone === "cyan" ? " selected" : ""}>Cyan</option>
          <option value="violet"${template.imageTone === "violet" ? " selected" : ""}>Violet</option>
        </select>
      </label>
      <label>
        <span>Подзаголовок картинки</span>
        <input name="imageSubtitle_${escapeHtml(template.key)}" value="${escapeHtml(template.imageSubtitle)}">
      </label>
      <label style="grid-column:1/-1">
        <span>Описание карточки контракта</span>
        <textarea name="description_${escapeHtml(template.key)}" style="min-height:150px">${escapeHtml(template.description)}</textarea>
      </label>
    </section>
  `).join("");

  const content = `
    <form method="post" action="/contract-templates">
      <section>
        <h2>Добавить новый контракт</h2>
        <div class="settings-grid">
          <label>
            <span>Ключ контракта</span>
            <input name="newKey" placeholder="Например: medicine">
            <p class="help">Только латиница, цифры, _ или -. Это внутренний ID кнопки.</p>
          </label>
          <label>
            <span>Название</span>
            <input name="newName" placeholder="Например: Медикаменты">
          </label>
          <label>
            <span>Лимит участников</span>
            <input type="number" min="1" max="25" name="newParticipantLimit" value="5">
          </label>
          <label>
            <span>Сколько скринов нужно</span>
            <input type="number" min="1" max="25" name="newRequiredScreenshots" value="5">
          </label>
          <label>
            <span>ID роли для пинга</span>
            <input name="newMentionRoleId" placeholder="Пусто = CONTRACT_MENTION_ROLE_ID">
          </label>
          <label>
            <span>Стиль картинки</span>
            <select name="newImageTone">
              <option value="gold">Gold</option>
              <option value="cyan">Cyan</option>
              <option value="violet">Violet</option>
            </select>
          </label>
          <label>
            <span>Подзаголовок картинки</span>
            <input name="newImageSubtitle" placeholder="Например: Работаем вместе">
          </label>
          <label style="grid-column:1/-1">
            <span>Описание карточки</span>
            <textarea name="newDescription" style="min-height:130px" placeholder="Текст, который будет в карточке контракта после старта"></textarea>
          </label>
        </div>
      </section>
      <div class="settings-grid">${cards}</div>
      <div class="toolbar"><button type="submit">Сохранить шаблоны</button></div>
    </form>
  `;

  return layout({
    title: "Шаблоны контрактов",
    subtitle: "Настройка названий, лимитов, скринов, пингов и карточек контрактов.",
    currentPath: "/contract-templates",
    message,
    content
  });
}

function announcePage(message = "") {
  const env = parseEnv();
  const content = `
    <section>
      <h2>Опубликовать объявление</h2>
      <p>Бот отправит сообщение в выбранный канал. Роль можно оставить пустой, если пинг не нужен.</p>
      <form method="post" action="/announce" class="settings-grid">
        <label>
          <span>ID канала</span>
          <input name="channelId" value="${escapeHtml(env.CHANGELOG_CHANNEL_ID || env.LOG_CHANNEL_ID || "")}" required>
        </label>
        <label>
          <span>ID роли для пинга</span>
          <input name="roleId" value="${escapeHtml(env.TERU_ROLE_ID || "")}">
        </label>
        <label>
          <span>Заголовок</span>
          <input name="title" value="Объявление семьи" required>
        </label>
        <label style="grid-column:1/-1">
          <span>Текст объявления</span>
          <textarea name="text" rows="9" required></textarea>
        </label>
        <div><button type="submit">Отправить объявление</button></div>
      </form>
    </section>
  `;
  return layout({ title: "Объявления", subtitle: "Публикация сообщений в Discord от имени бота.", currentPath: "/announce", message, content });
}

async function sendAdminAnnouncement({ channelId, roleId, title, text }) {
  const env = parseEnv();
  const cleanChannelId = String(channelId || "").trim();
  const cleanRoleId = String(roleId || "").trim();

  if (!env.DISCORD_TOKEN) {
    throw new Error("Не заполнен DISCORD_TOKEN.");
  }

  if (!cleanChannelId) {
    throw new Error("Укажи ID канала.");
  }

  const rest = new REST({ version: "10" }).setToken(env.DISCORD_TOKEN);
  await rest.post(Routes.channelMessages(cleanChannelId), {
    body: {
      content: cleanRoleId ? `<@&${cleanRoleId}>` : "",
      embeds: [{
        color: 0x8b5cf6,
        title: String(title || "Объявление семьи").slice(0, 256),
        description: String(text || "").slice(0, 4000),
        timestamp: new Date().toISOString()
      }],
      allowed_mentions: cleanRoleId ? { roles: [cleanRoleId], parse: [] } : { parse: [] }
    }
  });

  changeLog("ANNOUNCEMENT_SEND", { channelId: cleanChannelId, roleId: cleanRoleId });
  return "Объявление отправлено.";
}

function renderBirthdayMessage(template, birthday) {
  const date = birthday.dateText || birthdayDateText(birthday.date) || "";
  const name = birthday.displayName || `<@${birthday.userId}>`;

  return String(template || "")
    .replaceAll("{user}", `<@${birthday.userId}>`)
    .replaceAll("{name}", name)
    .replaceAll("{date}", date);
}

function birthdayTemplatesText(settings = {}) {
  const templates = Array.isArray(settings.messageTemplates)
    ? settings.messageTemplates.map((item) => String(item || "").trim()).filter(Boolean)
    : [];
  const source = templates.length
    ? templates
    : [String(settings.messageTemplate || "").trim()].filter(Boolean);
  return source.join("\n---\n");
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

function renderWelcomeMessage(template, member, settings) {
  const birthdaysChannel = settings.birthdaysChannelId ? `<#${settings.birthdaysChannelId}>` : "указанном канале";

  return String(template || "")
    .replaceAll("{user}", `<@${member.userId}>`)
    .replaceAll("{name}", member.displayName || `<@${member.userId}>`)
    .replaceAll("{birthdaysChannel}", birthdaysChannel);
}

async function sendWelcomeTest({ savedUserId = "", userId = "", displayName = "" }) {
  const env = parseEnv();
  if (!env.DISCORD_TOKEN) {
    throw new Error("Не заполнен DISCORD_TOKEN.");
  }

  const settings = db.getFamilyWelcomeSettings();
  if (!settings.channelId) {
    throw new Error("Не указан ID канала для приветствия.");
  }

  const { members } = await getTeruMembers();
  const selected = savedUserId ? members.find((member) => member.userId === savedUserId) : null;
  const member = selected
    ? { userId: selected.userId, displayName: selected.name }
    : { userId: String(userId || "").trim(), displayName: String(displayName || "").trim() };

  if (!member.userId) {
    throw new Error("Выбери участника TERU или укажи Discord ID вручную.");
  }

  const description = renderWelcomeMessage(settings.messageTemplate, member, settings);
  const rest = new REST({ version: "10" }).setToken(env.DISCORD_TOKEN);

  await rest.post(Routes.channelMessages(settings.channelId), {
    body: {
      embeds: [{
        color: 0x9b59b6,
        title: "Добро пожаловать в семью",
        description,
        timestamp: new Date().toISOString()
      }],
      allowed_mentions: {
        users: [member.userId],
        roles: [],
        parse: []
      }
    }
  });

  changeLog("FAMILY_WELCOME_TEST_SEND", { userId: member.userId, channelId: settings.channelId });
  return `Тестовое приветствие отправлено в канал ${settings.channelId}.`;
}

async function sendBirthdayTest({ savedUserId = "", userId = "", displayName = "", date = "" }) {
  const env = parseEnv();
  if (!env.DISCORD_TOKEN) {
    throw new Error("Не заполнен DISCORD_TOKEN.");
  }

  const settings = db.getBirthdaySettings();
  const savedBirthdays = Object.fromEntries(db.listBirthdays().map((item) => [item.userId, item]));
  const selected = savedUserId ? savedBirthdays[savedUserId] : null;
  const birthday = selected || {
    userId: String(userId || "").trim(),
    displayName: String(displayName || "").trim(),
    dateText: String(date || "").trim()
  };

  if (!birthday.userId) {
    throw new Error("Выбери сохраненного участника или укажи Discord ID вручную.");
  }

  const channelId = settings.channelId || env.BIRTHDAY_CHANNEL_ID || env.STATS_CHANNEL_ID || env.LOG_CHANNEL_ID;
  if (!channelId) {
    throw new Error("Не указан канал поздравлений. Заполни канал на странице дней рождения или BIRTHDAY_CHANNEL_ID в настройках.");
  }

  const content = renderBirthdayMessage(pickBirthdayTemplate(settings), birthday);
  const image = await generateBirthdayImage({ displayName: birthday.displayName || content });
  const rest = new REST({ version: "10" }).setToken(env.DISCORD_TOKEN);

  await rest.post(Routes.channelMessages(channelId), {
    body: {
      embeds: [{
        color: 0xf59e0b,
        title: "С днем рождения!",
        description: content,
        image: { url: "attachment://birthday.png" },
        timestamp: new Date().toISOString()
      }],
      allowed_mentions: {
        users: [birthday.userId]
      }
    },
    files: [{
      data: image,
      name: "birthday.png",
      contentType: "image/png"
    }]
  });

  changeLog("BIRTHDAY_TEST_SEND", { userId: birthday.userId, channelId });
  return `Тестовое поздравление отправлено в канал ${channelId}.`;
}

function databasePage(message = "") {
  const status = db.status();
  const technical = [
    ["nextContractNumber", "Следующий номер контракта"],
    ["nextReportNumber", "Следующий номер отчета"],
    ["nextApplicationNumber", "Следующий номер заявки"],
    ["nextGiveawayNumber", "Следующий номер розыгрыша"]
  ];
  const content = `
    <section>
      <h2>Что хранится в базе</h2>
      <div class="grid">
        <div class="card"><span>Контракты</span><strong>${status.contracts}</strong><p>Карточки контрактов и участники.</p></div>
        <div class="card"><span>Ожидают скрин</span><strong>${status.pendingReports}</strong><p>Кто сейчас должен отправить скрин отчета.</p></div>
        <div class="card"><span>Отчеты</span><strong>${status.reports}</strong><p>Отправленные отчеты на проверку.</p></div>
        <div class="card"><span>Заявки</span><strong>${status.applications}</strong><p>Анкеты игроков.</p></div>
        <div class="card"><span>Таблицы семьи</span><strong>${status.familyMemberMessages}</strong><p>Сообщения /члены-семьи, которые бот автообновляет.</p></div>
        <div class="card"><span>Таблицы ДР</span><strong>${status.birthdayMessages}</strong><p>Сообщения /день-рождения, которые бот автообновляет.</p></div>
        <div class="card"><span>Игровые ID</span><strong>${status.familyMemberStaticIds}</strong><p>Вручную сохраненные статические ID из игры.</p></div>
        <div class="card"><span>Поправки профилей</span><strong>${status.profileStatAdjustments}</strong><p>Ручные изменения для профилей и топов.</p></div>
        <div class="card"><span>Дни рождения</span><strong>${status.birthdays}</strong><p>Участники для автоматических поздравлений.</p></div>
        <div class="card"><span>Розыгрыши</span><strong>${status.giveaways}</strong><p>Активные и завершенные розыгрыши.</p></div>
        <div class="card"><span>Ивенты</span><strong>${status.events}</strong><p>Семейные ивенты и записи участников.</p></div>
      </div>
    </section>
    <section>
      <h2>Технические счетчики</h2>
      <p>Это номера, которые бот выдаст следующей новой записи. Обычно их трогать не нужно.</p>
      <div class="grid">${technical.map(([key, label]) => `<div class="card"><span>${label}</span><strong>${status[key]}</strong></div>`).join("")}</div>
    </section>
    <section>
      <h2>Действия с базой</h2>
      <div class="toolbar">
        <form method="post" action="/backup"><button type="submit">Сделать бэкап</button></form>
        <form method="post" action="/delete" onsubmit="return confirm('Удалить одну запись? Бэкап будет создан автоматически.')">
          <select name="type">
            <option value="contract">Контракт</option>
            <option value="report">Отчет</option>
            <option value="application">Заявка</option>
            <option value="giveaway">Розыгрыш</option>
            <option value="event">Ивент</option>
          </select>
          <input name="id" placeholder="ID записи" style="width:160px">
          <button class="danger" type="submit">Удалить одну запись</button>
        </form>
      </div>
    </section>
    <section class="danger-zone">
      <h2>Очистка раздела</h2>
      <p>Перед очисткой автоматически создается бэкап.</p>
      <form method="post" action="/clear" class="toolbar" onsubmit="return confirm('Очистить выбранный раздел?')">
        <select name="section">${clearSections.map((section) => `<option value="${section.key}">${section.title}</option>`).join("")}</select>
        <button class="danger" type="submit">Очистить</button>
      </form>
    </section>
  `;
  return layout({ title: "База", subtitle: "Понятный обзор хранилища и опасные действия отдельно.", currentPath: "/database", message, content });
}

function recordsPage(type = "applications", message = "") {
  const config = recordTypes.find((item) => item.key === type) || recordTypes[0];
  const rows = db.list(config.key);
  const columns = recordColumns[config.key] || (rows[0] ? Object.keys(rows[0]).map((key) => [key, key]) : []);
  const tabs = recordTypes.map((item) => `<a class="${item.key === config.key ? "active" : ""}" href="/records?type=${item.key}">${item.title}</a>`).join("");
  const table = rows.length ? `
    <div class="table-wrap">
      <table class="${config.key === "applications" ? "records-wide" : ""}">
        <thead><tr>${columns.map(([, label]) => `<th>${escapeHtml(label)}</th>`).join("")}<th>Действия</th></tr></thead>
        <tbody>
          ${rows.map((row) => `
            <tr>
              ${columns.map(([key]) => `<td>${escapeHtml(tableValue(row[key]))}</td>`).join("")}
              <td class="actions">
                <div class="row-actions">
                  <a class="button small" href="/record?type=${config.single}&id=${encodeURIComponent(row.id)}">Открыть</a>
                  <form method="post" action="/delete" onsubmit="return confirm('Удалить запись #${escapeHtml(row.id)}?')">
                    <input type="hidden" name="type" value="${config.single}">
                    <input type="hidden" name="id" value="${escapeHtml(row.id)}">
                    <input type="hidden" name="back" value="/records?type=${config.key}">
                    <button class="danger small" type="submit">Удалить</button>
                  </form>
                </div>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  ` : `<p class="muted">${config.empty}</p>`;
  const content = `<section><div class="tabs">${tabs}</div><h2>${config.title}</h2>${table}</section>`;
  return layout({ title: "Записи", subtitle: "Просмотр, открытие и точечное удаление конкретных записей.", currentPath: "/records", message, content });
}

function recordPage(type, id, message = "") {
  const item = db.getItem(type, id);
  if (!item) {
    return layout({ title: "Запись не найдена", currentPath: "/records", message, content: `<section><p>Тип: ${escapeHtml(type)}, ID: ${escapeHtml(id)}</p></section>` });
  }

  const content = `
    <section>
      <h2>Редактирование JSON</h2>
      <p>Тип: <code>${escapeHtml(type)}</code>, ID: <code>${escapeHtml(id)}</code>. Перед сохранением создается бэкап.</p>
      <form method="post" action="/record/save">
        <input type="hidden" name="type" value="${escapeHtml(type)}">
        <input type="hidden" name="id" value="${escapeHtml(id)}">
        <textarea name="json">${escapeHtml(JSON.stringify(item, null, 2))}</textarea>
        <div class="toolbar">
          <button type="submit">Сохранить JSON</button>
          <a class="button" href="/records">Назад</a>
        </div>
      </form>
    </section>
  `;
  return layout({ title: "Редактирование записи", subtitle: "Для точных правок в базе.", currentPath: "/records", message, content });
}

function logsPage(kind = "bot", message = "") {
  const currentKind = ["bot", "changes", "admin"].includes(kind) ? kind : "bot";
  const tabs = [
    ["bot", "Логи работы бота"],
    ["changes", "Логи изменений данных"],
    ["admin", "Входы в панель"]
  ].map(([key, label]) => `<a class="${key === currentKind ? "active" : ""}" href="/logs?kind=${key}">${label}</a>`).join("");
  const filePath = currentKind === "changes" ? changesLogPath : currentKind === "admin" ? adminLogPath : botLogPath;
  const logText = readLog(currentKind, 1000) || "Лог пока пуст.";
  const title = currentKind === "changes"
    ? "Логи изменений данных"
    : currentKind === "admin"
      ? "Логи входов в админ-панель"
      : "Логи работы бота";

  const content = `
    <section>
      <div class="tabs">${tabs}</div>
      <h2>${title}</h2>
      <p>Файл: <code>${escapeHtml(filePath)}</code>. Показываются последние 1000 строк.</p>
      <div class="toolbar">
        <form method="post" action="/logs/clear" onsubmit="return confirm('Очистить этот лог?')">
          <input type="hidden" name="kind" value="${currentKind}">
          <button class="danger" type="submit">Очистить этот лог</button>
        </form>
      </div>
      <div class="log-view">${escapeHtml(logText)}</div>
    </section>
  `;

  return layout({ title: "Логи", subtitle: "Отдельно работа бота и отдельно изменения базы.", currentPath: "/logs", message, content });
}

function collectPermissions(body) {
  return Object.keys(permissionLabels).filter((key) => body.get(`perm_${key}`) === "1");
}

function createAdminUser({ login, name, password, permissions = [], owner = false }) {
  const clean = cleanLogin(login);
  if (!clean || clean.length < 3) {
    throw new Error("Логин должен быть минимум 3 символа.");
  }

  if (String(password || "").length < 6) {
    throw new Error("Пароль должен быть минимум 6 символов.");
  }

  const data = readAdminUsers();
  if (data.users.some((user) => user.login === clean)) {
    throw new Error("Пользователь с таким логином уже есть.");
  }

  const { salt, hash } = hashPassword(password);
  const user = {
    id: crypto.randomUUID(),
    login: clean,
    name: String(name || clean).trim() || clean,
    passwordHash: hash,
    salt,
    owner: Boolean(owner),
    active: true,
    permissions: owner ? Object.keys(permissionLabels) : permissions,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  data.users.push(user);
  writeAdminUsers(data);
  return user;
}

function saveAdminUser(id, patch) {
  const data = readAdminUsers();
  const index = data.users.findIndex((user) => user.id === id);

  if (index === -1) {
    throw new Error("Пользователь не найден.");
  }

  const current = data.users[index];
  const nextLogin = current.owner ? current.login : cleanLogin(patch.login);

  if (!nextLogin || nextLogin.length < 3) {
    throw new Error("Логин должен быть минимум 3 символа.");
  }

  if (data.users.some((user) => user.id !== id && user.login === nextLogin)) {
    throw new Error("Пользователь с таким логином уже есть.");
  }

  const next = {
    ...current,
    login: nextLogin,
    name: String(patch.name || nextLogin).trim() || nextLogin,
    active: current.owner ? true : patch.active !== false,
    permissions: current.owner ? Object.keys(permissionLabels) : patch.permissions,
    updatedAt: new Date().toISOString()
  };

  if (patch.password) {
    if (String(patch.password).length < 6) {
      throw new Error("Пароль должен быть минимум 6 символов.");
    }

    const { salt, hash } = hashPassword(patch.password);
    next.salt = salt;
    next.passwordHash = hash;
  }

  data.users[index] = next;
  writeAdminUsers(data);
  return next;
}

function deleteAdminUser(id) {
  const data = readAdminUsers();
  const user = data.users.find((item) => item.id === id);

  if (!user) {
    throw new Error("Пользователь не найден.");
  }

  if (user.owner) {
    throw new Error("Владельца нельзя удалить.");
  }

  data.users = data.users.filter((item) => item.id !== id);
  writeAdminUsers(data);
  for (const [token, session] of sessions.entries()) {
    if (session.userId === id) {
      sessions.delete(token);
    }
  }
}

function routePermission(method, pathname) {
  if (method === "GET" && (pathname === "/" || pathname === "/login" || pathname === "/setup")) return null;
  if (method === "POST" && (pathname === "/login" || pathname === "/setup" || pathname === "/logout")) return null;
  if (pathname === "/system" || pathname.startsWith("/system/")) return "bot";
  if (pathname === "/bot" || pathname.startsWith("/bot/") || pathname === "/register") return "bot";
  if (pathname === "/contract-templates") return "settings";
  if (pathname === "/settings" || pathname === "/env" || pathname === "/daily-summary-test") return "settings";
  if (pathname === "/family" || pathname === "/static-ids" || pathname === "/static-id-one") return "family";
  if (pathname === "/profiles" || pathname === "/profiles/edit" || pathname === "/profiles/save") return "profiles";
  if (pathname === "/welcome" || pathname === "/welcome-settings" || pathname === "/welcome-test") return "welcome";
  if (pathname === "/birthdays" || pathname === "/birthday-settings" || pathname === "/birthday-one" || pathname === "/birthday-test") return "birthdays";
  if (pathname === "/announce") return "announce";
  if (pathname === "/database" || pathname === "/records" || pathname === "/record" || pathname === "/backup" || pathname === "/clear" || pathname === "/delete" || pathname === "/record/save") return "database";
  if (pathname === "/logs" || pathname === "/logs/clear") return "logs";
  if (pathname === "/users" || pathname === "/users/edit" || pathname.startsWith("/users/")) return "users";
  return null;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${host}:${port}`);
    const message = url.searchParams.get("message") || "";
    const usersData = readAdminUsers();
    const hasUsers = usersData.users.length > 0;
    const user = currentUser(req);
    renderUserContext = user;

    if (!hasUsers && req.method === "GET" && url.pathname !== "/setup") {
      redirect(res, "/setup");
      return;
    }

    if (!hasUsers && req.method === "POST" && url.pathname === "/setup") {
      const body = await readBody(req);
      if (body.get("password") !== body.get("password2")) {
        redirect(res, "/setup", "Пароли не совпадают.");
        return;
      }

      let owner;
      try {
        owner = createAdminUser({
          login: body.get("login"),
          name: body.get("name"),
          password: body.get("password"),
          owner: true
        });
      } catch (error) {
        redirect(res, "/setup", error.message);
        return;
      }
      const token = createSession(owner);
      setSessionCookie(res, token);
      adminLog("SETUP_OWNER_CREATED", { userId: owner.id, login: owner.login, ...requestInfo(req) });
      void sendLocalSystemLog({
        level: "success",
        title: "Создан владелец админ-панели",
        description: `Пользователь ${owner.login} создан как владелец панели.`,
        fields: [
          { name: "IP", value: requestInfo(req).ip || "unknown", inline: true }
        ]
      });
      redirect(res, "/", "Владелец панели создан.");
      return;
    }

    if (!hasUsers && req.method === "GET" && url.pathname === "/setup") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(setupPage(message));
      return;
    }

    if (hasUsers && req.method === "GET" && url.pathname === "/setup") {
      redirect(res, "/login", "Первичная настройка уже выполнена.");
      return;
    }

    if (req.method === "GET" && url.pathname === "/login") {
      if (user) {
        redirect(res, "/");
        return;
      }

      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(loginPage(message));
      return;
    }

    if (req.method === "POST" && url.pathname === "/login") {
      const body = await readBody(req);
      const login = cleanLogin(body.get("login"));
      const found = readAdminUsers().users.find((item) => item.login === login && item.active !== false);

      if (!found || !verifyPassword(body.get("password"), found)) {
        adminLog("LOGIN_FAILED", { login, ...requestInfo(req) });
        void sendLocalSystemLog({
          level: "warn",
          title: "Неудачный вход в админ-панель",
          description: `Попытка входа под логином ${login || "без логина"}.`,
          fields: [
            { name: "IP", value: requestInfo(req).ip || "unknown", inline: true }
          ]
        });
        redirect(res, "/login", "Неверный логин или пароль.");
        return;
      }

      const token = createSession(found);
      setSessionCookie(res, token);
      adminLog("LOGIN_SUCCESS", { userId: found.id, login: found.login, name: found.name, ...requestInfo(req) });
      void sendLocalSystemLog({
        level: "success",
        title: "Вход в админ-панель",
        description: `${found.name || found.login} вошел в панель.`,
        fields: [
          { name: "Логин", value: found.login, inline: true },
          { name: "IP", value: requestInfo(req).ip || "unknown", inline: true }
        ]
      });
      redirect(res, "/", "Вход выполнен.");
      return;
    }

    if (req.method === "POST" && url.pathname === "/logout") {
      const token = parseCookies(req).admin_session;
      const logoutUser = user;
      if (token) {
        sessions.delete(token);
      }
      clearSessionCookie(res);
      adminLog("LOGOUT", { userId: logoutUser?.id, login: logoutUser?.login, ...requestInfo(req) });
      void sendLocalSystemLog({
        level: "info",
        title: "Выход из админ-панели",
        description: `${logoutUser?.name || logoutUser?.login || "Пользователь"} вышел из панели.`,
        fields: [
          { name: "IP", value: requestInfo(req).ip || "unknown", inline: true }
        ]
      });
      redirect(res, "/login", "Ты вышел из панели.");
      return;
    }

    if (!user) {
      redirectToLogin(res, "Сначала войди в панель.");
      return;
    }

    const neededPermission = routePermission(req.method, url.pathname);
    if (neededPermission && !hasPermission(user, neededPermission)) {
      res.writeHead(403, { "Content-Type": "text/html; charset=utf-8" });
      res.end(forbiddenPage());
      return;
    }

    if (req.method === "GET" && url.pathname === "/") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(overviewPage(message));
      return;
    }

    if (req.method === "GET" && url.pathname === "/bot") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(botPage(message));
      return;
    }

    if (req.method === "GET" && url.pathname === "/system") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(await systemPage(message));
      return;
    }

    if (req.method === "POST" && url.pathname === "/system/refresh-lists") {
      const refreshed = await triggerListsRefresh();
      changeLog("SYSTEM_REFRESH_LISTS", { userId: user?.id, login: user?.login, ok: refreshed, ...requestInfo(req) });
      void sendLocalSystemLog({
        level: refreshed ? "success" : "warn",
        title: "Синхронизация списков из админ-панели",
        description: refreshed
          ? "Списки семьи и дней рождения отправлены на обновление."
          : "Не удалось обновить списки. Проверь, что бот запущен и LOCAL_REFRESH_PORT совпадает.",
        fields: [
          { name: "Пользователь", value: user?.login || "unknown", inline: true },
          { name: "IP", value: requestInfo(req).ip || "unknown", inline: true }
        ]
      });
      redirect(res, "/system", refreshed ? "Списки семьи и дней рождения обновлены." : "Не удалось обновить списки. Проверь запуск бота и LOCAL_REFRESH_PORT.");
      return;
    }

    if (req.method === "POST" && url.pathname === "/system/backup") {
      const backupPath = db.backup();
      changeLog("SYSTEM_BACKUP", { userId: user?.id, login: user?.login, backupPath, ...requestInfo(req) });
      void sendLocalSystemLog({
        level: "success",
        title: "Бэкап базы из админ-панели",
        description: `Создан бэкап базы: ${backupPath}`,
        fields: [
          { name: "Пользователь", value: user?.login || "unknown", inline: true },
          { name: "IP", value: requestInfo(req).ip || "unknown", inline: true }
        ]
      });
      redirect(res, "/system", `Бэкап создан: ${backupPath}`);
      return;
    }

    if (req.method === "POST" && url.pathname === "/system/register") {
      childProcess.execFileSync(process.execPath, [path.join(projectDir, "src", "register-commands.js")], { cwd: projectDir, encoding: "utf8" });
      changeLog("SYSTEM_REGISTER_COMMANDS", { userId: user?.id, login: user?.login, ...requestInfo(req) });
      void sendLocalSystemLog({
        level: "success",
        title: "Slash-команды обновлены из диагностики",
        description: "Команды Discord были перерегистрированы через админ-панель.",
        fields: [
          { name: "Пользователь", value: user?.login || "unknown", inline: true },
          { name: "IP", value: requestInfo(req).ip || "unknown", inline: true }
        ]
      });
      redirect(res, "/system", "Slash-команды обновлены.");
      return;
    }

    if (req.method === "GET" && url.pathname === "/settings") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(settingsPage(message));
      return;
    }

    if (req.method === "GET" && url.pathname === "/contract-templates") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(contractTemplatesPage(message));
      return;
    }

    if (req.method === "GET" && url.pathname === "/family") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(await familyPage(message));
      return;
    }

    if (req.method === "GET" && url.pathname === "/profiles") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(profilesPage(message));
      return;
    }

    if (req.method === "GET" && url.pathname === "/profiles/edit") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(profileEditPage(url.searchParams.get("userId"), message));
      return;
    }

    if (req.method === "GET" && url.pathname === "/welcome") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(await welcomePage(message));
      return;
    }

    if (req.method === "GET" && url.pathname === "/birthdays") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(await birthdaysPage(message));
      return;
    }

    if (req.method === "GET" && url.pathname === "/announce") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(announcePage(message));
      return;
    }

    if (req.method === "GET" && url.pathname === "/database") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(databasePage(message));
      return;
    }

    if (req.method === "GET" && url.pathname === "/records") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(recordsPage(url.searchParams.get("type") || "applications", message));
      return;
    }

    if (req.method === "GET" && url.pathname === "/logs") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(logsPage(url.searchParams.get("kind") || "bot", message));
      return;
    }

    if (req.method === "GET" && url.pathname === "/users") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(usersPage(message));
      return;
    }

    if (req.method === "GET" && url.pathname === "/users/edit") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(editUserPage(url.searchParams.get("id"), message));
      return;
    }

    if (req.method === "GET" && url.pathname === "/record") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(recordPage(url.searchParams.get("type"), url.searchParams.get("id"), message));
      return;
    }

    if (req.method === "POST" && url.pathname === "/bot/start") {
      const result = startBot();
      void sendLocalSystemLog({
        level: "info",
        title: "Запуск бота из админ-панели",
        description: result,
        fields: [
          { name: "Пользователь", value: user?.login || "unknown", inline: true },
          { name: "IP", value: requestInfo(req).ip || "unknown", inline: true }
        ]
      });
      redirect(res, "/bot", result);
      return;
    }

    if (req.method === "POST" && url.pathname === "/bot/stop") {
      await sendLocalDashboardState("stopping", `Остановку запустил ${user?.login || "unknown"} через админ-панель.`);
      void sendLocalSystemLog({
        level: "warn",
        title: "Остановка бота из админ-панели",
        description: "Пользователь нажал остановку бота.",
        fields: [
          { name: "Пользователь", value: user?.login || "unknown", inline: true },
          { name: "IP", value: requestInfo(req).ip || "unknown", inline: true }
        ]
      });
      redirect(res, "/bot", stopBot());
      return;
    }

    if (req.method === "POST" && url.pathname === "/bot/restart") {
      await sendLocalDashboardState("restarting", `Перезапуск запустил ${user?.login || "unknown"} через админ-панель.`);
      void sendLocalSystemLog({
        level: "warn",
        title: "Перезапуск бота из админ-панели",
        description: "Пользователь нажал перезапуск бота.",
        fields: [
          { name: "Пользователь", value: user?.login || "unknown", inline: true },
          { name: "IP", value: requestInfo(req).ip || "unknown", inline: true }
        ]
      });
      redirect(res, "/bot", restartBot());
      return;
    }

    if (req.method === "POST" && url.pathname === "/register") {
      childProcess.execFileSync(process.execPath, [path.join(projectDir, "src", "register-commands.js")], { cwd: projectDir, encoding: "utf8" });
      redirect(res, "/bot", "Slash-команды обновлены.");
      return;
    }

    if (req.method === "POST" && url.pathname === "/env") {
      const body = await readBody(req);
      saveEnv(Object.fromEntries(body.entries()));
      redirect(res, "/settings", "Настройки сохранены. Перезапусти бота, чтобы они применились.");
      return;
    }

    if (req.method === "POST" && url.pathname === "/daily-summary-test") {
      const sent = await triggerDailySummaryTest();
      redirect(res, "/settings", sent
        ? "Тест ежедневной сводки отправлен."
        : "Не удалось отправить тест. Проверь, что бот запущен и LOCAL_REFRESH_PORT совпадает в .env.");
      return;
    }

    if (req.method === "POST" && url.pathname === "/backup") {
      redirect(res, "/database", `Бэкап создан: ${db.backup()}`);
      return;
    }

    if (req.method === "POST" && url.pathname === "/logs/clear") {
      const body = await readBody(req);
      const kind = body.get("kind") === "changes" ? "changes" : "bot";
      clearLog(kind);
      changeLog("LOG_CLEAR", { kind });
      redirect(res, `/logs?kind=${kind}`, "Лог очищен.");
      return;
    }

    if (req.method === "POST" && url.pathname === "/users/create") {
      const body = await readBody(req);
      try {
        createAdminUser({
          login: body.get("login"),
          name: body.get("name"),
          password: body.get("password"),
          permissions: collectPermissions(body)
        });
      } catch (error) {
        redirect(res, "/users", error.message);
        return;
      }
      redirect(res, "/users", "Пользователь добавлен.");
      return;
    }

    if (req.method === "POST" && url.pathname === "/users/save") {
      const body = await readBody(req);
      let saved;
      try {
        saved = saveAdminUser(body.get("id"), {
          login: body.get("login"),
          name: body.get("name"),
          password: body.get("password"),
          active: body.get("active") === "1",
          permissions: collectPermissions(body)
        });
      } catch (error) {
        redirect(res, `/users/edit?id=${encodeURIComponent(body.get("id") || "")}`, error.message);
        return;
      }
      redirect(res, `/users/edit?id=${encodeURIComponent(saved.id)}`, "Пользователь сохранен.");
      return;
    }

    if (req.method === "POST" && url.pathname === "/users/delete") {
      const body = await readBody(req);
      try {
        deleteAdminUser(body.get("id"));
      } catch (error) {
        redirect(res, "/users", error.message);
        return;
      }
      redirect(res, "/users", "Пользователь удален.");
      return;
    }

    if (req.method === "POST" && url.pathname === "/clear") {
      const body = await readBody(req);
      const result = db.clearSection(body.get("section"));
      redirect(res, "/database", `${result.message} Бэкап: ${result.backupPath}`);
      return;
    }

    if (req.method === "POST" && url.pathname === "/delete") {
      const body = await readBody(req);
      const result = db.deleteItem(body.get("type"), body.get("id"));
      redirect(res, body.get("back") || "/database", `${result.message} Бэкап: ${result.backupPath}`);
      return;
    }

    if (req.method === "POST" && url.pathname === "/static-ids") {
      const body = await readBody(req);
      const entries = {};
      for (const [key, value] of body.entries()) {
        if (key.startsWith("static_")) {
          const userId = key.slice("static_".length);
          entries[userId] = entries[userId] || {};
          entries[userId].staticId = value;
        }

        if (key.startsWith("name_")) {
          const userId = key.slice("name_".length);
          entries[userId] = entries[userId] || {};
          entries[userId].displayName = value;
        }
      }
      const result = db.setFamilyMembersMeta(entries);
      redirect(res, "/family", `${result.message} Бэкап: ${result.backupPath}. Перезапусти бота, чтобы список обновился сразу.`);
      return;
    }

    if (req.method === "POST" && url.pathname === "/static-id-one") {
      const body = await readBody(req);
      const result = db.setFamilyMemberMeta(body.get("userId"), {
        staticId: body.get("staticId"),
        displayName: body.get("displayName")
      });
      redirect(res, "/family", `${result.message} Бэкап: ${result.backupPath}`);
      return;
    }

    if (req.method === "POST" && url.pathname === "/profiles/save") {
      const body = await readBody(req);
      const userId = body.get("userId");
      const metaResult = db.setFamilyMemberMeta(userId, {
        staticId: body.get("staticId"),
        displayName: body.get("displayName")
      });
      const birthdayResult = db.setBirthday(userId, {
        displayName: body.get("displayName"),
        date: body.get("birthday")
      });
      const statsResult = db.setProfileStats(userId, Object.fromEntries(body.entries()));
      await triggerBirthdayRefresh();
      redirect(res, `/profiles/edit?userId=${encodeURIComponent(userId)}`, `Профиль сохранен. Бэкапы: ${metaResult.backupPath}, ${birthdayResult.backupPath}, ${statsResult.backupPath}`);
      return;
    }

    if (req.method === "POST" && url.pathname === "/welcome-settings") {
      const body = await readBody(req);
      const result = db.setFamilyWelcomeSettings({
        channelId: body.get("channelId"),
        birthdaysChannelId: body.get("birthdaysChannelId"),
        messageTemplate: body.get("messageTemplate")
      });
      redirect(res, "/welcome", `${result.message} Бэкап: ${result.backupPath}`);
      return;
    }

    if (req.method === "POST" && url.pathname === "/welcome-test") {
      const body = await readBody(req);
      const result = await sendWelcomeTest({
        savedUserId: body.get("savedUserId"),
        userId: body.get("userId"),
        displayName: body.get("displayName")
      });
      redirect(res, "/welcome", result);
      return;
    }

    if (req.method === "POST" && url.pathname === "/birthday-settings") {
      const body = await readBody(req);
      const result = db.setBirthdaySettings({
        channelId: body.get("channelId"),
        messageTemplate: body.get("messageTemplate")
      });
      redirect(res, "/birthdays", `${result.message} Бэкап: ${result.backupPath}`);
      return;
    }

    if (req.method === "POST" && url.pathname === "/birthdays") {
      const body = await readBody(req);
      const entries = {};
      for (const [key, value] of body.entries()) {
        if (key.startsWith("birthday_")) {
          const userId = key.slice("birthday_".length);
          entries[userId] = entries[userId] || {};
          entries[userId].date = value;
        }

        if (key.startsWith("name_")) {
          const userId = key.slice("name_".length);
          entries[userId] = entries[userId] || {};
          entries[userId].displayName = value;
        }
      }
      const result = db.setBirthdays(entries);
      const refreshed = await triggerBirthdayRefresh();
      redirect(res, "/birthdays", `${result.message} Бэкап: ${result.backupPath}${refreshed ? " Список в Discord обновлен." : " Бот не ответил на автообновление, список обновится при перезапуске."}`);
      return;
    }

    if (req.method === "POST" && url.pathname === "/birthday-one") {
      const body = await readBody(req);
      const result = db.setBirthday(body.get("userId"), {
        displayName: body.get("displayName"),
        date: body.get("date")
      });
      const refreshed = await triggerBirthdayRefresh();
      redirect(res, "/birthdays", `${result.message} Бэкап: ${result.backupPath}${refreshed ? " Список в Discord обновлен." : " Бот не ответил на автообновление, список обновится при перезапуске."}`);
      return;
    }

    if (req.method === "POST" && url.pathname === "/birthday-test") {
      const body = await readBody(req);
      const result = await sendBirthdayTest({
        savedUserId: body.get("savedUserId"),
        userId: body.get("userId"),
        displayName: body.get("displayName"),
        date: body.get("date")
      });
      redirect(res, "/birthdays", result);
      return;
    }

    if (req.method === "POST" && url.pathname === "/announce") {
      const body = await readBody(req);
      const result = await sendAdminAnnouncement({
        channelId: body.get("channelId"),
        roleId: body.get("roleId"),
        title: body.get("title"),
        text: body.get("text")
      });
      redirect(res, "/announce", result);
      return;
    }

    if (req.method === "POST" && url.pathname === "/contract-templates") {
      const body = await readBody(req);
      const templates = {};
      for (const template of db.listContractTemplates()) {
        const key = template.key;
        templates[key] = {
          key,
          enabled: body.get(`enabled_${key}`) !== "false",
          name: body.get(`name_${key}`),
          participantLimit: body.get(`participantLimit_${key}`),
          requiredScreenshots: body.get(`requiredScreenshots_${key}`),
          mentionRoleId: body.get(`mentionRoleId_${key}`),
          imageTone: body.get(`imageTone_${key}`),
          imageSubtitle: body.get(`imageSubtitle_${key}`),
          description: body.get(`description_${key}`)
        };
      }
      const newKey = String(body.get("newKey") || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
      const newName = String(body.get("newName") || "").trim();
      if (newKey && newName && !templates[newKey]) {
        templates[newKey] = {
          key: newKey,
          enabled: true,
          name: newName,
          participantLimit: body.get("newParticipantLimit"),
          requiredScreenshots: body.get("newRequiredScreenshots"),
          mentionRoleId: body.get("newMentionRoleId"),
          imageTone: body.get("newImageTone"),
          imageSubtitle: body.get("newImageSubtitle"),
          description: body.get("newDescription")
        };
      }
      const result = db.setContractTemplates(templates);
      redirect(res, "/contract-templates", `${result.message} Backup: ${result.backupPath}`);
      return;
    }

    if (req.method === "POST" && url.pathname === "/record/save") {
      const body = await readBody(req);
      const type = body.get("type");
      const id = body.get("id");
      const item = JSON.parse(body.get("json"));
      const result = db.updateItem(type, id, item);
      redirect(res, `/record?type=${encodeURIComponent(type)}&id=${encodeURIComponent(item.id || id)}`, result.message);
      return;
    }

    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Не найдено");
  } catch (error) {
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    res.end(error.stack || error.message);
  }
});

server.listen(port, host, () => {
  console.log(`Admin panel: http://${host}:${port}`);
  console.log("Keep this window open while using the panel.");
});
