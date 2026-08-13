<?php
// WHY: Centralise the JSON-in / JSON-out pattern so every endpoint reads the
// same way and can't drift.
function read_input(): array {
    return json_decode(file_get_contents('php://input'), true) ?? [];
}
function respond($data, int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json');
    echo json_encode($data);
    exit;
}
function error_out(string $message, int $code = 400): void {
    respond(['error' => $message], $code);
}