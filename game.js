// Canvas setup
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Player names
const playerNames = {
    player1: localStorage.getItem('futbol-retro-player1') || '',
    player2: localStorage.getItem('futbol-retro-player2') || ''
};

// Audio context for retro sounds
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
let soundEnabled = true;

// Sound generator functions
function playSound(type) {
    if (!soundEnabled) return;

    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    switch(type) {
        case 'kick':
            oscillator.frequency.setValueAtTime(200, audioCtx.currentTime);
            oscillator.frequency.exponentialRampToValueAtTime(20, audioCtx.currentTime + 0.1);
            gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
            oscillator.start(audioCtx.currentTime);
            oscillator.stop(audioCtx.currentTime + 0.1);
            break;
        case 'goal':
            // Happy ascending tones
            [440, 554, 659, 880].forEach((freq, i) => {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                osc.frequency.setValueAtTime(freq, audioCtx.currentTime + i * 0.1);
                gain.gain.setValueAtTime(0.2, audioCtx.currentTime + i * 0.1);
                gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + i * 0.1 + 0.2);
                osc.start(audioCtx.currentTime + i * 0.1);
                osc.stop(audioCtx.currentTime + i * 0.1 + 0.2);
            });
            break;
        case 'save':
            // Descending tone (sad)
            oscillator.frequency.setValueAtTime(440, audioCtx.currentTime);
            oscillator.frequency.exponentialRampToValueAtTime(220, audioCtx.currentTime + 0.3);
            gainNode.gain.setValueAtTime(0.2, audioCtx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
            oscillator.start(audioCtx.currentTime);
            oscillator.stop(audioCtx.currentTime + 0.3);
            break;
        case 'whistle':
            oscillator.frequency.setValueAtTime(800, audioCtx.currentTime);
            oscillator.frequency.setValueAtTime(1200, audioCtx.currentTime + 0.1);
            gainNode.gain.setValueAtTime(0.15, audioCtx.currentTime);
            gainNode.gain.setValueAtTime(0.15, audioCtx.currentTime + 0.1);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
            oscillator.start(audioCtx.currentTime);
            oscillator.stop(audioCtx.currentTime + 0.2);
            break;
        case 'tick':
            oscillator.frequency.setValueAtTime(1000, audioCtx.currentTime);
            gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.05);
            oscillator.start(audioCtx.currentTime);
            oscillator.stop(audioCtx.currentTime + 0.05);
            break;
    }
}

// Skins system
const skins = {
    classic: {
        name: 'CLÁSICO',
        player: '#00ff00',
        goalkeeper: '#ff0000',
        field: '#003300',
        lines: '#00ff00'
    },
    retro: {
        name: 'RETRO',
        player: '#00ffff',
        goalkeeper: '#ff00ff',
        field: '#000033',
        lines: '#00ffff'
    },
    fire: {
        name: 'FUEGO',
        player: '#ff6600',
        goalkeeper: '#0066ff',
        field: '#330000',
        lines: '#ff0000'
    },
    neon: {
        name: 'NEÓN',
        player: '#ff00ff',
        goalkeeper: '#00ff00',
        field: '#001a33',
        lines: '#ffff00'
    }
};

let currentSkin = 'classic';

// Game state
const game = {
    state: 'AIMING', // AIMING, POWER, SHOOTING, GOAL_ANIMATION, RESULT, MENU
    mode: 'classic', // classic, timeattack, 2players
    goals: 0,
    saves: 0,
    direction: 0,
    power: 0,
    powerIncreasing: true,
    level: 1,
    timeLeft: 60,
    timeAttackActive: false,
    twoPlayerMode: false,
    lastResult: null,
    goalScored: false
};

// Player (shooter)
const player = {
    x: 400,
    y: 500,
    width: 20,
    height: 30,
    get color() { return skins[currentSkin].player; }
};

// Ball
const ball = {
    x: 400,
    y: 470,
    radius: 8,
    vx: 0,
    vy: 0,
    color: '#ffffff',
    trail: []
};

// Goalkeeper
const goalkeeper = {
    x: 400,
    y: 150,
    width: 25,
    height: 35,
    targetX: 400,
    baseSpeed: 4.5, // Increased from 3 for higher difficulty
    get speed() {
        return this.baseSpeed + (game.level - 1) * 0.8; // Increased from 0.5
    },
    get color() { return skins[currentSkin].goalkeeper; },
    reactionTime: 0,
    get reactionDelay() {
        return Math.max(3, 10 - game.level * 2); // Reduced from (5, 15)
    },
    manualControl: false
};

// Goal
const goal = {
    x: 225, // Adjusted for centered narrower goal
    y: 80,
    width: 350, // Reduced from 400 for higher difficulty
    height: 120,
    postWidth: 8
};

// Power bar
const powerBar = {
    x: 50,
    y: 300,
    width: 30,
    height: 200,
    maxPower: 100
};

// LocalStorage functions
function saveRecord(mode, score) {
    const key = `futbol-retro-record-${mode}`;
    const currentRecord = localStorage.getItem(key) || 0;
    if (score > currentRecord) {
        localStorage.setItem(key, score);
        return true;
    }
    return false;
}

function getRecord(mode) {
    const key = `futbol-retro-record-${mode}`;
    return parseInt(localStorage.getItem(key)) || 0;
}

function updateRecordDisplay() {
    document.getElementById('record').textContent = getRecord(game.mode);
}

// Input handling
const keys = {};

document.addEventListener('keydown', (e) => {
    keys[e.key] = true;

    if (e.key === ' ' && game.state === 'AIMING') {
        game.state = 'POWER';
        playSound('tick');
        e.preventDefault();
    }

    if (e.key === 'r' || e.key === 'R') {
        resetGame();
        playSound('whistle');
    }

    if (e.key === 'm' || e.key === 'M') {
        cycleMode();
    }

    if (e.key === 's' || e.key === 'S') {
        cycleSkin();
    }

    if (e.key === '1') setLevel(1);
    if (e.key === '2') setLevel(2);
    if (e.key === '3') setLevel(3);

    // Player 2 controls (goalkeeper in 2-player mode)
    if (game.twoPlayerMode && game.state === 'SHOOTING') {
        if (e.key === 'a' || e.key === 'A') {
            goalkeeper.manualControl = true;
            goalkeeper.targetX = Math.max(goal.x + 20, goalkeeper.x - 10);
        }
        if (e.key === 'd' || e.key === 'D') {
            goalkeeper.manualControl = true;
            goalkeeper.targetX = Math.min(goal.x + goal.width - 20, goalkeeper.x + 10);
        }
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.key] = false;

    if (e.key === ' ' && game.state === 'POWER') {
        shoot();
        e.preventDefault();
    }
});

// Button handlers
document.getElementById('btnClassic').addEventListener('click', () => setMode('classic'));
document.getElementById('btnTimeAttack').addEventListener('click', () => setMode('timeattack'));
document.getElementById('btn2Players').addEventListener('click', () => setMode('2players'));
document.getElementById('btnSkin').addEventListener('click', () => cycleSkin());
document.getElementById('btnSound').addEventListener('click', () => toggleSound());

function setMode(mode) {
    game.mode = mode;
    game.timeAttackActive = mode === 'timeattack';
    game.twoPlayerMode = mode === '2players';

    document.getElementById('player2-controls').style.display =
        game.twoPlayerMode ? 'block' : 'none';

    document.querySelectorAll('.controls button').forEach(btn => {
        btn.classList.remove('active');
    });

    if (mode === 'classic') document.getElementById('btnClassic').classList.add('active');
    if (mode === 'timeattack') document.getElementById('btnTimeAttack').classList.add('active');
    if (mode === '2players') document.getElementById('btn2Players').classList.add('active');

    document.getElementById('mode').textContent =
        mode === 'classic' ? 'CLÁSICO' :
        mode === 'timeattack' ? 'CONTRA RELOJ' :
        'VS 2 JUGADORES';

    updateRecordDisplay();
    updatePlayerNames();
    resetGame();
    playSound('whistle');
}

function cycleSkin() {
    const skinNames = Object.keys(skins);
    const currentIndex = skinNames.indexOf(currentSkin);
    currentSkin = skinNames[(currentIndex + 1) % skinNames.length];
    document.getElementById('skin').textContent = skins[currentSkin].name;
    playSound('tick');
}

function setLevel(level) {
    game.level = level;
    document.getElementById('level').textContent = level;
    playSound('tick');
}

function toggleSound() {
    soundEnabled = !soundEnabled;
    document.getElementById('btnSound').textContent = `SONIDO: ${soundEnabled ? 'ON' : 'OFF'}`;
    if (soundEnabled) playSound('tick');
}

// Draw functions
function drawField() {
    const skin = skins[currentSkin];

    // Grass pattern
    ctx.fillStyle = skin.field;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Grass lines (horizontal)
    ctx.strokeStyle = skin.lines + '33';
    ctx.lineWidth = 2;
    for (let i = 0; i < canvas.height; i += 20) {
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(canvas.width, i);
        ctx.stroke();
    }

    // Penalty spot
    ctx.fillStyle = skin.lines;
    ctx.beginPath();
    ctx.arc(400, 420, 3, 0, Math.PI * 2);
    ctx.fill();
}

function drawGoal() {
    // Goal posts
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(goal.x - goal.postWidth, goal.y, goal.postWidth, goal.height);
    ctx.fillRect(goal.x + goal.width, goal.y, goal.postWidth, goal.height);
    ctx.fillRect(goal.x - goal.postWidth, goal.y, goal.width + goal.postWidth * 2, goal.postWidth);

    // Net
    ctx.strokeStyle = '#666666';
    ctx.lineWidth = 1;
    for (let i = 0; i < goal.width; i += 20) {
        ctx.beginPath();
        ctx.moveTo(goal.x + i, goal.y);
        ctx.lineTo(goal.x + i, goal.y + goal.height);
        ctx.stroke();
    }
    for (let i = 0; i < goal.height; i += 20) {
        ctx.beginPath();
        ctx.moveTo(goal.x, goal.y + i);
        ctx.lineTo(goal.x + goal.width, goal.y + i);
        ctx.stroke();
    }
}

function drawPlayer() {
    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 18, 10, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Legs (with knees)
    ctx.fillStyle = player.color;
    // Left leg
    ctx.fillRect(player.x - 8, player.y, 5, 8);
    ctx.fillRect(player.x - 8, player.y + 8, 5, 7);
    // Right leg
    ctx.fillRect(player.x + 3, player.y, 5, 8);
    ctx.fillRect(player.x + 3, player.y + 8, 5, 7);

    // Shoes/Boots
    ctx.fillStyle = '#000000';
    ctx.fillRect(player.x - 10, player.y + 15, 7, 3);
    ctx.fillRect(player.x + 3, player.y + 15, 7, 3);

    // Body (jersey with details)
    ctx.fillStyle = player.color;
    ctx.fillRect(player.x - player.width/2, player.y - player.height, player.width, player.height);

    // Jersey number
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText('10', player.x, player.y - player.height + 18);

    // Arms
    ctx.fillStyle = player.color;
    const armY = player.y - player.height + 8;
    if (game.state === 'SHOOTING') {
        // Shooting pose - arm extended
        ctx.fillRect(player.x - 15, armY, 12, 4);
        ctx.fillRect(player.x + 3, armY - 5, 12, 4);
        // Hands
        ctx.fillStyle = '#ffcc99';
        ctx.beginPath();
        ctx.arc(player.x - 15, armY + 2, 3, 0, Math.PI * 2);
        ctx.arc(player.x + 15, armY - 3, 3, 0, Math.PI * 2);
        ctx.fill();
    } else {
        // Normal pose
        ctx.fillRect(player.x - 15, armY, 10, 4);
        ctx.fillRect(player.x + 5, armY, 10, 4);
        // Hands
        ctx.fillStyle = '#ffcc99';
        ctx.beginPath();
        ctx.arc(player.x - 15, armY + 2, 3, 0, Math.PI * 2);
        ctx.arc(player.x + 15, armY + 2, 3, 0, Math.PI * 2);
        ctx.fill();
    }

    // Neck
    ctx.fillStyle = '#ffcc99';
    ctx.fillRect(player.x - 3, player.y - player.height - 3, 6, 3);

    // Head
    ctx.fillStyle = '#ffcc99';
    ctx.beginPath();
    ctx.arc(player.x, player.y - player.height - 8, 8, 0, Math.PI * 2);
    ctx.fill();

    // Hair
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(player.x, player.y - player.height - 10, 8, Math.PI, 0, true);
    ctx.fill();

    // Eyes
    ctx.fillStyle = '#000000';
    ctx.fillRect(player.x - 4, player.y - player.height - 9, 2, 2);
    ctx.fillRect(player.x + 2, player.y - player.height - 9, 2, 2);

    // Mouth (smile or determined)
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(player.x, player.y - player.height - 6, 3, 0, Math.PI);
    ctx.stroke();

    // Player name above head
    const playerName = (playerNames.player1 || 'JUGADOR 1').toUpperCase();
    ctx.font = 'bold 10px Courier New';
    ctx.textAlign = 'center';
    ctx.fillStyle = skins[currentSkin].lines;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3;
    // Text outline
    ctx.strokeText(playerName, player.x, player.y - player.height - 24);
    // Text fill
    ctx.fillText(playerName, player.x, player.y - player.height - 24);

    ctx.textAlign = 'left';
}

function drawBall() {
    // Ball trail
    ctx.globalAlpha = 0.3;
    ball.trail.forEach((pos, i) => {
        const alpha = i / ball.trail.length;
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.5})`;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, ball.radius * 0.6, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.globalAlpha = 1.0;

    // Ball
    ctx.fillStyle = ball.color;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fill();

    // Ball pattern
    ctx.strokeStyle = '#cccccc';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius * 0.6, 0, Math.PI * 2);
    ctx.stroke();
}

function drawGoalkeeper() {
    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(goalkeeper.x, goalkeeper.y + 5, goalkeeper.width/2 + 3, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    const armExtension = Math.abs(goalkeeper.x - goalkeeper.targetX) / 8;
    const isMoving = Math.abs(goalkeeper.x - goalkeeper.targetX) > 5;

    // Legs (with stance)
    ctx.fillStyle = goalkeeper.color;
    if (isMoving) {
        // Moving stance
        ctx.fillRect(goalkeeper.x - 10, goalkeeper.y - 18, 6, 10);
        ctx.fillRect(goalkeeper.x - 10, goalkeeper.y - 8, 6, 8);
        ctx.fillRect(goalkeeper.x + 4, goalkeeper.y - 18, 6, 10);
        ctx.fillRect(goalkeeper.x + 4, goalkeeper.y - 8, 6, 8);
    } else {
        // Ready stance (wide)
        ctx.fillRect(goalkeeper.x - 12, goalkeeper.y - 18, 6, 10);
        ctx.fillRect(goalkeeper.x - 12, goalkeeper.y - 8, 6, 8);
        ctx.fillRect(goalkeeper.x + 6, goalkeeper.y - 18, 6, 10);
        ctx.fillRect(goalkeeper.x + 6, goalkeeper.y - 8, 6, 8);
    }

    // Boots
    ctx.fillStyle = '#000000';
    ctx.fillRect(goalkeeper.x - 14, goalkeeper.y - 1, 8, 3);
    ctx.fillRect(goalkeeper.x + 6, goalkeeper.y - 1, 8, 3);

    // Body (jersey)
    ctx.fillStyle = goalkeeper.color;
    ctx.fillRect(
        goalkeeper.x - goalkeeper.width/2,
        goalkeeper.y - goalkeeper.height,
        goalkeeper.width,
        goalkeeper.height
    );

    // Jersey number
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText('1', goalkeeper.x, goalkeeper.y - goalkeeper.height + 15);

    // Arms (extended for saving)
    ctx.fillStyle = goalkeeper.color;
    const armY = goalkeeper.y - goalkeeper.height + 5;

    // Left arm
    ctx.save();
    ctx.translate(goalkeeper.x - 5, armY);
    ctx.rotate(-0.3 - armExtension * 0.05);
    ctx.fillRect(-18, -2, 18, 5);
    ctx.restore();

    // Right arm
    ctx.save();
    ctx.translate(goalkeeper.x + 5, armY);
    ctx.rotate(0.3 + armExtension * 0.05);
    ctx.fillRect(0, -2, 18, 5);
    ctx.restore();

    // Gloves (enlarged)
    ctx.fillStyle = '#ffff00';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(goalkeeper.x - 23 - armExtension, goalkeeper.y - goalkeeper.height + 7, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(goalkeeper.x + 23 + armExtension, goalkeeper.y - goalkeeper.height + 7, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glove details (fingers)
    ctx.strokeStyle = '#daa520';
    ctx.lineWidth = 1;
    for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(goalkeeper.x - 23 - armExtension + i * 2, goalkeeper.y - goalkeeper.height + 5);
        ctx.lineTo(goalkeeper.x - 23 - armExtension + i * 2, goalkeeper.y - goalkeeper.height + 9);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(goalkeeper.x + 23 + armExtension + i * 2, goalkeeper.y - goalkeeper.height + 5);
        ctx.lineTo(goalkeeper.x + 23 + armExtension + i * 2, goalkeeper.y - goalkeeper.height + 9);
        ctx.stroke();
    }

    // Neck
    ctx.fillStyle = '#ffcc99';
    ctx.fillRect(goalkeeper.x - 3, goalkeeper.y - goalkeeper.height - 3, 6, 3);

    // Head
    ctx.fillStyle = '#ffcc99';
    ctx.beginPath();
    ctx.arc(goalkeeper.x, goalkeeper.y - goalkeeper.height - 8, 8, 0, Math.PI * 2);
    ctx.fill();

    // Hair
    ctx.fillStyle = '#8B4513';
    ctx.beginPath();
    ctx.arc(goalkeeper.x, goalkeeper.y - goalkeeper.height - 10, 8, Math.PI, 0, true);
    ctx.fill();

    // Eyes (focused)
    ctx.fillStyle = '#000000';
    ctx.fillRect(goalkeeper.x - 4, goalkeeper.y - goalkeeper.height - 9, 2, 2);
    ctx.fillRect(goalkeeper.x + 2, goalkeeper.y - goalkeeper.height - 9, 2, 2);

    // Eyebrows (determined)
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(goalkeeper.x - 6, goalkeeper.y - goalkeeper.height - 11);
    ctx.lineTo(goalkeeper.x - 2, goalkeeper.y - goalkeeper.height - 10);
    ctx.moveTo(goalkeeper.x + 6, goalkeeper.y - goalkeeper.height - 11);
    ctx.lineTo(goalkeeper.x + 2, goalkeeper.y - goalkeeper.height - 10);
    ctx.stroke();

    // Mouth (determined expression)
    ctx.beginPath();
    ctx.moveTo(goalkeeper.x - 3, goalkeeper.y - goalkeeper.height - 5);
    ctx.lineTo(goalkeeper.x + 3, goalkeeper.y - goalkeeper.height - 5);
    ctx.stroke();

    // Goalkeeper name above head
    const keeperName = (playerNames.player2 || (game.twoPlayerMode ? 'JUGADOR 2' : 'ARQUERO')).toUpperCase();
    ctx.font = 'bold 10px Courier New';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff0000'; // Red color for goalkeeper
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3;
    // Text outline (positioned above head)
    ctx.strokeText(keeperName, goalkeeper.x, goalkeeper.y - goalkeeper.height - 20);
    // Text fill
    ctx.fillText(keeperName, goalkeeper.x, goalkeeper.y - goalkeeper.height - 20);

    ctx.textAlign = 'left';
}

function drawPowerBar() {
    if (game.state !== 'POWER') return;

    // Bar background
    ctx.fillStyle = '#333333';
    ctx.fillRect(powerBar.x, powerBar.y, powerBar.width, powerBar.height);

    // Power fill
    const fillHeight = (game.power / powerBar.maxPower) * powerBar.height;
    const gradient = ctx.createLinearGradient(0, powerBar.y + powerBar.height, 0, powerBar.y);
    gradient.addColorStop(0, '#00ff00');
    gradient.addColorStop(0.5, '#ffff00');
    gradient.addColorStop(1, '#ff0000');

    ctx.fillStyle = gradient;
    ctx.fillRect(
        powerBar.x,
        powerBar.y + powerBar.height - fillHeight,
        powerBar.width,
        fillHeight
    );

    // Bar border
    ctx.strokeStyle = skins[currentSkin].lines;
    ctx.lineWidth = 2;
    ctx.strokeRect(powerBar.x, powerBar.y, powerBar.width, powerBar.height);

    // Label
    ctx.fillStyle = skins[currentSkin].lines;
    ctx.font = '16px Courier New';
    ctx.fillText('POTENCIA', powerBar.x - 10, powerBar.y - 10);
    ctx.fillText(`${Math.round(game.power)}%`, powerBar.x - 5, powerBar.y + powerBar.height + 20);
}

function drawDirectionArrow() {
    if (game.state !== 'AIMING' && game.state !== 'POWER') return;

    const arrowY = player.y - player.height - 50;
    const arrowX = player.x + (game.direction * 100);
    const arrowEndX = arrowX;
    const arrowEndY = arrowY - 50;

    ctx.strokeStyle = skins[currentSkin].lines;
    ctx.fillStyle = skins[currentSkin].lines;
    ctx.lineWidth = 3;

    // Arrow line
    ctx.beginPath();
    ctx.moveTo(player.x, arrowY);
    ctx.lineTo(arrowEndX, arrowEndY);
    ctx.stroke();

    // Calculate arrow angle
    const dx = arrowEndX - player.x;
    const dy = arrowEndY - arrowY;
    const angle = Math.atan2(dy, dx);

    // Arrow head (rotated to match line angle)
    ctx.save();
    ctx.translate(arrowEndX, arrowEndY);
    ctx.rotate(angle);

    ctx.beginPath();
    ctx.moveTo(0, 0); // Tip of the arrow
    ctx.lineTo(-15, -8); // Left side
    ctx.lineTo(-15, 8); // Right side
    ctx.closePath();
    ctx.fill();

    ctx.restore();
}

function drawUI() {
    const skin = skins[currentSkin];
    ctx.fillStyle = skin.lines;
    ctx.font = '20px Courier New';

    if (game.state === 'AIMING') {
        ctx.fillText('USA ← → PARA ELEGIR DIRECCION', 200, 550);
        ctx.fillText('PRESIONA ESPACIO PARA TIRAR', 210, 580);
    } else if (game.state === 'POWER') {
        ctx.font = '24px Courier New';
        ctx.fillText('SUELTA ESPACIO!', 290, 560);
    } else if (game.state === 'RESULT') {
        ctx.font = '40px Courier New';
        if (game.lastResult === 'GOAL') {
            ctx.fillStyle = '#00ff00';
            ctx.fillText('¡¡¡ GOOOOL !!!', 280, 350);

            // Particle effect
            for (let i = 0; i < 20; i++) {
                ctx.fillStyle = `hsl(${Math.random() * 360}, 100%, 50%)`;
                const angle = (Math.PI * 2 / 20) * i;
                const radius = 80 + Math.sin(Date.now() / 100) * 20;
                const x = 400 + Math.cos(angle) * radius;
                const y = 350 + Math.sin(angle) * radius;
                ctx.beginPath();
                ctx.arc(x, y, 3, 0, Math.PI * 2);
                ctx.fill();
            }
        } else {
            ctx.fillStyle = '#ff0000';
            ctx.fillText('¡ATAJADA!', 300, 350);
        }
        ctx.font = '20px Courier New';
        ctx.fillStyle = skin.lines;
        ctx.fillText('Presiona R para continuar', 250, 400);
    }

    // Level indicator
    ctx.fillStyle = skin.lines;
    ctx.font = '16px Courier New';
    ctx.fillText(`NIVEL ${game.level}`, 700, 30);

    // Difficulty indicator
    const diff = game.level === 1 ? 'FÁCIL' : game.level === 2 ? 'MEDIO' : 'DIFÍCIL';
    ctx.fillText(diff, 700, 50);
}

function updateTimer() {
    if (!game.timeAttackActive) {
        document.getElementById('timer').textContent = '';
        return;
    }

    if (game.state === 'SHOOTING' || game.state === 'AIMING' || game.state === 'POWER') {
        game.timeLeft -= 1/60; // Decrease every frame

        if (game.timeLeft <= 0) {
            game.timeLeft = 0;
            endTimeAttack();
        }
    }

    const timeDisplay = Math.ceil(game.timeLeft);
    document.getElementById('timer').textContent = `⏱️ ${timeDisplay}s`;

    if (timeDisplay <= 10) {
        document.getElementById('timer').classList.add('blink');
    } else {
        document.getElementById('timer').classList.remove('blink');
    }
}

function endTimeAttack() {
    game.state = 'RESULT';
    game.lastResult = 'TIME';

    const isNewRecord = saveRecord('timeattack', game.goals);
    updateRecordDisplay();

    playSound('whistle');

    setTimeout(() => {
        alert(`¡TIEMPO AGOTADO!\n\nGoles: ${game.goals}\n${isNewRecord ? '¡NUEVO RÉCORD!' : `Récord: ${getRecord('timeattack')}`}`);
        resetGame();
    }, 500);
}

// Game logic
function updateAiming() {
    if (keys['ArrowLeft']) {
        game.direction = Math.max(-1, game.direction - 0.05);
    }
    if (keys['ArrowRight']) {
        game.direction = Math.min(1, game.direction + 0.05);
    }
}

function updatePower() {
    if (game.powerIncreasing) {
        game.power += 3;
        if (game.power >= powerBar.maxPower) {
            game.power = powerBar.maxPower;
            game.powerIncreasing = false;
        }
    } else {
        game.power -= 3;
        if (game.power <= 0) {
            game.power = 0;
            game.powerIncreasing = true;
        }
    }
}

function shoot() {
    game.state = 'SHOOTING';
    playSound('kick');

    // FIXED: Increased max speed and reduced gravity for better reach
    const powerFactor = game.power / powerBar.maxPower;
    const maxSpeed = 25; // Increased from 15

    ball.vx = game.direction * maxSpeed * powerFactor;
    ball.vy = -maxSpeed * powerFactor; // Removed the 0.8 multiplier

    // Clear trail
    ball.trail = [];

    // Reset goalkeeper
    goalkeeper.reactionTime = 0;
    goalkeeper.manualControl = false;
}

function updateBall() {
    // Add to trail
    if (ball.trail.length > 5) {
        ball.trail.shift();
    }
    ball.trail.push({x: ball.x, y: ball.y});

    ball.x += ball.vx;
    ball.y += ball.vy;

    // FIXED: Reduced gravity from 0.3 to 0.2
    ball.vy += 0.2;

    // Air resistance
    ball.vx *= 0.99;
}

function updateGoalkeeper() {
    if (game.state === 'SHOOTING') {
        goalkeeper.reactionTime++;

        if (!goalkeeper.manualControl && goalkeeper.reactionTime > goalkeeper.reactionDelay) {
            // Predict ball position
            const timeToReach = (goalkeeper.y - ball.y) / (ball.vy === 0 ? 1 : ball.vy);
            const predictedX = ball.x + (ball.vx * timeToReach);

            // Accuracy based on level (reduced randomness for higher difficulty)
            const randomness = (4 - game.level) * 18; // Reduced from 30 to 18
            goalkeeper.targetX = predictedX + (Math.random() - 0.5) * randomness;

            // Constrain to goal
            goalkeeper.targetX = Math.max(goal.x + 20, Math.min(goal.x + goal.width - 20, goalkeeper.targetX));
        }

        // Move goalkeeper
        const dx = goalkeeper.targetX - goalkeeper.x;
        if (Math.abs(dx) > goalkeeper.speed) {
            goalkeeper.x += Math.sign(dx) * goalkeeper.speed;
        } else {
            goalkeeper.x = goalkeeper.targetX;
        }
    }
}

function checkCollisions() {
    // Check goalkeeper hit FIRST (with larger hitbox)
    if (!game.goalScored) {
        const gkLeft = goalkeeper.x - goalkeeper.width/2 - 20; // Increased from 15
        const gkRight = goalkeeper.x + goalkeeper.width/2 + 20; // Increased from 15
        const gkTop = goalkeeper.y - goalkeeper.height - 20; // Increased from 16
        const gkBottom = goalkeeper.y + 5; // Added margin at bottom

        if (ball.x + ball.radius > gkLeft && ball.x - ball.radius < gkRight &&
            ball.y + ball.radius > gkTop && ball.y - ball.radius < gkBottom) {
            return 'SAVE';
        }
    }

    // Check posts (before goal line, to avoid detecting goal when hitting posts)
    if (!game.goalScored && ball.y < goal.y + goal.height) {
        if ((ball.x < goal.x + goal.postWidth && ball.x > goal.x - goal.postWidth) ||
            (ball.x > goal.x + goal.width - goal.postWidth && ball.x < goal.x + goal.width + goal.postWidth)) {
            return 'POST';
        }
    }

    // Check if ball enters goal area (initial goal detection)
    // Only if ball passes the goalkeeper line (y < goalkeeper.y - 10)
    if (!game.goalScored && ball.y < goalkeeper.y - 10 && ball.y > goal.y) {
        if (ball.x > goal.x && ball.x < goal.x + goal.width) {
            game.goalScored = true;
            return 'GOAL';
        }
    }

    // Check if ball reaches back of net (only after goal scored)
    if (game.goalScored && ball.y < goal.y + 25) {
        return 'GOAL_COMPLETE';
    }

    // Check miss (only if goal not scored)
    if (!game.goalScored) {
        if (ball.y < 0 || ball.y > canvas.height || ball.x < 0 || ball.x > canvas.width) {
            return 'MISS';
        }
    }

    return null;
}

function resetRound() {
    ball.x = 400;
    ball.y = 470;
    ball.vx = 0;
    ball.vy = 0;
    ball.trail = [];

    goalkeeper.x = 400;
    goalkeeper.targetX = 400;
    goalkeeper.reactionTime = 0;
    goalkeeper.manualControl = false;

    game.state = 'AIMING';
    game.direction = 0;
    game.power = 0;
    game.powerIncreasing = true;
    game.goalScored = false;
}

function resetGame() {
    game.goals = 0;
    game.saves = 0;
    game.timeLeft = 60;
    document.getElementById('goals').textContent = game.goals;
    document.getElementById('saves').textContent = game.saves;
    updateRecordDisplay();
    resetRound();
}

function updateScore() {
    document.getElementById('goals').textContent = game.goals;
    document.getElementById('saves').textContent = game.saves;

    // Save records
    if (game.mode === 'classic') {
        saveRecord('classic', game.goals);
    }
    updateRecordDisplay();
}

// Main game loop
function gameLoop() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw
    drawField();
    drawGoal();
    drawGoalkeeper();
    drawPlayer();
    drawBall();
    drawDirectionArrow();
    drawPowerBar();
    drawUI();

    // Update
    if (game.state === 'AIMING') {
        updateAiming();
    } else if (game.state === 'POWER') {
        updatePower();
    } else if (game.state === 'SHOOTING' || game.state === 'GOAL_ANIMATION') {
        updateBall();

        // Only update goalkeeper if still shooting
        if (game.state === 'SHOOTING') {
            updateGoalkeeper();
        }

        const result = checkCollisions();
        if (result) {
            if (result === 'GOAL') {
                // Goal detected, start animation
                game.state = 'GOAL_ANIMATION';
                playSound('goal');
            } else if (result === 'GOAL_COMPLETE') {
                // Ball reached back of net, show result
                game.state = 'RESULT';
                game.lastResult = 'GOAL';
                game.goals++;
                updateScore();

                setTimeout(() => {
                    if (game.state === 'RESULT') {
                        resetRound();
                    }
                }, 2000);
            } else {
                // Other results (SAVE, MISS, POST)
                game.state = 'RESULT';
                game.lastResult = result;
                game.saves++;
                playSound('save');
                updateScore();

                setTimeout(() => {
                    if (game.state === 'RESULT') {
                        resetRound();
                    }
                }, 2000);
            }
        }
    }

    // Update timer
    updateTimer();

    requestAnimationFrame(gameLoop);
}

// Player name functions
function updatePlayerNames() {
    const p1Name = playerNames.player1 || 'JUGADOR 1';
    const p2Name = playerNames.player2 || (game.twoPlayerMode ? 'JUGADOR 2' : 'ARQUERO');

    document.getElementById('player1DisplayName').textContent = p1Name.toUpperCase();
    document.getElementById('player2DisplayName').textContent = p2Name.toUpperCase();
}

function savePlayerName(player, name) {
    playerNames[player] = name;
    localStorage.setItem(`futbol-retro-${player}`, name);
    updatePlayerNames();
}

// Player name input handlers
document.getElementById('player1Name').value = playerNames.player1;
document.getElementById('player2Name').value = playerNames.player2;

document.getElementById('player1Name').addEventListener('input', (e) => {
    savePlayerName('player1', e.target.value);
});

document.getElementById('player2Name').addEventListener('input', (e) => {
    savePlayerName('player2', e.target.value);
});

// Prevent canvas from losing focus when typing names
document.getElementById('player1Name').addEventListener('keydown', (e) => {
    e.stopPropagation();
});

document.getElementById('player2Name').addEventListener('keydown', (e) => {
    e.stopPropagation();
});

// Touch control handlers
const btnLeft = document.getElementById('btnLeft');
const btnRight = document.getElementById('btnRight');
const btnShoot = document.getElementById('btnShoot');

// Left button
btnLeft.addEventListener('touchstart', (e) => {
    e.preventDefault();
    keys['ArrowLeft'] = true;
    btnLeft.classList.add('pressed');
});

btnLeft.addEventListener('touchend', (e) => {
    e.preventDefault();
    keys['ArrowLeft'] = false;
    btnLeft.classList.remove('pressed');
});

// Also support mouse clicks as fallback
btnLeft.addEventListener('mousedown', (e) => {
    keys['ArrowLeft'] = true;
    btnLeft.classList.add('pressed');
});

btnLeft.addEventListener('mouseup', (e) => {
    keys['ArrowLeft'] = false;
    btnLeft.classList.remove('pressed');
});

btnLeft.addEventListener('mouseleave', (e) => {
    keys['ArrowLeft'] = false;
    btnLeft.classList.remove('pressed');
});

// Right button
btnRight.addEventListener('touchstart', (e) => {
    e.preventDefault();
    keys['ArrowRight'] = true;
    btnRight.classList.add('pressed');
});

btnRight.addEventListener('touchend', (e) => {
    e.preventDefault();
    keys['ArrowRight'] = false;
    btnRight.classList.remove('pressed');
});

// Also support mouse clicks as fallback
btnRight.addEventListener('mousedown', (e) => {
    keys['ArrowRight'] = true;
    btnRight.classList.add('pressed');
});

btnRight.addEventListener('mouseup', (e) => {
    keys['ArrowRight'] = false;
    btnRight.classList.remove('pressed');
});

btnRight.addEventListener('mouseleave', (e) => {
    keys['ArrowRight'] = false;
    btnRight.classList.remove('pressed');
});

// Shoot button
btnShoot.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (game.state === 'AIMING') {
        game.state = 'POWER';
        playSound('tick');
        btnShoot.classList.add('pressed');
    }
});

btnShoot.addEventListener('touchend', (e) => {
    e.preventDefault();
    if (game.state === 'POWER') {
        shoot();
        btnShoot.classList.remove('pressed');
    }
});

// Also support mouse clicks as fallback
btnShoot.addEventListener('mousedown', (e) => {
    if (game.state === 'AIMING') {
        game.state = 'POWER';
        playSound('tick');
        btnShoot.classList.add('pressed');
    }
});

btnShoot.addEventListener('mouseup', (e) => {
    if (game.state === 'POWER') {
        shoot();
        btnShoot.classList.remove('pressed');
    }
});

// Initialize
document.getElementById('btnClassic').classList.add('active');
updateRecordDisplay();
updatePlayerNames();
resetGame();
gameLoop();

// Resume audio context on first user interaction
document.addEventListener('click', () => {
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}, { once: true });
