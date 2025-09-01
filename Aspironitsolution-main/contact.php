<?php
// Simple contact form handler for shared hosting (PHP)
// 1) Set your destination email below
// 2) Upload this file alongside index.html
// 3) The frontend will POST here if the Node API isn't available

header('Content-Type: application/json');
header('X-Content-Type-Options: nosniff');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  http_response_code(405);
  echo json_encode(['error' => 'method_not_allowed']);
  exit;
}

// Parse JSON or form-encoded body
$raw = file_get_contents('php://input');
$data = json_decode($raw, true);
if (!is_array($data) || empty($data)) {
  $data = $_POST;
}

function clean_text($v) {
  $v = trim((string)$v);
  // basic normalization
  return preg_replace("/\r|\n|\t/", ' ', $v);
}

$name = clean_text($data['name'] ?? '');
$email = clean_text($data['email'] ?? '');
$message = trim((string)($data['message'] ?? ''));

if (!$name || !$email || !$message || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
  http_response_code(400);
  echo json_encode(['error' => 'invalid_input']);
  exit;
}

// Persist to JSON file under assets/data (monthly file)
$root = __DIR__;
$dataDir = $root . DIRECTORY_SEPARATOR . 'assets' . DIRECTORY_SEPARATOR . 'data';
if (!is_dir($dataDir)) { @mkdir($dataDir, 0755, true); }
$stamp = date('c');
$file = $dataDir . DIRECTORY_SEPARATOR . ('contacts-' . date('Y-m') . '.json');
$payload = [
  'name' => $name,
  'email' => $email,
  'message' => $message,
  'at' => $stamp,
  'ip' => $_SERVER['REMOTE_ADDR'] ?? ''
];
$existing = [];
if (file_exists($file)) {
  $rawJson = @file_get_contents($file);
  $decoded = json_decode($rawJson, true);
  if (is_array($decoded)) { $existing = $decoded; }
}
$existing[] = $payload;
@file_put_contents($file, json_encode($existing, JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE), LOCK_EX);

// TODO: Change this to your inbox address
$to = 'hello@aspironit.com';

// Protect against header injection
$safeEmail = str_replace(["\r","\n"], '', $email);

$subject = 'New inquiry from ' . $name;
$body = "Name: {$name}\nEmail: {$email}\n\nMessage:\n{$message}\n";
$headers = "From: Aspiron Website <no-reply@aspironitsolution.com>\r\n" .
           "Reply-To: {$safeEmail}\r\n" .
           "Content-Type: text/plain; charset=UTF-8\r\n";

$ok = @mail($to, $subject, $body, $headers);
// Always return ok after storing; include mail status for transparency
echo json_encode(['ok' => true, 'mail' => ($ok ? 'sent' : 'not_sent')]);

?>
