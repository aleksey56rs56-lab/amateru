const db = require("./db-core");

function usage() {
  console.log(`
Local database manager

Database:
  ${db.dataPath}

Commands:
  node scripts/manage-db.js status
  node scripts/manage-db.js list <type>
  node scripts/manage-db.js backup
  node scripts/manage-db.js clear <section>
  node scripts/manage-db.js delete <type> <id>

Sections:
  contracts          Clears contracts, reports, pending report uploads, and resets contract/report numbers.
  reports            Clears only reports and pending report uploads, keeps contract cards in storage.
  applications       Clears family applications and resets application numbers.
  giveaways          Clears giveaways and resets giveaway numbers.
  familyListMessages Clears saved /члены-семьи messages, does not remove Discord messages.
  pendingReports     Clears only users currently waiting to upload report screenshots.
  all                Clears everything above and resets all numbers.

Delete types:
  contract <id>      Deletes one contract and its linked report.
  report <id>        Deletes one report and unlinks it from its contract.
  application <id>   Deletes one family application.
  giveaway <id>      Deletes one giveaway.

List types:
  contracts
  reports
  applications
  giveaways
`);
}

function printRows(rows) {
  if (!rows.length) {
    console.log("No records.");
    return;
  }

  for (const row of rows) {
    console.log(Object.entries(row)
      .map(([key, value]) => `${key}: ${value || "-"}`)
      .join(" | "));
  }
}

const [command, section, id] = process.argv.slice(2);

try {
  if (command === "status") {
    console.log(JSON.stringify(db.status(), null, 2));
  } else if (command === "list") {
    printRows(db.list(section));
  } else if (command === "backup") {
    console.log(`Backup created: ${db.backup()}`);
  } else if (command === "clear") {
    const result = db.clearSection(section);
    console.log(result.message);
    console.log(`Backup created: ${result.backupPath}`);
  } else if (command === "delete") {
    const result = db.deleteItem(section, id);
    console.log(result.message);
    console.log(`Backup created: ${result.backupPath}`);
  } else {
    usage();
    process.exitCode = command ? 1 : 0;
  }
} catch (error) {
  console.error(error.message);
  usage();
  process.exitCode = 1;
}
