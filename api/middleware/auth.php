<?php
declare(strict_types=1);

function startSession(): void
{
    ini_set('session.use_strict_mode', '1');
    ini_set('session.gc_maxlifetime', '28800');
    ini_set('session.use_only_cookies', '1');
    $mode = config()['environment'];
    // Keep browser sessions separate when switching between test and production.
    session_name('order_tracker_' . $mode);
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => dirname($_SERVER['SCRIPT_NAME']) . (dirname($_SERVER['SCRIPT_NAME']) === '/' ? '' : '/'),
        'secure' => config()['secure_cookies'],
        'httponly' => true,
        'samesite' => 'Strict'
    ]);
    session_start();
    if (($_SESSION && ($_SESSION['environment'] ?? null) !== $mode) ||
        (isset($_SESSION['last_seen']) && time() - $_SESSION['last_seen'] > 28800)) {
        $_SESSION = [];
        session_regenerate_id(true);
    }
    $_SESSION['environment'] = $mode;
    $_SESSION['csrf'] ??= bin2hex(random_bytes(32));
}

function sessionInfo(?array $user): array
{
    return [
        'user' => $user,
        'csrf' => $_SESSION['csrf'],
        'currency' => config()['currency'],
        'environment' => config()['environment'],
        'trackingEnabled' => trackingEnabled()
    ];
}

function user(): ?array
{
    if (!isset($_SESSION['auth_version'])) {
        return null;
    }
    $u = db()->query('SELECT username, auth_version FROM users WHERE id=1')->fetch();
    // Resetting the account increments auth_version and revokes older sessions.
    if (!$u || (int) $u['auth_version'] !== $_SESSION['auth_version']) {
        unset($_SESSION['auth_version'], $_SESSION['last_seen']);
        return null;
    }
    $_SESSION['last_seen'] = time();
    return ['username' => $u['username']];
}

function csrf(): void
{
    if (!hash_equals($_SESSION['csrf'], $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '')) {
        fail(403, 'Session changed. Refresh and try again.');
    }
}

function login(array $d): array
{
    $name = strField($d, 'username', 100, true);
    $pw = $d['password'] ?? '';
    if (!is_string($pw) || strlen($pw) > 1024) {
        fail(422, 'Invalid credentials.');
    }
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $u = $pdo->query('SELECT *, (locked_until > NOW()) AS is_locked FROM users WHERE id=1 FOR UPDATE')->fetch();
        if (!$u) {
            fail(503, 'Account not initialized. Run the setup script.');
        }
        if ($u['is_locked']) {
            fail(429, 'Too many login attempts. Try again in 15 minutes.');
        }
        $valid = password_verify($pw, $u['password_hash']) && hash_equals($u['username'], $name);
        if (!$valid) {
            $attempts = $u['locked_until'] ? 1 : (int) $u['failed_attempts'] + 1;
            $s = $pdo->prepare('UPDATE users SET failed_attempts=?, locked_until=IF(? >= 5, DATE_ADD(NOW(), INTERVAL 15 MINUTE), NULL) WHERE id=1');
            $s->execute([$attempts, $attempts]);
            // Persist the failed attempt before returning the login error.
            $pdo->commit();
            fail(401, 'Incorrect username or password.');
        }
        $pdo->exec('UPDATE users SET failed_attempts=0, locked_until=NULL WHERE id=1');
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
    session_regenerate_id(true);
    $_SESSION = [
        'environment' => config()['environment'],
        'auth_version' => (int) $u['auth_version'],
        'csrf' => bin2hex(random_bytes(32)),
        'last_seen' => time()
    ];
    return sessionInfo(['username' => $u['username']]);
}

function logout(): array
{
    $_SESSION = ['environment' => config()['environment']];
    session_regenerate_id(true);
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
    return sessionInfo(null);
}
