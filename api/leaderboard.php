<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');

$dataFile = 'data/leaderboard.json';

if (!file_exists($dataFile)) {
    echo json_encode([]);
    exit;
}

$data = json_decode(file_get_contents($dataFile), true);

// Sort descending by score
arsort($data);

// Format for frontend
$result = [];
$rank = 1;
foreach ($data as $country => $score) {
    $result[] = [
        'rank' => $rank++,
        'country' => $country,
        'score' => $score
    ];
}

echo json_encode($result);
?>
