const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const DATA_FILE = path.join(__dirname, 'high-scores.json');

// Helper to read scores
function readScores() {
    try {
        if (!fs.existsSync(DATA_FILE)) {
            // Initial state: Array of top 10 placeholders or empty
            const initial = [];
            fs.writeFileSync(DATA_FILE, JSON.stringify(initial));
            return initial;
        }
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        return JSON.parse(data);
    } catch (e) {
        console.error("Error reading scores:", e);
        return [];
    }
}

// Helper to write scores
function saveScores(data) {
    try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
        return true;
    } catch (e) {
        console.error("Error writing scores:", e);
        return false;
    }
}

const server = http.createServer((req, res) => {
    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    if (req.url.startsWith('/check-user')) {
        if (req.method === 'GET') {
            const urlParams = new URLSearchParams(req.url.split('?')[1]);
            const nameToCheck = urlParams.get('name');

            if (!nameToCheck) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: "Name parameter required" }));
                return;
            }

            const currentScores = readScores();
            // Check if name exists (case-insensitive?) - User asked for strict uniqueness.
            // Let's go with exact match for now, or case-insensitive for better UX. 
            // "Tester" vs "tester" -> treated as same usually in games.
            const player = currentScores.find(p => p.playerName.toLowerCase() === nameToCheck.toLowerCase());
            const exists = !!player;
            const score = player ? player.score : 0;

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ exists: exists, score: score }));
        } else {
            res.writeHead(405);
            res.end();
        }
    } else if (req.url === '/score') {
        if (req.method === 'GET') {
            const data = readScores();
            // Return top 10
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(data));
        } else if (req.method === 'POST') {
            let body = '';
            req.on('data', chunk => {
                body += chunk.toString();
            });
            req.on('end', () => {
                try {
                    const { score, playerName } = JSON.parse(body);
                    let currentScores = readScores();

                    // Check if player exists
                    const existingPlayerIndex = currentScores.findIndex(p => p.playerName === playerName);

                    if (existingPlayerIndex !== -1) {
                        // Player exists, update only if new score is higher
                        if (score > currentScores[existingPlayerIndex].score) {
                            currentScores[existingPlayerIndex].score = score;
                            currentScores[existingPlayerIndex].date = new Date().toISOString();
                            console.log(`Updated high score for ${playerName} to ${score}`);
                        } else {
                            console.log(`Score ${score} for ${playerName} is lower than personal best ${currentScores[existingPlayerIndex].score}. Ignored.`);
                        }
                    } else {
                        // New player
                        currentScores.push({ score, playerName, date: new Date().toISOString() });
                        console.log(`Added new player ${playerName} with score ${score}`);
                    }

                    // Sort descending
                    currentScores.sort((a, b) => b.score - a.score);

                    // Keep top 10
                    currentScores = currentScores.slice(0, 10);

                    saveScores(currentScores);

                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ message: "Leaderboard updated", leaderboard: currentScores }));

                } catch (e) {
                    res.writeHead(400, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ error: "Invalid JSON" }));
                }
            });
        } else {
            res.writeHead(405);
            res.end();
        }
    } else {
        // Static File Serving
        let filePath = '.' + req.url;
        if (filePath === './') {
            filePath = './index.html';
        }

        const extname = path.extname(filePath);
        let contentType = 'text/html';
        switch (extname) {
            case '.js':
                contentType = 'text/javascript';
                break;
            case '.css':
                contentType = 'text/css';
                break;
            case '.json':
                contentType = 'application/json';
                break;
            case '.png':
                contentType = 'image/png';
                break;
            case '.jpg':
                contentType = 'image/jpg';
                break;
        }

        fs.readFile(filePath, (error, content) => {
            if (error) {
                if (error.code == 'ENOENT') {
                    res.writeHead(404);
                    res.end('File not found: ' + filePath);
                } else {
                    res.writeHead(500);
                    res.end('Sorry, check with the site admin for error: ' + error.code + ' ..\n');
                }
            } else {
                res.writeHead(200, { 'Content-Type': contentType });
                res.end(content, 'utf-8');
            }
        });
    }
});

server.listen(PORT, '0.0.0.0', () => {
    const os = require('os');
    const networkInterfaces = os.networkInterfaces();

    console.log(`\n🎮 2048 Game Server Running!\n`);
    console.log(`Local:    http://localhost:${PORT}/`);

    // Display all network IPs
    console.log(`\nNetwork Access (use on other devices):\n`);
    Object.keys(networkInterfaces).forEach(interfaceName => {
        networkInterfaces[interfaceName].forEach(iface => {
            if (iface.family === 'IPv4' && !iface.internal) {
                console.log(`  http://${iface.address}:${PORT}/`);
            }
        });
    });
    console.log(`\n`);
});
