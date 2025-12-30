const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, 'high-scores.json');

try {
    const rawv = fs.readFileSync(DATA_FILE, 'utf8');
    const scores = JSON.parse(rawv);

    // Map to store best score per player
    const bestScores = new Map();

    scores.forEach(entry => {
        const currentBest = bestScores.get(entry.playerName);
        if (!currentBest || entry.score > currentBest.score) {
            bestScores.set(entry.playerName, entry);
        }
    });

    // Convert back to array
    let uniqueScores = Array.from(bestScores.values());

    // Sort descending
    uniqueScores.sort((a, b) => b.score - a.score);

    // Slice top 10
    uniqueScores = uniqueScores.slice(0, 10);

    fs.writeFileSync(DATA_FILE, JSON.stringify(uniqueScores, null, 2));
    console.log("High scores deduplicated and cleaned.");
    console.log(uniqueScores);

} catch (e) {
    console.error("Error cleaning scores:", e);
}
