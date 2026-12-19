<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    exit(1);
}
require __DIR__ . '/../config/database.php';
if ($argc !== 2 || trim($argv[1]) === '' || mb_strlen($argv[1]) > 100) {
    fwrite(STDERR, "Usage: php api/bin/account.php USERNAME (password from stdin)\n");
    exit(1);
}
$username = trim($argv[1]);
// Read from standard input so the password stays out of the command line.
$password = rtrim(stream_get_contents(STDIN), "\r\n");
if (strlen($password) < 12 || strlen($password) > 72 || str_contains($password, "\0")) {
    fwrite(STDERR, "Use a password of 12–72 bytes.\n");
    exit(1);
}
$hash = password_hash($password, PASSWORD_DEFAULT);
$s = db()->prepare('INSERT INTO users(id,username,password_hash) VALUES(1,?,?) ON DUPLICATE KEY UPDATE username=?,password_hash=?,failed_attempts=0,locked_until=NULL,auth_version=auth_version+1');
$s->execute([$username, $hash, $username, $hash]);
echo "Account configured; existing sessions revoked.\n";
