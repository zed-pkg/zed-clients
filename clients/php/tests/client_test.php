<?php

declare(strict_types=1);

require_once __DIR__ . '/../src/Client.php';

use ZedPkg\Client;

$failed = false;
try {
    new Client('https://user:pass@example.com');
    $failed = true;
} catch (RuntimeException) {
}

if ($failed) {
    fwrite(STDERR, "credential-bearing URL was accepted\n");
    exit(1);
}

new Client('https://example.com/api/');

$refused = 0;
foreach (['http://10.0.0.5', 'http://127.300.1.1', 'http://registry', 'http://r.internal'] as $url) {
    try {
        new Client($url, 'token');
    } catch (RuntimeException) {
        $refused++;
    }
    new Client($url, 'token', allowInsecureTransport: true);
    new Client($url);
}
if ($refused !== 4) {
    fwrite(STDERR, "a token was accepted for plain HTTP\n");
    exit(1);
}
new Client('http://127.0.0.1:8080', 'token');
new Client('http://[::1]:8080', 'token');
echo "php client validation passed\n";
