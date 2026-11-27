/**
 * Công cụ xem và xóa dữ liệu SQLite cho dự án Đoàn Viên Số.
 *
 * Cách chạy:
 *   cd backend
 *   node database-manager.js
 *
 * Công cụ mặc định mở ../data/doan-vien.sqlite (đúng đường dẫn db.js đang sử dụng).
 * Các cột nhạy cảm như password_hash, cccd_encrypted, cccd_hash được ẩn khi xem.
 * Xóa dữ liệu là thao tác thật, không thể tự hoàn tác; hãy sao lưu file DB trước.
 */
const path = require('path');
const fs = require('fs');
const readline = require('readline');
const Database = require('better-sqlite3');

const dbPath = path.join(__dirname, '..', 'data', 'doan-vien.sqlite');
const hiddenColumns = new Set([
  'password_hash', 'cccd_encrypted', 'cccd_hash'
]);

if (!fs.existsSync(dbPath)) {
  console.error(`Không tìm thấy database: ${dbPath}`);
  console.error('Hãy chạy backend ít nhất một lần bằng: npm run dev');
  process.exit(1);
}

const db = new Database(dbPath);
db.pragma('foreign_keys = ON');
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

function ask(question) {
  return new Promise(resolve => rl.question(question, answer => resolve(answer.trim())));
}

function getTables() {
  return db.prepare(`
    SELECT name FROM sqlite_master
    WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
    ORDER BY name
  `).all().map(row => row.name);
}

function validTable(table) {
  if (!getTables().includes(table)) throw new Error('Tên bảng không hợp lệ.');
}

function getColumns(table) {
  validTable(table);
  return db.prepare(`PRAGMA table_info("${table}")`).all().map(c => c.name);
}

function printRows(table, limit = 50) {
  validTable(table);
  const columns = getColumns(table);
  const rows = db.prepare(`SELECT * FROM "${table}" ORDER BY rowid DESC LIMIT ?`).all(limit);
  console.log(`\nBẢNG: ${table} | ${rows.length} dòng hiển thị (tối đa ${limit})`);
  if (!rows.length) {
    console.log('(Bảng chưa có dữ liệu)');
    return;
  }
  const safeColumns = columns.filter(c => !hiddenColumns.has(c));
  console.table(rows.map(row => {
    const result = {};
    for (const col of safeColumns) result[col] = row[col];
    return result;
  }));
  const hidden = columns.filter(c => hiddenColumns.has(c));
  if (hidden.length) console.log(`Đã ẩn cột nhạy cảm: ${hidden.join(', ')}`);
}

function countRows(table) {
  validTable(table);
  return db.prepare(`SELECT COUNT(*) AS total FROM "${table}"`).get().total;
}

async function viewTable() {
  const tables = getTables();
  console.log('\nCác bảng:', tables.join(', '));
  const table = await ask('Nhập tên bảng muốn xem: ');
  validTable(table);
  const limitText = await ask('Số dòng muốn xem (mặc định 50): ');
  const limit = Math.max(1, Math.min(500, Number(limitText) || 50));
  printRows(table, limit);
}

async function deleteRow() {
  const tables = getTables();
  console.log('\nCác bảng:', tables.join(', '));
  const table = await ask('Nhập tên bảng cần xóa dòng: ');
  validTable(table);

  const columns = getColumns(table);
  if (!columns.includes('id')) {
    console.log('Bảng này không có cột id; công cụ chỉ hỗ trợ xóa theo id để tránh xóa nhầm.');
    return;
  }

  printRows(table, 20);
  const idText = await ask('\nNhập ID dòng cần xóa: ');
  if (!/^\d+$/.test(idText)) {
    console.log('ID không hợp lệ.');
    return;
  }
  const id = Number(idText);
  const row = db.prepare(`SELECT * FROM "${table}" WHERE id = ?`).get(id);
  if (!row) {
    console.log(`Không tìm thấy dòng có id = ${id}.`);
    return;
  }

  console.log('\nDữ liệu sẽ bị xóa (các trường nhạy cảm được ẩn):');
  const preview = {};
  for (const col of columns) {
    if (!hiddenColumns.has(col)) preview[col] = row[col];
  }
  console.table([preview]);

  console.log('LƯU Ý: thao tác xóa có thể ảnh hưởng dữ liệu liên quan theo khóa ngoại.');
  const confirm = await ask(`Gõ chính xác XOA ${table} ${id} để xác nhận: `);
  if (confirm !== `XOA ${table} ${id}`) {
    console.log('Đã hủy, không có dữ liệu nào bị xóa.');
    return;
  }

  try {
    const result = db.prepare(`DELETE FROM "${table}" WHERE id = ?`).run(id);
    console.log(result.changes ? 'Đã xóa dòng thành công.' : 'Không có dòng nào được xóa.');
  } catch (error) {
    console.error('Không thể xóa dòng:', error.message);
    console.error('Có thể dòng đang được bảng khác tham chiếu. Hãy xử lý dữ liệu liên quan trước.');
  }
}

async function main() {
  console.log('======================================');
  console.log('   QUẢN LÝ DATABASE - ĐOÀN VIÊN SỐ');
  console.log('======================================');
  console.log(`Database: ${dbPath}`);
  console.log('Tổng số bảng:', getTables().length);

  while (true) {
    console.log('\n1. Xem danh sách bảng và số dòng');
    console.log('2. Xem dữ liệu trong một bảng');
    console.log('3. Xóa một dòng theo ID');
    console.log('0. Thoát');
    const choice = await ask('Chọn chức năng: ');

    try {
      if (choice === '1') {
        console.log('\nDANH SÁCH BẢNG');
        console.table(getTables().map(name => ({ table: name, rows: countRows(name) })));
      } else if (choice === '2') {
        await viewTable();
      } else if (choice === '3') {
        await deleteRow();
      } else if (choice === '0') {
        break;
      } else {
        console.log('Lựa chọn không hợp lệ.');
      }
    } catch (error) {
      console.error('Lỗi:', error.message);
    }
  }

  rl.close();
  db.close();
  console.log('Đã đóng kết nối database.');
}

main().catch(error => {
  console.error(error);
  rl.close();
  db.close();
  process.exitCode = 1;
});
