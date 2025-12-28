// NEON HUNTER - 3D FPS Game
// Using Three.js for 3D rendering

// Game State
const gameState = {
    isPlaying: false,
    isPaused: false,
    health: 100,
    maxHealth: 100,
    ammo: 30,
    maxAmmo: 30,
    reserve: 120,
    score: 0,
    wave: 1,
    kills: 0,
    enemiesPerWave: 5,
    isReloading: false,
    lastShot: 0,
    fireRate: 100, // ms between shots
};

// Three.js Setup
let scene, camera, renderer;
let enemies = [];
let bullets = [];
let particles = [];
let obstacles = []; // pillars and boxes only (not walls)

// Player
const player = {
    height: 1.8,
    speed: 0.15,
    turnSpeed: 0.002,
    position: new THREE.Vector3(0, 1.8, 0),
    velocity: new THREE.Vector3(0, 0, 0),
    rotation: { x: 0, y: 0 },
};

// Controls
const keys = {
    w: false,
    a: false,
    s: false,
    d: false,
    shift: false,
};

let isPointerLocked = false;

// DOM Elements
const loadingScreen = document.getElementById('loading');
const startScreen = document.getElementById('start-screen');
const startBtn = document.getElementById('start-btn');
const gameContainer = document.getElementById('game-container');
const crosshair = document.getElementById('crosshair');
const hud = document.getElementById('hud');
const healthFill = document.getElementById('health-fill');
const healthText = document.getElementById('health-text');
const ammoCurrent = document.getElementById('ammo-current');
const ammoReserve = document.getElementById('ammo-reserve');
const scoreValue = document.getElementById('score-value');
const waveValue = document.getElementById('wave-value');
const killFeed = document.getElementById('kill-feed');
const hitEffect = document.getElementById('hit-effect');
const muzzleFlash = document.getElementById('muzzle-flash');
const gameoverScreen = document.getElementById('gameover-screen');
const finalScore = document.getElementById('final-score');
const restartBtn = document.getElementById('restart-btn');

// Initialize Game
function init() {
    // Scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a1a);
    scene.fog = new THREE.Fog(0x0a0a1a, 10, 80);

    // Camera
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.copy(player.position);

    // Renderer
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    gameContainer.appendChild(renderer.domElement);

    // Lighting
    createLighting();

    // Environment
    createEnvironment();

    // Events
    setupEvents();

    // Hide loading, show start
    loadingScreen.classList.add('hidden');
    startScreen.classList.remove('hidden');

    // Start render loop
    animate();
}

function createLighting() {
    // Ambient light
    const ambientLight = new THREE.AmbientLight(0x111122, 0.5);
    scene.add(ambientLight);

    // Main directional light
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.3);
    dirLight.position.set(50, 50, 50);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    scene.add(dirLight);

    // Colored point lights for atmosphere
    const colors = [0x00ffff, 0xff00ff, 0xff3366, 0x00ff66];
    for (let i = 0; i < 8; i++) {
        const pointLight = new THREE.PointLight(colors[i % colors.length], 2, 30);
        const angle = (i / 8) * Math.PI * 2;
        pointLight.position.set(Math.cos(angle) * 25, 5, Math.sin(angle) * 25);
        scene.add(pointLight);
    }
}

function createEnvironment() {
    // Ground
    const groundGeometry = new THREE.PlaneGeometry(100, 100, 50, 50);
    const groundMaterial = new THREE.MeshStandardMaterial({
        color: 0x111122,
        roughness: 0.8,
        metalness: 0.2,
    });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Grid lines on ground
    const gridHelper = new THREE.GridHelper(100, 50, 0x00ffff, 0x003333);
    gridHelper.position.y = 0.01;
    scene.add(gridHelper);

    // Walls
    createWalls();

    // Pillars and obstacles
    createObstacles();

    // Decorative elements
    createDecorations();
}

function createWalls() {
    const wallMaterial = new THREE.MeshStandardMaterial({
        color: 0x1a1a2e,
        roughness: 0.5,
        metalness: 0.5,
    });

    const wallHeight = 8;
    const wallThickness = 1;
    const arenaSize = 45;

    // North wall
    const northWall = new THREE.Mesh(
        new THREE.BoxGeometry(arenaSize * 2, wallHeight, wallThickness),
        wallMaterial
    );
    northWall.position.set(0, wallHeight / 2, -arenaSize);
    northWall.castShadow = true;
    northWall.receiveShadow = true;
    scene.add(northWall);
    // Walls not added to obstacles - handled by boundary check

    // South wall
    const southWall = northWall.clone();
    southWall.position.z = arenaSize;
    scene.add(southWall);

    // East wall
    const eastWall = new THREE.Mesh(
        new THREE.BoxGeometry(wallThickness, wallHeight, arenaSize * 2),
        wallMaterial
    );
    eastWall.position.set(arenaSize, wallHeight / 2, 0);
    eastWall.castShadow = true;
    eastWall.receiveShadow = true;
    scene.add(eastWall);

    // West wall
    const westWall = eastWall.clone();
    westWall.position.x = -arenaSize;
    scene.add(westWall);
}

function createObstacles() {
    const pillarMaterial = new THREE.MeshStandardMaterial({
        color: 0x2a2a4e,
        roughness: 0.3,
        metalness: 0.7,
        emissive: 0x110022,
    });

    // Create pillars in grid pattern
    const positions = [
        [-20, -20], [-20, 0], [-20, 20],
        [0, -20], [0, 20],
        [20, -20], [20, 0], [20, 20]
    ];

    positions.forEach(([x, z]) => {
        const pillar = new THREE.Mesh(
            new THREE.CylinderGeometry(1.5, 1.5, 6, 8),
            pillarMaterial
        );
        pillar.position.set(x, 3, z);
        pillar.castShadow = true;
        pillar.receiveShadow = true;
        scene.add(pillar);
        obstacles.push(pillar);

        // Neon ring on pillar
        const ringGeometry = new THREE.TorusGeometry(1.6, 0.05, 8, 32);
        const ringMaterial = new THREE.MeshBasicMaterial({ color: 0x00ffff });
        const ring = new THREE.Mesh(ringGeometry, ringMaterial);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(x, 5.5, z);
        scene.add(ring);
    });

    // Create cover boxes
    const boxMaterial = new THREE.MeshStandardMaterial({
        color: 0x333355,
        roughness: 0.5,
        metalness: 0.5,
    });

    const boxPositions = [
        [-10, -10], [10, -10], [-10, 10], [10, 10],
        [-30, -30], [30, -30], [-30, 30], [30, 30]
    ];

    boxPositions.forEach(([x, z]) => {
        const box = new THREE.Mesh(
            new THREE.BoxGeometry(3, 2, 3),
            boxMaterial
        );
        box.position.set(x, 1, z);
        box.castShadow = true;
        box.receiveShadow = true;
        scene.add(box);
        obstacles.push(box);
    });
}

function createDecorations() {
    // Floating neon cubes
    for (let i = 0; i < 20; i++) {
        const size = 0.2 + Math.random() * 0.3;
        const geometry = new THREE.BoxGeometry(size, size, size);
        const hue = Math.random();
        const color = new THREE.Color().setHSL(hue, 1, 0.5);
        const material = new THREE.MeshBasicMaterial({ color });

        const cube = new THREE.Mesh(geometry, material);
        cube.position.set(
            (Math.random() - 0.5) * 80,
            3 + Math.random() * 10,
            (Math.random() - 0.5) * 80
        );
        cube.userData = {
            floatSpeed: 0.5 + Math.random(),
            floatOffset: Math.random() * Math.PI * 2,
            rotSpeed: 0.01 + Math.random() * 0.02,
        };
        scene.add(cube);
        particles.push(cube);
    }
}

function setupEvents() {
    // Start button
    startBtn.addEventListener('click', startGame);
    restartBtn.addEventListener('click', restartGame);

    // Pointer lock
    gameContainer.addEventListener('click', () => {
        if (gameState.isPlaying && !gameState.isPaused) {
            gameContainer.requestPointerLock();
        }
    });

    document.addEventListener('pointerlockchange', () => {
        isPointerLocked = document.pointerLockElement === gameContainer;
        if (!isPointerLocked && gameState.isPlaying) {
            // Pause when pointer unlocked
        }
    });

    // Mouse movement
    document.addEventListener('mousemove', (e) => {
        if (isPointerLocked && gameState.isPlaying) {
            player.rotation.y -= e.movementX * player.turnSpeed;
            player.rotation.x -= e.movementY * player.turnSpeed;
            player.rotation.x = Math.max(-Math.PI / 2 + 0.1, Math.min(Math.PI / 2 - 0.1, player.rotation.x));
        }
    });

    // Shooting
    document.addEventListener('mousedown', (e) => {
        if (e.button === 0 && isPointerLocked && gameState.isPlaying) {
            shoot();
        }
    });

    // Keyboard
    document.addEventListener('keydown', (e) => {
        const key = e.key.toLowerCase();
        if (keys.hasOwnProperty(key)) {
            keys[key] = true;
        }
        if (key === 'r' && gameState.isPlaying) {
            reload();
        }
        if (key === 'escape' && gameState.isPlaying) {
            document.exitPointerLock();
        }
    });

    document.addEventListener('keyup', (e) => {
        const key = e.key.toLowerCase();
        if (keys.hasOwnProperty(key)) {
            keys[key] = false;
        }
    });

    // Window resize
    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
}

function startGame() {
    gameState.isPlaying = true;
    startScreen.classList.add('hidden');
    crosshair.classList.remove('hidden');
    hud.classList.remove('hidden');
    gameContainer.requestPointerLock();

    // Spawn initial enemies
    spawnWave();
}

function restartGame() {
    // Reset state
    gameState.health = 100;
    gameState.ammo = 30;
    gameState.reserve = 120;
    gameState.score = 0;
    gameState.wave = 1;
    gameState.kills = 0;
    gameState.isReloading = false;
    gameState.isPaused = false;

    // Reset player position
    player.position.set(0, 1.8, 0);
    player.rotation.x = 0;
    player.rotation.y = 0;

    // Clear enemies
    enemies.forEach(e => scene.remove(e.mesh));
    enemies = [];

    // Update HUD
    updateHUD();

    // Hide game over, show game
    gameoverScreen.style.display = 'none';
    crosshair.classList.remove('hidden');
    hud.classList.remove('hidden');

    gameState.isPlaying = true;
    gameContainer.requestPointerLock();

    spawnWave();
}

function gameOver() {
    gameState.isPlaying = false;
    document.exitPointerLock();

    crosshair.classList.add('hidden');
    hud.classList.add('hidden');

    finalScore.textContent = gameState.score;
    gameoverScreen.style.display = 'flex';
}

function shoot() {
    if (gameState.isReloading) return;
    if (gameState.ammo <= 0) {
        reload();
        return;
    }

    const now = Date.now();
    if (now - gameState.lastShot < gameState.fireRate) return;
    gameState.lastShot = now;

    gameState.ammo--;
    updateHUD();

    // Muzzle flash effect
    muzzleFlash.classList.add('active');
    setTimeout(() => muzzleFlash.classList.remove('active'), 50);

    // Raycast for hit detection
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);

    // Check enemy hits
    const enemyMeshes = enemies.map(e => e.mesh);
    const hits = raycaster.intersectObjects(enemyMeshes, true);

    if (hits.length > 0) {
        const hit = hits[0];
        const enemy = enemies.find(e => e.mesh === hit.object || e.mesh.children.includes(hit.object));
        if (enemy) {
            damageEnemy(enemy, 25);
            createHitParticle(hit.point);
        }
    }

    // Create bullet trail
    createBulletTrail(raycaster.ray);
}

function reload() {
    if (gameState.isReloading || gameState.reserve <= 0 || gameState.ammo === gameState.maxAmmo) return;

    gameState.isReloading = true;

    setTimeout(() => {
        const needed = gameState.maxAmmo - gameState.ammo;
        const reload = Math.min(needed, gameState.reserve);
        gameState.ammo += reload;
        gameState.reserve -= reload;
        gameState.isReloading = false;
        updateHUD();
    }, 1500);
}

function createBulletTrail(ray) {
    const geometry = new THREE.BufferGeometry();
    const start = ray.origin.clone();
    const end = ray.origin.clone().add(ray.direction.clone().multiplyScalar(100));

    geometry.setFromPoints([start, end]);

    const material = new THREE.LineBasicMaterial({
        color: 0xffff00,
        transparent: true,
        opacity: 0.8,
    });

    const line = new THREE.Line(geometry, material);
    scene.add(line);

    setTimeout(() => scene.remove(line), 50);
}

function createHitParticle(position) {
    const particleCount = 10;

    for (let i = 0; i < particleCount; i++) {
        const geometry = new THREE.SphereGeometry(0.05, 4, 4);
        const material = new THREE.MeshBasicMaterial({
            color: 0xffff00,
            transparent: true,
        });
        const particle = new THREE.Mesh(geometry, material);
        particle.position.copy(position);

        particle.userData = {
            velocity: new THREE.Vector3(
                (Math.random() - 0.5) * 0.3,
                (Math.random() - 0.5) * 0.3,
                (Math.random() - 0.5) * 0.3
            ),
            life: 1,
        };

        scene.add(particle);
        bullets.push(particle);
    }
}

function spawnWave() {
    const count = gameState.enemiesPerWave + (gameState.wave - 1) * 2;

    for (let i = 0; i < count; i++) {
        setTimeout(() => spawnEnemy(), i * 500);
    }

    addKillMessage(`Wave ${gameState.wave} - ${count} enemies incoming!`);
}

function spawnEnemy() {
    // Enemy group (r128 doesn't have CapsuleGeometry)
    const enemyGroup = new THREE.Group();

    // Body - cylinder
    const bodyGeometry = new THREE.CylinderGeometry(0.4, 0.4, 1.4, 8);
    const bodyMaterial = new THREE.MeshStandardMaterial({
        color: 0xff0066,
        emissive: 0x330011,
        roughness: 0.5,
        metalness: 0.5,
    });
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    body.position.y = 0;
    enemyGroup.add(body);

    // Head - sphere
    const headGeometry = new THREE.SphereGeometry(0.45, 8, 8);
    const head = new THREE.Mesh(headGeometry, bodyMaterial);
    head.position.y = 0.9;
    enemyGroup.add(head);

    // Eyes
    const eyeGeometry = new THREE.SphereGeometry(0.1, 8, 8);
    const eyeMaterial = new THREE.MeshBasicMaterial({ color: 0x00ffff });

    const leftEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    leftEye.position.set(-0.15, 0.9, 0.4);
    enemyGroup.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    rightEye.position.set(0.15, 0.9, 0.4);
    enemyGroup.add(rightEye);

    // Spawn position
    const angle = Math.random() * Math.PI * 2;
    const distance = 25 + Math.random() * 15;
    enemyGroup.position.set(
        Math.cos(angle) * distance,
        1,
        Math.sin(angle) * distance
    );

    enemyGroup.castShadow = true;
    scene.add(enemyGroup);

    enemies.push({
        mesh: enemyGroup,
        health: 50 + gameState.wave * 10,
        maxHealth: 50 + gameState.wave * 10,
        speed: 0.03 + gameState.wave * 0.005,
        damage: 10,
        lastAttack: 0,
        attackRate: 1000,
        bodyMaterial: bodyMaterial, // Store for flash effect
    });
}

function damageEnemy(enemy, damage) {
    enemy.health -= damage;

    // Flash effect using stored material
    if (enemy.bodyMaterial) {
        enemy.bodyMaterial.emissive.setHex(0xffffff);
        setTimeout(() => {
            if (enemy.bodyMaterial) {
                enemy.bodyMaterial.emissive.setHex(0x330011);
            }
        }, 100);
    }

    if (enemy.health <= 0) {
        killEnemy(enemy);
    }
}

function killEnemy(enemy) {
    scene.remove(enemy.mesh);
    enemies = enemies.filter(e => e !== enemy);

    gameState.kills++;
    gameState.score += 100 * gameState.wave;
    updateHUD();

    addKillMessage(`Enemy eliminated! +${100 * gameState.wave} points`);

    // Create explosion particles
    createExplosion(enemy.mesh.position);

    // Check wave complete
    if (enemies.length === 0) {
        gameState.wave++;
        updateHUD();
        setTimeout(() => spawnWave(), 2000);
    }
}

function createExplosion(position) {
    const particleCount = 20;

    for (let i = 0; i < particleCount; i++) {
        const size = 0.1 + Math.random() * 0.2;
        const geometry = new THREE.BoxGeometry(size, size, size);
        const hue = Math.random() * 0.1; // Red to orange
        const material = new THREE.MeshBasicMaterial({
            color: new THREE.Color().setHSL(hue, 1, 0.5),
            transparent: true,
        });
        const particle = new THREE.Mesh(geometry, material);
        particle.position.copy(position);

        particle.userData = {
            velocity: new THREE.Vector3(
                (Math.random() - 0.5) * 0.5,
                Math.random() * 0.5,
                (Math.random() - 0.5) * 0.5
            ),
            life: 1,
            rotSpeed: (Math.random() - 0.5) * 0.2,
        };

        scene.add(particle);
        bullets.push(particle);
    }
}

function damagePlayer(damage) {
    gameState.health -= damage;
    updateHUD();

    // Hit effect
    hitEffect.classList.add('active');
    setTimeout(() => hitEffect.classList.remove('active'), 200);

    if (gameState.health <= 0) {
        gameOver();
    }
}

function updateHUD() {
    healthFill.style.width = `${(gameState.health / gameState.maxHealth) * 100}%`;
    healthText.textContent = Math.max(0, gameState.health);
    ammoCurrent.textContent = gameState.ammo;
    ammoReserve.textContent = gameState.reserve;
    scoreValue.textContent = gameState.score;
    waveValue.textContent = gameState.wave;
}

function addKillMessage(text) {
    const msg = document.createElement('div');
    msg.className = 'kill-message';
    msg.textContent = text;
    killFeed.appendChild(msg);

    setTimeout(() => msg.remove(), 3000);
}

function updatePlayer() {
    if (!gameState.isPlaying || !isPointerLocked) return;

    // Calculate movement direction
    const moveDirection = new THREE.Vector3();

    if (keys.w) moveDirection.z -= 1;
    if (keys.s) moveDirection.z += 1;
    if (keys.a) moveDirection.x -= 1;
    if (keys.d) moveDirection.x += 1;

    moveDirection.normalize();

    // Apply rotation
    const speed = keys.shift ? player.speed * 1.5 : player.speed;
    moveDirection.applyAxisAngle(new THREE.Vector3(0, 1, 0), player.rotation.y);
    moveDirection.multiplyScalar(speed);

    // Update position with collision check
    const newPosition = player.position.clone().add(moveDirection);

    // Simple boundary check
    newPosition.x = Math.max(-43, Math.min(43, newPosition.x));
    newPosition.z = Math.max(-43, Math.min(43, newPosition.z));

    // Pillar collision
    let canMove = true;
    obstacles.forEach(obstacle => {
        const obstaclePos = obstacle.position.clone();
        obstaclePos.y = newPosition.y;
        if (newPosition.distanceTo(obstaclePos) < 2.5) {
            canMove = false;
        }
    });

    if (canMove) {
        player.position.copy(newPosition);
    }

    // Update camera
    camera.position.copy(player.position);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = player.rotation.y;
    camera.rotation.x = player.rotation.x;
}

function updateEnemies() {
    const now = Date.now();

    enemies.forEach(enemy => {
        // Move towards player
        const direction = new THREE.Vector3();
        direction.subVectors(player.position, enemy.mesh.position);
        direction.y = 0;
        direction.normalize();

        enemy.mesh.position.add(direction.multiplyScalar(enemy.speed));

        // Face player
        enemy.mesh.lookAt(player.position.x, enemy.mesh.position.y, player.position.z);

        // Attack if close
        const distance = enemy.mesh.position.distanceTo(player.position);
        if (distance < 2 && now - enemy.lastAttack > enemy.attackRate) {
            enemy.lastAttack = now;
            damagePlayer(enemy.damage);
        }
    });
}

function updateParticles() {
    // Update bullets/particles
    bullets = bullets.filter(particle => {
        particle.userData.life -= 0.02;
        particle.position.add(particle.userData.velocity);
        particle.userData.velocity.y -= 0.01; // Gravity

        if (particle.userData.rotSpeed) {
            particle.rotation.x += particle.userData.rotSpeed;
            particle.rotation.y += particle.userData.rotSpeed;
        }

        particle.material.opacity = particle.userData.life;

        if (particle.userData.life <= 0) {
            scene.remove(particle);
            return false;
        }
        return true;
    });

    // Update floating decorations
    const time = Date.now() * 0.001;
    particles.forEach(cube => {
        cube.position.y += Math.sin(time * cube.userData.floatSpeed + cube.userData.floatOffset) * 0.01;
        cube.rotation.x += cube.userData.rotSpeed;
        cube.rotation.y += cube.userData.rotSpeed;
    });
}

function animate() {
    requestAnimationFrame(animate);

    if (gameState.isPlaying) {
        updatePlayer();
        updateEnemies();
        updateParticles();
    }

    renderer.render(scene, camera);
}

// Start initialization
init();
