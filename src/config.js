const fs = require("node:fs");
const path = require("node:path");
const dotenv = require("dotenv");

const envPath = path.join(__dirname, "..", ".env");

dotenv.config({ path: envPath });

function envValue(name) {
  try {
    if (fs.existsSync(envPath)) {
      const parsed = dotenv.parse(fs.readFileSync(envPath));
      if (Object.hasOwn(parsed, name)) {
        return parsed[name];
      }
    }
  } catch (error) {
    console.warn(`Failed to read ${name} from .env:`, error.message);
  }

  return process.env[name];
}

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required env value: ${name}`);
  }
  return value;
}

module.exports = {
  token: required("DISCORD_TOKEN"),
  clientId: required("CLIENT_ID"),
  guildId: required("GUILD_ID"),
  responsibleRoleId: required("RESPONSIBLE_ROLE_ID"),
  teruRoleId: process.env.TERU_ROLE_ID || process.env.FAMILY_ROLE_ID || null,
  familyLeaveNotifyRoleId: process.env.FAMILY_LEAVE_NOTIFY_ROLE_ID || "1522997393128292382",
  familyLeaveChannelId: process.env.FAMILY_LEAVE_CHANNEL_ID || null,
  familyRoleId: process.env.FAMILY_ROLE_ID || null,
  logChannelId: process.env.LOG_CHANNEL_ID || null,
  voiceLogChannelId: process.env.VOICE_LOG_CHANNEL_ID || "1430590879525113978",
  createVoiceChannelId: process.env.CREATE_VOICE_CHANNEL_ID || null,
  auditLogChannelId: process.env.AUDIT_LOG_CHANNEL_ID || null,
  botSystemChannelId: process.env.BOT_SYSTEM_CHANNEL_ID || process.env.LOG_CHANNEL_ID || null,
  botErrorMentionUserId: process.env.BOT_ERROR_MENTION_USER_ID || "323833817175556106",
  applicationChannelId: process.env.APPLICATION_CHANNEL_ID || null,
  contractLogChannelId: process.env.CONTRACT_LOG_CHANNEL_ID || null,
  contractMentionRoleId: process.env.CONTRACT_MENTION_ROLE_ID || "1507676978634035331",
  changelogChannelId: process.env.CHANGELOG_CHANNEL_ID || null,
  changelogMentionRoleId: process.env.CHANGELOG_MENTION_ROLE_ID || "1522997393128292382",
  dailySummaryChannelId: process.env.DAILY_SUMMARY_CHANNEL_ID || process.env.STATS_CHANNEL_ID || process.env.LOG_CHANNEL_ID || null,
  dailySummaryTime: process.env.DAILY_SUMMARY_TIME || "23:00",
  dailyRestartEnabled: process.env.BOT_DAILY_RESTART_ENABLED !== "false",
  dailyRestartTime: process.env.BOT_DAILY_RESTART_TIME || "05:00",
  birthdayChannelId: process.env.BIRTHDAY_CHANNEL_ID || null,
  birthdayTimezone: process.env.BIRTHDAY_TIMEZONE || "Asia/Yekaterinburg",
  statsChannelId: process.env.STATS_CHANNEL_ID || process.env.LOG_CHANNEL_ID || null,
  reportReviewChannelId: process.env.REPORT_REVIEW_CHANNEL_ID || process.env.STATS_CHANNEL_ID || process.env.LOG_CHANNEL_ID || null,
  messageContentIntent: process.env.MESSAGE_CONTENT_INTENT === "true",
  activityText: process.env.BOT_ACTIVITY_TEXT || "/help | carl.gg",
  activityType: (process.env.BOT_ACTIVITY_TYPE || "PLAYING").toUpperCase(),
  onlineStatus: process.env.BOT_ONLINE_STATUS || "online",
  commandScope: (process.env.COMMAND_SCOPE || "global").toLowerCase(),
  localRefreshPort: Number(process.env.LOCAL_REFRESH_PORT || 3021),
  discordInviteUrl: process.env.DISCORD_INVITE_URL || "https://discord.gg/amateru"
};

module.exports.getChangelogChannelId = () => envValue("CHANGELOG_CHANNEL_ID") || null;
module.exports.getChangelogMentionRoleId = () => envValue("CHANGELOG_MENTION_ROLE_ID") || "1522997393128292382";
module.exports.getBotSystemChannelId = () => envValue("BOT_SYSTEM_CHANNEL_ID") || envValue("LOG_CHANNEL_ID") || null;
module.exports.getBotErrorMentionUserId = () => envValue("BOT_ERROR_MENTION_USER_ID") || "323833817175556106";
