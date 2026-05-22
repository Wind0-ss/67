<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

$dataFile = 'data/leaderboard.json';

// Ensure data directory exists
if (!is_dir('data')) {
    mkdir('data', 0777, true);
}

// Initialize file if not exists
if (!file_exists($dataFile)) {
    // Initial mock data simulating active traffic
    file_put_contents($dataFile, json_encode(['JP' => 742500, 'TH' => 635210, 'US' => 428450, 'KR' => 315800, 'ID' => 110600, 'SG' => 102150, 'BR' => 101400]));
}

// Get POST data
$input = json_decode(file_get_contents('php://input'), true);
$scoreToAdd = isset($input['score']) ? (int)$input['score'] : 0;
$country = isset($input['country']) ? strtoupper(substr($input['country'], 0, 2)) : 'TH';

// Anti-abuse: limit max score per request (e.g. 10 seconds * 15 clicks/sec = 150)
if ($scoreToAdd > 0 && $scoreToAdd <= 500) { 
    // Lock file to prevent race conditions
    $fp = fopen($dataFile, 'c+');
    if (flock($fp, LOCK_EX)) {
        $filesize = filesize($dataFile);
        $data = [];
        if ($filesize > 0) {
            $json = fread($fp, $filesize);
            $data = json_decode($json, true);
        }
        
        if (!isset($data[$country])) {
            $data[$country] = 0;
        }
        $data[$country] += $scoreToAdd;
        
        ftruncate($fp, 0);
        rewind($fp);
        fwrite($fp, json_encode($data));
        flock($fp, LOCK_UN);
    }
    fclose($fp);
    
    echo json_encode(['success' => true, 'country' => $country, 'added' => $scoreToAdd]);
} else {
    echo json_encode(['success' => false, 'error' => 'Invalid score or rate limit exceeded']);
}
?>
