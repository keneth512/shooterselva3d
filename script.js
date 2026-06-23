const canvas = document.getElementById('raceCanvas');
const ctx = canvas.getContext('2d');

let gameRunning = false;
let currentLevel = 1;
let levelPhase = "solving";
let animationTimer = 0;
let lastTime = 0;

// --- CONFIGURACIÓN DE SISTEMA PARALLAX (FONDO ANIMADO) ---
const environment = {
    stars: [],
    buildings: [],
    clouds: [],
    backgroundTraffic: [],
    skyScroll: 0,
    mountainScroll: 0,
    cityScroll: 0,
    cloudScroll: 0,
    currentSpeedFactor: 1 // Controla qué tan rápido se mueve el paisaje
};

// Inicializar elementos decorativos aleatorios
for (let i = 0; i < 40; i++) {
    environment.stars.push({ x: Math.random() * canvas.width, y: Math.random() * 140, r: Math.random() * 1.5 });
}
for (let i = 0; i < 8; i++) {
    environment.buildings.push({
        x: i * 110,
        w: 60 + Math.random() * 40,
        h: 70 + Math.random() * 60,
        windows: Math.random() > 0.3
    });
}
for (let i = 0; i < 4; i++) {
    environment.clouds.push({ x: Math.random() * canvas.width, y: 20 + Math.random() * 40, scale: 0.6 + Math.random() * 0.6 });
}
// Tráfico en sentido opuesto (línea superior del fondo)
for (let i = 0; i < 3; i++) {
    environment.backgroundTraffic.push({ x: Math.random() * canvas.width, y: 215, color: '#ffea00', speed: -120 });
}

const levelsData = {
    1: {
        type: "distancia",
        q: "NIVEL 1 (MRU): Tu auto viaja a una velocidad constante de 25 m/s. Si mantienes este ritmo durante exactamente 6 segundos para cruzar el radar, ¿qué distancia habrás recorrido?",
        options: ["a) 120 metros", "b) 150 metros", "c) 180 metros"],
        correct: 1,
        solveBehavior: function(dt) {
            player.x = 280;
            rival.x = 150;
            environment.currentSpeedFactor = 15; // Velocidad de crucero visual
        }
    },
    2: {
        type: "velocidad",
        q: "NIVEL 2 (MRU): Una patrulla rival te persigue. Si el rival recorre una línea recta de 200 metros en un tiempo récord de 8 segundos, ¿cuál es el valor de su velocidad constante?",
        options: ["a) 25 m/s", "b) 30 m/s", "c) 1600 m/s"],
        correct: 0,
        solveBehavior: function(dt) {
            animationTimer += dt * 2;
            player.x = 220 + Math.sin(animationTimer) * 70;
            rival.x = 220 - Math.sin(animationTimer) * 70;
            environment.currentSpeedFactor = 20;
        }
    },
    3: {
        type: "tiempo",
        q: "NIVEL 3 (MRUV): El rival va adelante a 10 m/s. Tú vienes desde atrás acelerando a 4 m/s² (partiendo de v₀=0). Si la distancia que los separa es de 50 metros, ¿cuánto tiempo tardarás en alcanzarlo?",
        options: ["a) 2.5 segundos", "b) 12.5 segundos", "c) 5 segundos"],
        correct: 2,
        solveBehavior: function(dt) {
            player.x = 120;
            rival.x = 340;
            environment.currentSpeedFactor = 12;
        }
    }
};

const player = { x: 100, y: 275, color: '#00f0ff', wheelAngle: 0, speed: 0 };
const rival = { x: 100, y: 330, color: '#ff007f', wheelAngle: 0, speed: 0 };

buildLevelMenu();

function buildLevelMenu() {
    const grid = document.getElementById('levels-grid');
    grid.innerHTML = '';
    
    for (let i = 1; i <= 10; i++) {
        const btn = document.createElement('button');
        btn.innerText = i;
        if (i <= 3) {
            btn.className = 'lvl-btn active';
            btn.onclick = () => startLevel(i);
        } else {
            btn.className = 'lvl-btn blocked';
        }
        grid.appendChild(btn);
    }
}

function startLevel(lvl) {
    currentLevel = lvl;
    document.getElementById('level-screen').style.display = 'none';
    document.getElementById('game-over-screen').style.display = 'none';
    
    levelPhase = "solving";
    animationTimer = 0;
    gameRunning = true;

    const data = levelsData[currentLevel];
    document.getElementById('level-indicator').innerText = `NIVEL ${currentLevel} - RETO: ${data.type.toUpperCase()}`;
    document.getElementById('question-box').innerText = data.q;
    
    const optionButtons = document.querySelectorAll('.option-btn');
    optionButtons.forEach((btn, idx) => {
        btn.innerText = data.options[idx];
    });

    document.getElementById('trivia-overlay').classList.add('active');

    lastTime = performance.now();
    requestAnimationFrame(gameLoop);
}

function gameLoop(timestamp) {
    if (!gameRunning) return;

    let dt = (timestamp - lastTime) / 1000;
    lastTime = timestamp;
    if (dt > 0.1) dt = 0.1;

    // Actualizar rotación estética de ruedas
    player.wheelAngle += environment.currentSpeedFactor * dt;
    rival.wheelAngle += environment.currentSpeedFactor * dt;

    // --- MANEJO DEL DESPLAZAMIENTO PARALLAX ---
    environment.cloudScroll = (environment.cloudScroll + environment.currentSpeedFactor * 0.1 * dt) % canvas.width;
    environment.mountainScroll = (environment.mountainScroll + environment.currentSpeedFactor * 0.3 * dt) % canvas.width;
    environment.cityScroll = (environment.cityScroll + environment.currentSpeedFactor * 1.2 * dt) % canvas.width;

    // Tráfico de fondo automático
    environment.backgroundTraffic.forEach(car => {
        car.x += car.speed * dt;
        if (car.x < -50) car.x = canvas.width + 50;
    });

    if (levelPhase === "solving") {
        levelsData[currentLevel].solveBehavior(dt);
    } else if (levelPhase === "racing") {
        player.x += player.speed * dt * 12;
        rival.x += rival.speed * dt * 12;
        environment.currentSpeedFactor = Math.max(player.speed, rival.speed);

        if (player.x > 850 || rival.x > 850) {
            endLevel();
            return;
        }
    }

    render();
    
    document.getElementById('pos-player').innerText = `${Math.round(player.x)} m`;
    document.getElementById('pos-rival').innerText = `${Math.round(rival.x)} m`;

    requestAnimationFrame(gameLoop);
}

function checkAnswer(selectedIdx) {
    const data = levelsData[currentLevel];
    const feedbackEl = document.getElementById('feedback');
    document.getElementById('trivia-overlay').classList.remove('active');
    
    levelPhase = "racing";

    if (selectedIdx === data.correct) {
        player.speed = 45;
        rival.speed = 10;
        feedbackEl.innerText = "¡CORRECTO! ¡TURBO COMPLETO!";
        feedbackEl.style.color = "#00f0ff";
    } else {
        player.speed = 4;
        rival.speed = 38;
        feedbackEl.innerText = "¡INCORRECTO! DESACELERANDO";
        feedbackEl.style.color = "#ff007f";
    }

    feedbackEl.style.display = 'block';
    setTimeout(() => { feedbackEl.style.display = 'none'; }, 1500);
}

function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 1. Cielo Nocturno de fondo
    let skyGradient = ctx.createLinearGradient(0, 0, 0, 200);
    skyGradient.addColorStop(0, '#04040c');
    skyGradient.addColorStop(1, '#0f0f2d');
    ctx.fillStyle = skyGradient;
    ctx.fillRect(0, 0, canvas.width, 240);

    // Dibujar Estrellas Fijas
    ctx.fillStyle = '#ffffff';
    environment.stars.forEach(star => {
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
        ctx.fill();
    });

    // 2. Nubes (Capa Parallax Lenta)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    environment.clouds.forEach(cloud => {
        let cx = (cloud.x - environment.cloudScroll + canvas.width) % canvas.width;
        ctx.beginPath();
        ctx.arc(cx, cloud.y, 20 * cloud.scale, 0, Math.PI * 2);
        ctx.arc(cx + 15, cloud.y - 5, 25 * cloud.scale, 0, Math.PI * 2);
        ctx.arc(cx + 35, cloud.y, 18 * cloud.scale, 0, Math.PI * 2);
        ctx.fill();
    });

    // 3. Montañas Distantes (Capa Parallax Media)
    ctx.fillStyle = '#161633';
    ctx.beginPath();
    let mx1 = -environment.mountainScroll;
    ctx.moveTo(mx1, 240); ctx.lineTo(mx1 + 150, 140); ctx.lineTo(mx1 + 350, 240);
    let mx2 = mx1 + 400;
    ctx.lineTo(mx2, 240); ctx.lineTo(mx2 + 200, 110); ctx.lineTo(mx2 + 450, 240);
    // Repetición del ciclo de montañas para loop infinito
    let mx3 = mx1 + 800;
    ctx.lineTo(mx3, 240); ctx.lineTo(mx3 + 150, 140); ctx.lineTo(mx3 + 350, 240);
    ctx.fill();

    // 4. Edificios de la Ciudad Silueta (Capa Parallax Rápida)
    ctx.fillStyle = '#0b0b1a';
    environment.buildings.forEach((b, idx) => {
        let bx = (b.x - environment.cityScroll + canvas.width * 2) % (canvas.width + 100) - 50;
        ctx.fillRect(bx, 240 - b.h, b.w, b.h);
        
        // Ventanitas encendidas decorativas
        if (b.windows) {
            ctx.fillStyle = 'rgba(255, 235, 59, 0.15)';
            ctx.fillRect(bx + 10, 250 - b.h, 8, 8);
            ctx.fillRect(bx + 25, 250 - b.h, 8, 8);
            ctx.fillRect(bx + 10, 270 - b.h, 8, 8);
            ctx.fillStyle = '#0b0b1a'; // Restaurar color
        }
    });

    // Decoración de Tráfico Lejano en sentido contrario
    environment.backgroundTraffic.forEach(tCar => {
        ctx.fillStyle = tCar.color;
        ctx.fillRect(tCar.x, tCar.y, 12, 6);
        // Efecto de faros amarillos
        ctx.fillStyle = 'rgba(255, 234, 0, 0.4)';
        ctx.fillRect(tCar.x - 10, tCar.y, 10, 6);
    });

    // 5. La Autopista Principal (Primer Plano)
    ctx.fillStyle = '#1c1c24';
    ctx.fillRect(0, 240, canvas.width, 160);

    // Separadores / Líneas de seguridad
    ctx.fillStyle = '#3a3a4a';
    ctx.fillRect(0, 240, canvas.width, 4);
    ctx.fillRect(0, 396, canvas.width, 4);

    // Línea intermedia discontinua que simula el asfalto corriendo
    ctx.fillStyle = '#ffea00';
    let lineInterval = 60;
    let lineScroll = (environment.cityScroll * 1.5) % lineInterval;
    for (let lx = -lineInterval; lx < canvas.width + lineInterval; lx += lineInterval) {
        ctx.fillRect(lx - lineScroll, 315, 35, 4);
    }

    // Dibujar competidores
    drawSideCar(player.x, player.y, player.color, "TÚ (PLAYER)", player.wheelAngle);
    drawSideCar(rival.x, rival.y, rival.color, "RIVAL", rival.wheelAngle);
}

function drawSideCar(x, y, color, label, wheelAngle) {
    ctx.save();
    // Chasis sombra baja
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(x - 5, y + 22, 75, 5);

    // Alerón de carreras
    ctx.fillStyle = '#090912';
    ctx.fillRect(x - 10, y + 4, 6, 12);
    ctx.fillRect(x - 15, y, 14, 4);

    // Cuerpo aerodinámico
    ctx.fillStyle = color;
    ctx.fillRect(x, y + 6, 68, 16);
    ctx.fillRect(x + 18, y, 32, 10);

    // Cristales tintados
    ctx.fillStyle = '#040408';
    ctx.fillRect(x + 32, y + 2, 14, 6);

    // Dibujar llantas
    drawWheel(x + 16, y + 22, wheelAngle);
    drawWheel(x + 52, y + 22, wheelAngle);

    // Texto de velocidad o nombre
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px Orbitron';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + 34, y - 12);
    ctx.restore();
}

function drawWheel(wx, wy, angle) {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(angle);
    ctx.fillStyle = '#121214';
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    
    // Rines de la rueda
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, 0); ctx.lineTo(6, 0);
    ctx.moveTo(0, -6); ctx.lineTo(0, 6);
    ctx.stroke();
    ctx.restore();
}

function endLevel() {
    gameRunning = false;
    const screen = document.getElementById('game-over-screen');
    const title = document.getElementById('game-over-title');
    const msg = document.getElementById('game-over-msg');
    const nextBtn = document.getElementById('next-level-btn');

    screen.style.display = 'flex';

    if (player.x > rival.x) {
        title.innerText = "¡NIVEL COMPLETADO!";
        title.style.color = "#00f0ff";
        msg.innerText = `¡Excelente resolución! Dominaste el ejercicio del nivel ${currentLevel}.`;
        nextBtn.style.display = (currentLevel < 3) ? 'inline-block' : 'none';
    } else {
        title.innerText = "¡NIVEL FALLIDO!";
        title.style.color = "#ff007f";
        msg.innerText = "Error en los datos de la fórmula. Tu rival tomó la delantera.";
        nextBtn.style.display = 'none';
    }
}

function nextLevel() {
    if (currentLevel < 3) startLevel(currentLevel + 1);
}

function showLevelMenu() {
    gameRunning = false;
    document.getElementById('game-over-screen').style.display = 'none';
    document.getElementById('trivia-overlay').classList.remove('active');
    document.getElementById('level-screen').style.display = 'flex';
    buildLevelMenu();
}