/**
 * 「友だち一覧」タブに追加された人を、ライバー登録用のフォーマットに整えて
 * 「new」タブへ書き出す Google Apps Script。
 *
 * 既存のGASと同じプロジェクトに入れても衝突しないよう、
 * 関数名・変数名はすべて「liver」で始まる名前にしてあり、onOpen も使っていません。
 *
 * 使い方
 *  1. 「拡張機能 → Apps Script」を開く
 *  2. 左の「ファイル」の＋ →「スクリプト」で新しいファイルを作る（既存のファイルは触らない）
 *  3. このファイルの中身をすべて貼り付けて保存
 *  4. 上の関数の選択欄で「liverSetup」を選んで「実行」（初回は権限の承認が必要）
 *     → メニュー「ライバー登録」と10分おきの自動実行が設定され、すぐ1回出力されます
 *
 * 「new」タブの列
 *  A 出力日時 / B 元の行 / C キー / D 本名 / E 登録用テキスト
 *  F 画像1 / G 画像2（スクショのプレビュー） / H 画像フォルダ（1人1フォルダ・名前付きでコピー）
 *
 * ・一度出力した人は「new」タブのキー列に記録され、二度と出力されません
 * ・本名が空の行（まだ回答していない人）はスキップし、回答が入った後の実行で出力されます
 * ・H列が空の行は、次の実行で画像フォルダとプレビューが作られます
 */

// ===== 設定 =====
const LIVER_CONFIG = {
  SOURCE_SHEET: '友だち一覧',
  OUTPUT_SHEET: 'new',
  HEADER_ROW: 1,            // 友だち一覧の見出しがある行
  TRIGGER_MINUTES: 10,      // 自動実行の間隔（1, 5, 10, 15, 30 のどれか）
  IMAGE_ROOT_FOLDER: 'ライバー登録画像', // マイドライブに作る親フォルダ名
  IMAGE_BATCH: 15,          // 1回の実行で画像を処理する最大人数（時間切れ防止）
  // 登録用テキストの最後に画像フォルダのリンクを付ける（フォルダは「リンクを知っている全員が閲覧可」になる）
  // 付けたくない場合は false に
  APPEND_FOLDER_LINK: true,
  FOLDER_LINK_LABEL: '10.スクリーンショット',

  // 友だち一覧の見出しに、ここの言葉が「含まれる」列を使います（上から順に探す）。
  COLUMNS: {
    key:      ['ユーザーID'],   // 重複判定用。無ければ本名+電話番号で判定
    name:     ['本名', 'フルネーム', '氏名'],
    birthday: ['生年月日', '誕生日'],
    agency:   ['事務所'],
    exp:      ['配信経験', '経験'],
    phone:    ['電話番号', '電話'],
    tiktok:   ['TikTok ID', 'TikTok'],
    invite:   ['招待コード'],
    images:   ['スクリーンショット', 'スクショ'],
  },
};

const LIVER_OUT_HEADERS = ['出力日時', '元の行', 'キー', '本名', '登録用テキスト', '画像1', '画像2', '画像フォルダ'];
const LIVER_COL_IMG1 = 6;    // F
const LIVER_COL_FOLDER = 8;  // H

// ===== 初回設定（エディタから1回だけ実行） =====
function liverSetup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  liverRemoveTriggers_();
  // onOpen を使わず「起動時トリガー」でメニューを出す（既存GASの onOpen と衝突しない）
  ScriptApp.newTrigger('liverAddMenu').forSpreadsheet(ss).onOpen().create();
  ScriptApp.newTrigger('liverExport').timeBased().everyMinutes(LIVER_CONFIG.TRIGGER_MINUTES).create();
  liverExport();
}

function liverAddMenu() {
  SpreadsheetApp.getUi()
    .createMenu('ライバー登録')
    .addItem('今すぐ出力', 'liverExport')
    .addSeparator()
    .addItem('自動実行をオフ（メニューも次回から消えます）', 'liverStop')
    .addToUi();
}

function liverStop() {
  liverRemoveTriggers_();
  SpreadsheetApp.getActiveSpreadsheet().toast('自動実行をオフにしました。再開は liverSetup を実行', 'ライバー登録', 5);
}

// ===== メイン処理 =====
function liverExport() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30 * 1000)) return; // 同時実行を防ぐ
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const src = ss.getSheetByName(LIVER_CONFIG.SOURCE_SHEET);
    if (!src) throw new Error('「' + LIVER_CONFIG.SOURCE_SHEET + '」タブが見つかりません');
    const out = liverOutputSheet_(ss);

    const lastRow = src.getLastRow();
    const lastCol = src.getLastColumn();
    if (lastRow <= LIVER_CONFIG.HEADER_ROW) return;

    const headers = src.getRange(LIVER_CONFIG.HEADER_ROW, 1, 1, lastCol).getDisplayValues()[0];
    const col = liverFindColumns_(headers);
    if (col.name < 0) {
      throw new Error('本名の列が見つかりません。LIVER_CONFIG.COLUMNS.name に見出し名を追加してください。\n見出し: ' + headers.join(' / '));
    }

    const firstDataRow = LIVER_CONFIG.HEADER_ROW + 1;
    const range = src.getRange(firstDataRow, 1, lastRow - LIVER_CONFIG.HEADER_ROW, lastCol);
    const values = range.getValues();
    const display = range.getDisplayValues();

    const done = liverDoneKeys_(out);
    const rows = [];
    const now = new Date();

    values.forEach(function (v, i) {
      const d = display[i];
      const name = liverCell_(d, col.name);
      if (!name) return; // 未回答はスキップ（次回以降に拾う）

      const phone = liverPhone_(liverCell_(d, col.phone));
      const key = liverKey_(d, col);
      if (done.has(key)) return;

      const text = liverBuildText_({
        name: name,
        birthday: liverBirthday_(col.birthday >= 0 ? v[col.birthday] : '', liverCell_(d, col.birthday)),
        agency: liverYesNo_(liverCell_(d, col.agency)),
        exp: liverYesNo_(liverCell_(d, col.exp)),
        phone: phone,
        tiktok: liverTiktok_(liverCell_(d, col.tiktok)),
        invite: liverCell_(d, col.invite),
      });

      rows.push([now, firstDataRow + i, key, name, text]);
      done.add(key);
    });

    if (rows.length) {
      out.getRange(out.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
    }

    const imgCount = liverAttachImages_(out, display, col);

    ss.toast(rows.length + '件を出力、' + imgCount + '件の画像を整理しました', 'ライバー登録', 5);
  } finally {
    lock.releaseLock();
  }
}

// ===== 画像（スクショ）の整理 =====
// 「new」タブで H列（画像フォルダ）が空の行について、
// 1人1フォルダを作って画像を名前付きでコピーし、F・G列にプレビューを入れる
function liverAttachImages_(out, srcDisplay, col) {
  if (col.images < 0) return 0;
  const n = out.getLastRow() - 1;
  if (n <= 0) return 0;

  const byKey = {};
  srcDisplay.forEach(function (d) { byKey[liverKey_(d, col)] = d; });

  const meta = out.getRange(2, 3, n, 3).getDisplayValues();               // C キー, D 本名, E テキスト
  const hRange = out.getRange(2, LIVER_COL_FOLDER, n, 1);
  const folders = hRange.getDisplayValues();                              // H（表示）
  const formulas = hRange.getFormulas();                                  // H（リンクの中身）
  let root = null;
  let count = 0;

  // 画像フォルダは作ってあるのに、テキストにリンクが付いていない行（前の版で作った行など）
  if (LIVER_CONFIG.APPEND_FOLDER_LINK) {
    for (let i = 0; i < n; i++) {
      const m = String(formulas[i][0]).match(/HYPERLINK\("([^"]+)"/);
      if (m) liverAppendFolderLink_(out, i + 2, meta[i][2], m[1]);
    }
  }

  for (let i = 0; i < n && count < LIVER_CONFIG.IMAGE_BATCH; i++) {
    if (folders[i][0] !== '') continue;
    const d = byKey[meta[i][0]];
    if (!d) continue;
    const row = i + 2;

    const ids = liverFileIds_(liverCell_(d, col.images));
    if (!ids.length) {
      out.getRange(row, LIVER_COL_FOLDER).setValue('画像なし');
      continue;
    }

    root = root || liverRootFolder_();
    const base = liverSafeName_(meta[i][1]);
    const folder = liverChildFolder_(root, base + '_' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd'));

    ids.forEach(function (id, j) {
      try {
        const file = DriveApp.getFileById(id);
        const ext = (file.getName().match(/\.[^.]+$/) || [''])[0];
        const copyName = base + '_' + (j + 1) + ext;
        if (!folder.getFilesByName(copyName).hasNext()) file.makeCopy(copyName, folder);
        if (j < 2) liverSetPreview_(out.getRange(row, LIVER_COL_IMG1 + j), file);
      } catch (err) {
        console.error('画像のコピーに失敗: ' + id + ' ' + err);
      }
    });

    out.getRange(row, LIVER_COL_FOLDER)
      .setFormula('=HYPERLINK("' + folder.getUrl() + '","画像フォルダを開く")');
    if (LIVER_CONFIG.APPEND_FOLDER_LINK) liverAppendFolderLink_(out, row, meta[i][2], folder.getUrl());
    count++;
  }
  return count;
}

// 画像フォルダを「リンクを知っている全員が閲覧可」にして、登録用テキストの最後にリンクを付ける
function liverAppendFolderLink_(out, row, text, url) {
  if (!text || text.indexOf(url) >= 0) return; // 付け済み
  const id = (url.match(/folders\/([\w-]+)/) || [])[1];
  if (!id) return;
  try {
    DriveApp.getFolderById(id).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (err) {
    console.error('フォルダの共有設定に失敗: ' + err);
    return; // 共有できないリンクは貼らない
  }
  out.getRange(row, 5).setValue(text + '\n\n' + LIVER_CONFIG.FOLDER_LINK_LABEL + '\n' + url);
}

// セルの中にプレビュー画像を入れる（Driveのサムネイルを使うので大きな画像でもOK）
function liverSetPreview_(cell, file) {
  try {
    const blob = file.getThumbnail();
    if (!blob) throw new Error('サムネイルなし');
    const url = 'data:' + (blob.getContentType() || 'image/png') + ';base64,' + Utilities.base64Encode(blob.getBytes());
    const img = SpreadsheetApp.newCellImage().setSourceUrl(url).setAltTextTitle(file.getName()).build();
    cell.setValue(img);
  } catch (err) {
    // プレビューが作れないときは、画像へのリンクにする
    cell.setFormula('=HYPERLINK("' + file.getUrl() + '","画像を開く")');
  }
}

function liverFileIds_(s) {
  const ids = [];
  const re = /(?:id=|\/d\/)([\w-]{20,})/g;
  let m;
  while ((m = re.exec(String(s || ''))) !== null) ids.push(m[1]);
  return ids;
}

function liverRootFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('LIVER_IMAGE_FOLDER_ID');
  if (id) {
    try {
      const f = DriveApp.getFolderById(id);
      if (!f.isTrashed()) return f;
    } catch (err) { /* 消されていたら作り直す */ }
  }
  const folder = DriveApp.createFolder(LIVER_CONFIG.IMAGE_ROOT_FOLDER);
  props.setProperty('LIVER_IMAGE_FOLDER_ID', folder.getId());
  return folder;
}

function liverChildFolder_(parent, name) {
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function liverSafeName_(s) {
  return String(s || '名前なし').replace(/[\/\\:*?"<>|]/g, '').replace(/\s+/g, '');
}

// ===== フォーマット =====
function liverBuildText_(p) {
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

function liverBirthday_(raw, shown) {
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

function liverPhone_(s) {
  let digits = String(s || '').replace(/[０-９]/g, function (c) {
    return String.fromCharCode(c.charCodeAt(0) - 0xFEE0);
  }).replace(/\D/g, '');
  if (!digits) return String(s || '').trim();
  if (digits.length === 10 && /^[789]0/.test(digits)) digits = '0' + digits; // 先頭0が消えた携帯番号
  if (digits.length === 11) return digits.replace(/^(\d{3})(\d{4})(\d{4})$/, '$1-$2-$3');
  return String(s).trim();
}

// フォームの「いいえ／はい」を FMT の「なし／あり」に揃える（それ以外の回答はそのまま）
function liverYesNo_(s) {
  if (!s || s === 'いいえ') return 'なし';
  if (s === 'はい') return 'あり';
  return s;
}

function liverTiktok_(s) {
  s = String(s || '').trim().replace(/^＠/, '@');
  if (!s) return '';
  return s.charAt(0) === '@' ? s : '@' + s;
}

// ===== 補助 =====
function liverKey_(d, col) {
  const id = liverCell_(d, col.key);
  return col.key >= 0 && id ? id : liverCell_(d, col.name) + '|' + liverPhone_(liverCell_(d, col.phone));
}

function liverFindColumns_(headers) {
  const res = {};
  Object.keys(LIVER_CONFIG.COLUMNS).forEach(function (field) {
    res[field] = -1;
    const words = LIVER_CONFIG.COLUMNS[field];
    for (let w = 0; w < words.length && res[field] < 0; w++) {
      for (let c = 0; c < headers.length; c++) {
        if (String(headers[c]).indexOf(words[w]) >= 0) { res[field] = c; break; }
      }
    }
  });
  return res;
}

function liverCell_(row, idx) {
  return idx >= 0 ? String(row[idx] == null ? '' : row[idx]).trim() : '';
}

function liverOutputSheet_(ss) {
  let sh = ss.getSheetByName(LIVER_CONFIG.OUTPUT_SHEET);
  if (!sh) {
    sh = ss.insertSheet(LIVER_CONFIG.OUTPUT_SHEET);
    sh.setFrozenRows(1);
    sh.setColumnWidth(5, 420);
    sh.getRange('E:E').setWrap(true).setVerticalAlignment('top');
    sh.getRange('A:A').setNumberFormat('yyyy/MM/dd HH:mm');
  }
  // 見出しを最新に（画像の列を後から追加した場合もここで揃う）
  if (sh.getRange(1, LIVER_COL_FOLDER).getDisplayValue() !== LIVER_OUT_HEADERS[LIVER_COL_FOLDER - 1]) {
    sh.getRange(1, 1, 1, LIVER_OUT_HEADERS.length).setValues([LIVER_OUT_HEADERS]).setFontWeight('bold');
    sh.setColumnWidth(LIVER_COL_IMG1, 160);
    sh.setColumnWidth(LIVER_COL_IMG1 + 1, 160);
    sh.setColumnWidth(LIVER_COL_FOLDER, 140);
    sh.getRange(1, LIVER_COL_IMG1, sh.getMaxRows(), 3).setVerticalAlignment('top');
  }
  return sh;
}

function liverDoneKeys_(out) {
  const n = out.getLastRow() - 1;
  if (n <= 0) return new Set();
  return new Set(out.getRange(2, 3, n, 1).getDisplayValues().map(function (r) { return r[0]; }));
}

// このファイルが作ったトリガーだけ消す（既存GASのトリガーには触らない）
function liverRemoveTriggers_() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    const f = t.getHandlerFunction();
    if (f === 'liverExport' || f === 'liverAddMenu') ScriptApp.deleteTrigger(t);
  });
}
