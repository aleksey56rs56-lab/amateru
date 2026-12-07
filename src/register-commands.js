const { REST, Routes, SlashCommandBuilder } = require("discord.js");
const config = require("./config");

const commands = [
  new SlashCommandBuilder()
    .setName("контракты-панель")
    .setDescription("Отправить панель семейных контрактов")
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("заявки-панель")
    .setDescription("Отправить панель подачи заявки в семью")
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("контракты-статистика")
    .setDescription("Показать статистику участия в семейных контрактах")
    .addStringOption((option) =>
      option
        .setName("период")
        .setDescription("За какой период показать статистику")
        .setRequired(true)
        .addChoices(
          { name: "Неделя", value: "week" },
          { name: "Месяц", value: "month" },
          { name: "Все время", value: "all" }
        )
    )
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("члены-семьи")
    .setDescription("Показать список участников с ролью TERU")
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("день-рождения")
    .setDescription("Показать список дней рождения семьи")
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("расписание")
    .setDescription("Показать ближайшие ивенты, розыгрыши и дни рождения")
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("профиль-семьи")
    .setDescription("Показать карточку участника семьи")
    .addUserOption((option) =>
      option
        .setName("участник")
        .setDescription("Чей профиль показать")
        .setRequired(true)
    )
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("топ-семьи")
    .setDescription("Показать топ участников семьи")
    .addStringOption((option) =>
      option
        .setName("тип")
        .setDescription("Какой топ показать")
        .setRequired(true)
        .addChoices(
          { name: "Контракты", value: "contracts" },
          { name: "Розыгрыши", value: "giveaways" }
        )
    )
    .addStringOption((option) =>
      option
        .setName("период")
        .setDescription("За какой период показать топ")
        .setRequired(true)
        .addChoices(
          { name: "Неделя", value: "week" },
          { name: "Месяц", value: "month" },
          { name: "Все время", value: "all" }
        )
    )
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("повторить-проверку")
    .setDescription("Повторно отправить готовый отчет по контракту на проверку")
    .addStringOption((option) =>
      option
        .setName("контракт")
        .setDescription("Номер контракта, например 14")
        .setRequired(true)
        .setMaxLength(20)
    )
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("скрин-за-участника")
    .setDescription("Ответственным: принять следующий скрин за участника контракта")
    .addStringOption((option) =>
      option
        .setName("контракт")
        .setDescription("Номер контракта, например 14")
        .setRequired(true)
        .setMaxLength(20)
    )
    .addUserOption((option) =>
      option
        .setName("участник")
        .setDescription("За кого засчитать следующий скрин")
        .setRequired(true)
    )
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("добавить-в-контракт")
    .setDescription("Ответственным: вручную добавить участника в активный контракт")
    .addStringOption((option) =>
      option
        .setName("контракт")
        .setDescription("Номер контракта, например 14")
        .setRequired(true)
        .setMaxLength(20)
    )
    .addUserOption((option) =>
      option
        .setName("участник")
        .setDescription("Кого добавить в контракт")
        .setRequired(true)
    )
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("таймер-контракта")
    .setDescription("Ответственным: вручную запустить таймер КД контракта")
    .addStringOption((option) =>
      option
        .setName("тип")
        .setDescription("Какой контракт поставить на таймер")
        .setRequired(true)
        .addChoices(
          { name: "Металлургия", value: "Металлургия" },
          { name: "Товары с корабля", value: "Товары с корабля" }
        )
    )
    .addStringOption((option) =>
      option
        .setName("время")
        .setDescription("На сколько поставить КД: 30м, 2ч, 1д или число минут")
        .setRequired(true)
        .setMaxLength(20)
    )
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("розыгрыш")
    .setDescription("Создать розыгрыш с автоматическим выбором победителя")
    .addStringOption((option) =>
      option
        .setName("условия")
        .setDescription("Что нужно выполнить для участия")
        .setRequired(true)
        .setMaxLength(800)
    )
    .addStringOption((option) =>
      option
        .setName("выигрыш")
        .setDescription("Что получит победитель")
        .setRequired(true)
        .setMaxLength(200)
    )
    .addStringOption((option) =>
      option
        .setName("время")
        .setDescription("Через сколько выбрать победителя: 10м, 2ч, 1д или число минут")
        .setRequired(true)
        .setMaxLength(20)
    )
    .addIntegerOption((option) =>
      option
        .setName("победителей")
        .setDescription("Сколько победителей выбрать. Если не указать, будет 1")
        .setRequired(false)
        .setMinValue(1)
        .setMaxValue(25)
    )
    .addBooleanOption((option) =>
      option
        .setName("скрин")
        .setDescription("Нужно ли участникам отправлять скрин для проверки участия")
        .setRequired(false)
    )
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("ивент")
    .setDescription("Создать семейный ивент с записью участников")
    .addStringOption((option) =>
      option
        .setName("название")
        .setDescription("Название ивента")
        .setRequired(true)
        .setMaxLength(120)
    )
    .addStringOption((option) =>
      option
        .setName("описание")
        .setDescription("Что будет на ивенте и что нужно делать")
        .setRequired(true)
        .setMaxLength(900)
    )
    .addStringOption((option) =>
      option
        .setName("время")
        .setDescription("Когда закрыть запись: 30м, 2ч, 1д или число минут")
        .setRequired(true)
        .setMaxLength(20)
    )
    .addStringOption((option) =>
      option
        .setName("награда")
        .setDescription("Награда или приз, если есть")
        .setRequired(false)
        .setMaxLength(300)
    )
    .addIntegerOption((option) =>
      option
        .setName("лимит")
        .setDescription("Максимум участников, 0 или пусто — без лимита")
        .setRequired(false)
        .setMinValue(0)
        .setMaxValue(100)
    )
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("итоги-ивента")
    .setDescription("Опубликовать итоги семейного ивента")
    .addStringOption((option) =>
      option
        .setName("ивент")
        .setDescription("Номер ивента, например 1")
        .setRequired(true)
        .setMaxLength(20)
    )
    .addStringOption((option) =>
      option
        .setName("итоги")
        .setDescription("Что было по итогам ивента")
        .setRequired(true)
        .setMaxLength(900)
    )
    .addUserOption((option) =>
      option
        .setName("победитель")
        .setDescription("Победитель, если он есть")
        .setRequired(false)
    )
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("чейнджлог")
    .setDescription("Отправить список изменений бота в Discord-канал")
    .addStringOption((option) =>
      option
        .setName("текст")
        .setDescription("Что изменилось после обновления")
        .setRequired(true)
        .setMaxLength(1800)
    )
    .addStringOption((option) =>
      option
        .setName("заголовок")
        .setDescription("Например: Обновление бота")
        .setRequired(false)
        .setMaxLength(120)
    )
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("чейнджлог-форма")
    .setDescription("Открыть удобную форму для списка изменений")
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("объявление")
    .setDescription("Отправить объявление от имени бота")
    .addChannelOption((option) =>
      option
        .setName("канал")
        .setDescription("Куда отправить объявление")
        .setRequired(true)
    )
    .addStringOption((option) =>
      option
        .setName("время")
        .setDescription("Когда отправить: 10м, 2ч, 1д. Пусто = сразу")
        .setRequired(false)
        .setMaxLength(20)
    )
    .addAttachmentOption((option) =>
      option
        .setName("картинка")
        .setDescription("Картинка для объявления")
        .setRequired(false)
    )
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("сообщение")
    .setDescription("Ответственным: отправить обычное сообщение от имени бота")
    .addChannelOption((option) =>
      option
        .setName("канал")
        .setDescription("Куда отправить сообщение")
        .setRequired(true)
    )
    .addStringOption((option) =>
      option
        .setName("текст")
        .setDescription("Текст сообщения")
        .setRequired(true)
        .setMaxLength(1900)
    )
    .addAttachmentOption((option) =>
      option
        .setName("картинка")
        .setDescription("Картинка к сообщению, если нужна")
        .setRequired(false)
    )
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("голосование")
    .setDescription("Создать голосование с кнопками")
    .addStringOption((option) =>
      option
        .setName("вопрос")
        .setDescription("Вопрос голосования")
        .setRequired(true)
        .setMaxLength(300)
    )
    .addStringOption((option) =>
      option
        .setName("варианты")
        .setDescription("Варианты через запятую, от 2 до 5")
        .setRequired(true)
        .setMaxLength(600)
    )
    .addStringOption((option) =>
      option
        .setName("время")
        .setDescription("Когда закрыть: 10м, 2ч, 1д")
        .setRequired(true)
        .setMaxLength(20)
    )
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("команды")
    .setDescription("Показать справку по командам бота")
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("бот-дашборд")
    .setDescription("Запустить живую панель состояния бота в этом канале")
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("роли-реакции")
    .setDescription("Создать панель, где роли выдаются по реакциям")
    .addStringOption((option) =>
      option
        .setName("заголовок")
        .setDescription("Заголовок панели")
        .setRequired(true)
        .setMaxLength(120)
    )
    .addStringOption((option) =>
      option
        .setName("строки")
        .setDescription("Формат: смайл @роль название. Можно с новой строки или через ;")
        .setRequired(true)
        .setMaxLength(1800)
    )
    .addStringOption((option) =>
      option
        .setName("описание")
        .setDescription("Текст над списком ролей")
        .setRequired(false)
        .setMaxLength(500)
    )
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("игровые-роли")
    .setDescription("Отправить готовую панель игровых ролей")
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("админка")
    .setDescription("Открыть Discord-админку бота для ответственных")
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("техработы")
    .setDescription("Объявить технические работы")
    .addChannelOption((option) => option.setName("канал").setDescription("Куда отправить").setRequired(false))
    .addStringOption((option) => option.setName("текст").setDescription("Свой текст").setRequired(false).setMaxLength(1200))
    .setDMPermission(false)
    .toJSON(),
  new SlashCommandBuilder()
    .setName("техработы-готово")
    .setDescription("Сообщить, что техработы завершены")
    .addChannelOption((option) => option.setName("канал").setDescription("Куда отправить").setRequired(false))
    .addStringOption((option) => option.setName("текст").setDescription("Свой текст").setRequired(false).setMaxLength(1200))
    .setDMPermission(false)
    .toJSON(),
  // 👇 НОВАЯ КОМАНДА /др
  new SlashCommandBuilder()
    .setName("др")
    .setDescription("Установить или обновить свою дату рождения в таблице семьи")
    .addStringOption((option) =>
      option
        .setName("дата")
        .setDescription("Дата рождения в формате ДД.ММ или ДД-ММ, например 25.09")
        .setRequired(true)
        .setMaxLength(10)
    )
    .setDMPermission(false)
    .toJSON(),
];

async function main() {
  const rest = new REST({ version: "10" }).setToken(config.token);

  const guilds = await rest.get(Routes.userGuilds()).catch(() => []);

  if (config.commandScope === "all") {
    await rest.put(Routes.applicationCommands(config.clientId), { body: [] });

    for (const guild of guilds) {
      await rest.put(Routes.applicationGuildCommands(config.clientId, guild.id), { body: commands });
      console.log(`Slash commands registered for guild ${guild.name || guild.id}.`);
    }

    console.log("Global slash commands cleared to avoid duplicates.");
  } else if (config.commandScope === "guild") {
    await rest.put(Routes.applicationCommands(config.clientId), { body: [] });
    await rest.put(Routes.applicationGuildCommands(config.clientId, config.guildId), { body: commands });
    console.log("Global slash commands cleared to avoid duplicates.");
  } else {
    await rest.put(Routes.applicationCommands(config.clientId), { body: commands });

    for (const guild of guilds) {
      await rest.put(Routes.applicationGuildCommands(config.clientId, guild.id), { body: [] }).catch(() => null);
      console.log(`Guild slash commands cleared for ${guild.name || guild.id}.`);
    }
  }

  console.log(`Slash commands registered (${config.commandScope}).`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});