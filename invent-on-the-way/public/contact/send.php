<?php
// 企業向けお問い合わせフォームの送信（お名前.com のレンタルサーバーで動作）
// フォームの内容を info@coembody.jp にメールで送る。結果は JSON で返す。

mb_language('Japanese');
mb_internal_encoding('UTF-8');
header('Content-Type: application/json; charset=UTF-8');
header('X-Content-Type-Options: nosniff');

const TO       = 'info@coembody.jp';
const FROM     = 'info@coembody.jp';          // 送信元（サーバーのドメインのアドレスにする）
const FROMNAME = 'Invent on the way サイト';
const LIMIT_SEC = 60;                           // 同じ送信元からの連続送信を防ぐ間隔（秒）

function out($ok, $msg, $code = 200) {
    http_response_code($code);
    echo json_encode(['ok' => $ok, 'message' => $msg], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(false, '送信方法が正しくありません。', 405);

// ほかのサイトからの送信を受け付けない
$origin = $_SERVER['HTTP_ORIGIN'] ?? ($_SERVER['HTTP_REFERER'] ?? '');
$host   = strtolower(preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? ''));
if ($origin !== '' && strtolower((string)parse_url($origin, PHP_URL_HOST)) !== $host) out(false, '送信元が正しくありません。', 403);

// 迷惑メール対策：人には見えない入力欄（website）に何か入っていたら、送ったふりをして終わる
if (trim($_POST['website'] ?? '') !== '') out(true, '送信しました。');

function field($name, $max) {
    $v = trim((string)($_POST[$name] ?? ''));
    $v = str_replace(["\r\n", "\r"], "\n", $v);
    return mb_substr($v, 0, $max);
}
function one_line($v) { return trim(preg_replace('/[\r\n\t]+/', ' ', $v)); }

$company = one_line(field('company', 100));
$person  = one_line(field('person', 60));
$email   = one_line(field('email', 200));
$liver   = one_line(field('liver_name', 60));
$body    = field('body', 4000);

if ($company === '' || $person === '' || $email === '' || $body === '') out(false, '必須の項目を入力してください。', 400);
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) out(false, 'メールアドレスの形式が正しくありません。', 400);
if ($liver === '') $liver = '未定・おまかせ';

// 短時間の連続送信を防ぐ（IPアドレスごと）
$ip   = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$lock = sys_get_temp_dir() . '/iotw_contact_' . md5($ip);
if (file_exists($lock) && time() - filemtime($lock) < LIMIT_SEC) out(false, '少し時間をおいてから、もう一度お試しください。', 429);
@touch($lock);

$subject = '【お仕事のご相談】' . $company . '（' . $liver . '）';
$text = "Invent on the way のサイトから、お仕事のご相談が届きました。\n\n"
      . "会社名・団体名：{$company}\n"
      . "ご担当者名　　：{$person}\n"
      . "メールアドレス：{$email}\n"
      . "相談したいライバー：{$liver}\n\n"
      . "■ ご相談内容\n{$body}\n\n"
      . "----\n"
      . '送信日時：' . date('Y-m-d H:i:s') . "\n"
      . "送信元IP：{$ip}\n"
      . "このメールに返信すると、ご担当者（{$email}）宛てに届きます。\n";

$headers = 'From: ' . mb_encode_mimeheader(FROMNAME) . ' <' . FROM . ">\r\n"
         . 'Reply-To: ' . $email;

$sent = mb_send_mail(TO, $subject, $text, $headers, '-f' . FROM);
if (!$sent) out(false, '送信できませんでした。お手数ですが、時間をおいて再度お試しいただくか、info@coembody.jp までメールでご連絡ください。', 500);

out(true, '送信しました。担当者からご連絡します。');
