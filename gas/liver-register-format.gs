/**
 * 「友だち一覧」タブに追加された人を、ライバー登録用のフォーマットに整えて
 * 「new」タブへ書き出す Google Apps Script。
 *
 * 使い方
 *  1. スプレッドシートを開き「拡張機能 → Apps Script」を開く
 *  2. このファイルの中身をすべて貼り付けて保存
 *  3. スプレッドシートを再読み込み → メニュー「ライバー登録」が出る
 *  4. 「今すぐ出力」で実行（初回は権限の承認が必要）
 *  5. 自動で回したい場合は「自動実行をオン（10分おき）」
 *
 * ・一度出力した人は「new」タブのキー列に記録され、二度と出力されません
 * ・本名が空の行（まだ回答していない人）はスキップし、回答が入った後の実行で出力されます
 */

// ===== 設定 =====
const CONFIG = {
  SOURCE_SHEET: '友だち一覧',
  OUTPUT_SHEET: 'new',
  HEADER_ROW: 1,            // 友だち一覧の見出しがある行
  TRIGGER_MINUTES: 10,      // 自動実行の間隔（1, 5, 10, 15, 30 のどれか）

  // 友だち一覧の見出しに、ここの言葉が「含まれる」列を使います（上から順に探す）。
  // 見出し名が違う場合は、ここに実際の見出し名を足してください。
  COLUMNS: {
    key:      ['ユーザーID', 'userId', 'UID', '友だちID', 'LINE ID', 'ID'], // 重複判定用。無ければ本名+電話番号で判定
    name:     ['本名', 'フルネーム', '氏名'],
    birthday: ['生年月日', '誕生日'],
    agency:   ['事務所'],
    exp:      ['配信経験', '経験'],
    phone:    ['電話番号', '電話', 'TEL'],
    tiktok:   ['TikTok', 'tiktok', 'ティックトック'],
    invite:   ['招待コード', '招待'],
  },
};

// ===== メニュー =====
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('ライバー登録')
    .addItem('今すぐ出力', 'exportNewFriends')
    .addSeparator()
    .addItem('自動実行をオン（' + CONFIG.TRIGGER_MINUTES + '分おき）', 'installTrigger')
    .addItem('自動実行をオフ', 'removeTrigger')
    .addToUi();
}

// ===== メイン処理 =====
function exportNewFriends() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30 * 1000)) return; // 同時実行を防ぐ
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const src = ss.getSheetByName(CONFIG.SOURCE_SHEET);
    if (!src) throw new Error('「' + CONFIG.SOURCE_SHEET + '」タブが見つかりません');
    const out = getOrCreateOutputSheet_(ss);

    const lastRow = src.getLastRow();
    const lastCol = src.getLastColumn();
    if (lastRow <= CONFIG.HEADER_ROW) return;

    const headers = src.getRange(CONFIG.HEADER_ROW, 1, 1, lastCol).getDisplayValues()[0];
    const col = findColumns_(headers);
    if (col.name < 0) {
      throw new Error('本名の列が見つかりません。CONFIG.COLUMNS.name に見出し名を追加してください。\n見出し: ' + headers.join(' / '));
    }

    const firstDataRow = CONFIG.HEADER_ROW + 1;
    const range = src.getRange(firstDataRow, 1, lastRow - CONFIG.HEADER_ROW, lastCol);
    const values = range.getValues();
    const display = range.getDisplayValues();

    const done = getDoneKeys_(out);
    const rows = [];
    const now = new Date();

    values.forEach(function (v, i) {
      const d = display[i];
      const name = cell_(d, col.name);
      if (!name) return; // 未回答はスキップ（次回以降に拾う）

      const phone = formatPhone_(cell_(d, col.phone));
      const key = col.key >= 0 && cell_(d, col.key)
        ? cell_(d, col.key)
        : name + '|' + phone;
      if (done.has(key)) return;

      const text = buildText_({
        name: name,
        birthday: formatBirthday_(col.birthday >= 0 ? v[col.birthday] : '', cell_(d, col.birthday)),
        agency: yesNo_(cell_(d, col.agency)),
        exp: yesNo_(cell_(d, col.exp)),
        phone: phone,
        tiktok: formatTiktok_(cell_(d, col.tiktok)),
        invite: cell_(d, col.invite),
      });

      rows.push([now, firstDataRow + i, key, name, text]);
      done.add(key);
    });

    if (rows.length) {
      out.getRange(out.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
    }
    ss.toast(rows.length + '件を「' + CONFIG.OUTPUT_SHEET + '」に出力しました', 'ライバー登録', 5);
  } finally {
    lock.releaseLock();
  }
}

// ===== フォーマット =====
function buildText_(p) {
  return [
    'ライバー登録お願いします!!',
    '',
    '1.本名（フルネーム）',
    p.name,
    '',
    '2.生年月日',
    p.birthday,
    '',
    '3.他のライブ事務所と契約していますか',
    p.agency,
    '',
    '4.他アプリなどでライブ配信経験の有無',
    p.exp,
    '',
    '5.電話番号',
    p.phone,
    '',
    '8.TikTok ID',
    p.tiktok,
    '',
    '9.招待コード',
    p.invite,
  ].join('\n');
}

function formatBirthday_(raw, shown) {
  if (raw instanceof Date && !isNaN(raw)) {
    return Utilities.formatDate(raw, Session.getScriptTimeZone(), 'yyyy年M月d日');
  }
  const s = String(shown || '').trim();
  const m = s.match(/^(\d{4})[\/\-.年](\d{1,2})[\/\-.月](\d{1,2})日?$/);
  if (m) return Number(m[1]) + '年' + Number(m[2]) + '月' + Number(m[3]) + '日';
  const n = s.match(/^(\d{4})(\d{2})(\d{2})$/); // 19970208
  if (n) return Number(n[1]) + '年' + Number(n[2]) + '月' + Number(n[3]) + '日';
  return s;
}

function formatPhone_(s) {
  let digits = String(s || '').replace(/[０-９]/g, function (c) {
    return String.fromCharCode(c.charCodeAt(0) - 0xFEE0);
  }).replace(/\D/g, '');
  if (!digits) return String(s || '').trim();
  if (digits.length === 10 && /^[789]0/.test(digits)) digits = '0' + digits; // 先頭0が消えた携帯番号
  if (digits.length === 11) return digits.replace(/^(\d{3})(\d{4})(\d{4})$/, '$1-$2-$3');
  return String(s).trim();
}

// フォームの「いいえ／はい」を FMT の「なし／あり」に揃える（それ以外の回答はそのまま）
function yesNo_(s) {
  if (!s || s === 'いいえ') return 'なし';
  if (s === 'はい') return 'あり';
  return s;
}

function formatTiktok_(s) {
  s = String(s || '').trim().replace(/^＠/, '@');
  if (!s) return '';
  return s.charAt(0) === '@' ? s : '@' + s;
}

// ===== 補助 =====
function findColumns_(headers) {
  const res = {};
  Object.keys(CONFIG.COLUMNS).forEach(function (field) {
    res[field] = -1;
    const words = CONFIG.COLUMNS[field];
    for (let w = 0; w < words.length && res[field] < 0; w++) {
      for (let c = 0; c < headers.length; c++) {
        if (String(headers[c]).indexOf(words[w]) >= 0) { res[field] = c; break; }
      }
    }
  });
  return res;
}

function cell_(row, idx) {
  return idx >= 0 ? String(row[idx] == null ? '' : row[idx]).trim() : '';
}

function getOrCreateOutputSheet_(ss) {
  let sh = ss.getSheetByName(CONFIG.OUTPUT_SHEET);
  if (!sh) {
    sh = ss.insertSheet(CONFIG.OUTPUT_SHEET);
    sh.getRange(1, 1, 1, 5).setValues([['出力日時', '元の行', 'キー', '本名', '登録用テキスト']]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.setColumnWidth(5, 420);
    sh.getRange('E:E').setWrap(true).setVerticalAlignment('top');
    sh.getRange('A:A').setNumberFormat('yyyy/MM/dd HH:mm');
  }
  return sh;
}

function getDoneKeys_(out) {
  const n = out.getLastRow() - 1;
  if (n <= 0) return new Set();
  return new Set(out.getRange(2, 3, n, 1).getDisplayValues().map(function (r) { return r[0]; }));
}

function installTrigger() {
  removeTrigger();
  ScriptApp.newTrigger('exportNewFriends').timeBased().everyMinutes(CONFIG.TRIGGER_MINUTES).create();
  SpreadsheetApp.getActiveSpreadsheet().toast(CONFIG.TRIGGER_MINUTES + '分おきの自動実行をオンにしました', 'ライバー登録', 5);
}

function removeTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'exportNewFriends') ScriptApp.deleteTrigger(t);
  });
}
