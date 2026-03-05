/**
 * 爆打邪恶的A股
 * Core Game Engine
 */

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

// Game State
let GAME_STATE = 'START'; // START, PLAYING, LEVEL_UP, GAME_OVER
let player = null, enemies = [], gems = [], projectiles = [], specialAttacks = [];
let killCount = 0;
let level = 1;
let xp = 0;
let xpToNextLevel = 100;
let timeElapsed = 0; // seconds
let frameCount = 0;
let spawnTimer = 0;
let lastTime = 0;
const assets = {
    player: new Image(),
    monster1: new Image(),
    monster2: new Image(),
    boss1: new Image(),
    boss2: new Image(),
    boss: new Image(), // Keeping original for fallback maybe
    map: new Image(),
    exp: new Image(),
    bullet: new Image(),
    laser: new Image(),
    orbital: new Image(),
    walking: [new Image(), new Image(), new Image(), new Image()],
    characters: {}
};

const CHARACTER_LIST = [
    {
        id: 'sun',
        name: '朦胧的太阳',
        src: './assets/characters/sun.png',
        introSrc: './assets/characters/role06.png',
        headshot: './assets/characters/role_06.png',
        desc: '自带暖阳，照亮熊市',
        walking: [
            './assets/characters/sun_anim/walking01.png',
            './assets/characters/sun_anim/walking02.png',
            './assets/characters/sun_anim/walking03.png'
        ]
    },
    {
        id: 'huihui',
        name: '灰灰',
        src: './assets/characters/huihui.png',
        introSrc: './assets/characters/role02.png',
        headshot: './assets/characters/role_02.png',
        desc: '灰色轨迹，捉摸不透',
        walking: [
            './assets/characters/huihui_anim/walking01.png',
            './assets/characters/huihui_anim/walking03.png'
        ]
    },
    {
        id: 'axi',
        name: '阿熙',
        src: './assets/characters/axi.png',
        introSrc: './assets/characters/role04.png',
        headshot: './assets/characters/role_04.png',
        desc: '熙熙攘攘，皆为利往',
        walking: [
            './assets/characters/axi_anim/walking01.png',
            './assets/characters/axi_anim/walking02.png'
        ]
    },
    {
        id: 'shuangchen',
        name: '霜晨',
        src: './assets/characters/shuangchen.png',
        introSrc: './assets/characters/role05.png',
        headshot: './assets/characters/role_05.png',
        desc: '晨霜未干，利空已散',
        walking: [
            './assets/characters/shuangchen_anim/walking03.png',
            './assets/characters/shuangchen_anim/walking01.png',
            './assets/characters/shuangchen_anim/walking02.png',
            './assets/characters/shuangchen_anim/walking04.png'
        ]
    },
    {
        id: 'susu',
        name: 'susu',
        src: './assets/characters/susu.png',
        introSrc: './assets/characters/role03.png',
        headshot: './assets/characters/role_03.png',
        desc: '素面朝天，稳健如钟',
        walking: [
            './assets/characters/susu.png',
            './assets/characters/susu_anim/walking02.png',
            './assets/characters/susu_anim/walking03.png',
            './assets/characters/susu_anim/walking01.png'
        ]
    },
    { id: 'liaoliao', name: '了了子', src: './assets/characters/liaoliao.png', introSrc: './assets/characters/role01.png', headshot: './assets/characters/role_01.png', desc: '初始英雄，星辉守护' }
];

let selectedCharacter = CHARACTER_LIST[0];


console.log("游戏核心引擎已就绪");


assets.player.src = './了了子.png';
assets.monster1.src = './assets/monster1.png';
assets.monster2.src = './assets/monster2.png';
assets.boss1.src = './assets/boss01.png';
assets.boss2.src = './assets/boss02.png';
assets.boss.src = './assets/boss02.png'; // Default boss image is 02 now
assets.map.src = './assets/map.png';
assets.exp.src = './assets/exp.png';
assets.bullet.src = './assets/attack03.png';
assets.laser.src = './assets/attack01.png';
assets.orbital.src = './assets/attack02.png';
assets.walking[0].src = './assets/walking1.png';
assets.walking[1].src = './assets/walking2.png';
assets.walking[2].src = './assets/walking3.png';
assets.walking[3].src = './assets/walking4.png';

// Load character sprites
CHARACTER_LIST.forEach(char => {
    const img = new Image();
    img.src = char.src;
    assets.characters[char.id] = { main: img };

    // Character specific animations
    if (char.walking) {
        assets.characters[char.id].walking = char.walking.map(path => {
            const wImg = new Image();
            wImg.src = path;
            return wImg;
        });
    }
});

let assetsLoaded = 0;
const totalAssets = Object.keys(assets).length;
Object.values(assets).forEach(item => {
    if (Array.isArray(item)) {
        item.forEach(img => {
            img.onload = () => assetsLoaded++;
            img.onerror = () => { console.warn("Animation frame failed:", img.src); assetsLoaded++; };
        });
    } else if (item instanceof Image) {
        item.onload = () => assetsLoaded++;
        item.onerror = () => { console.warn("Asset failed:", item.src); assetsLoaded++; };
    } else if (typeof item === 'object') {
        // Handle characters object
        Object.values(item).forEach(img => {
            img.onload = () => assetsLoaded++;
            img.onerror = () => { console.warn("Character asset failed:", img.src); assetsLoaded++; };
        });
    }
});

// Configuration
const CONFIG = {
    PLAYER_SPEED: 2.7, // Reduced to 60% of 4.5
    SPAWN_RATE: 100, // frames between spawns, decreases over time
    MAX_ENEMIES: 150,
};

// --- Classes ---

class Player {
    constructor() {
        this.x = canvas.width / 2;
        this.y = canvas.height / 2;
        this.width = 130;
        this.height = 230;
        this.hp = 100;
        this.maxHp = 100;
        this.size = 64; // Collison size might want to stay reasonable? Let's use 64 for collision logic roughly.
        // Actually let's just use width/2 for hit circle if needed.
        this.weapons = {
            basic: { level: 1, lastFire: 0, cooldown: 600 }, // ms
            orbit: { level: 0, count: 2, angle: 0, radius: 100, damage: 15 },
            laser: { level: 0, lastFire: 0, cooldown: 3000, duration: 1000 },
            burst: { level: 0, lastFire: 0, cooldown: 2000, radius: 150, damage: 40 }
        };
        this.keys = {};
        this.dir = { x: 0, y: 0 };
        this.facingRight = true;
        this.isMoving = false;
        this.animFrame = 0;
        this.animTimer = 0;
        this.animSpeed = 150; // ms per frame
    }

    update(dt) {
        // Movement
        this.dir.x = 0;
        this.dir.y = 0;
        if (this.keys['w'] || this.keys['ArrowUp']) this.dir.y = -1;
        if (this.keys['s'] || this.keys['ArrowDown']) this.dir.y = 1;
        if (this.keys['a'] || this.keys['ArrowLeft']) {
            this.dir.x = -1;
            this.facingRight = false;
        }
        if (this.keys['d'] || this.keys['ArrowRight']) {
            this.dir.x = 1;
            this.facingRight = true;
        }

        // Normalize
        if (this.dir.x !== 0 && this.dir.y !== 0) {
            const mag = Math.sqrt(this.dir.x * this.dir.x + this.dir.y * this.dir.y);
            this.dir.x /= mag;
            this.dir.y /= mag;
        }

        this.x += this.dir.x * CONFIG.PLAYER_SPEED;
        this.y += this.dir.y * CONFIG.PLAYER_SPEED;

        // Update animation state
        this.isMoving = (this.dir.x !== 0 || this.dir.y !== 0);
        if (this.isMoving) {
            this.animTimer += dt;
            if (this.animTimer > this.animSpeed) {
                this.animFrame = (this.animFrame + 1) % 4;
                this.animTimer = 0;
            }
        } else {
            this.animFrame = 0;
        }

        // Constraint to world (let's keep simple view for now)
        this.x = Math.max(0, Math.min(canvas.width, this.x));
        this.y = Math.max(0, Math.min(canvas.height, this.y));

        // Auto Fire Basic
        const now = Date.now();
        if (now - this.weapons.basic.lastFire > this.weapons.basic.cooldown) {
            this.fireBasic();
            this.weapons.basic.lastFire = now;
        }

        // Handle Specials
        if (this.weapons.orbit.level > 0) {
            this.weapons.orbit.angle += 0.05;
        }

        if (this.weapons.laser.level > 0 && now - this.weapons.laser.lastFire > this.weapons.laser.cooldown) {
            this.fireLaser();
            this.weapons.laser.lastFire = now;
        }

        if (this.weapons.burst.level > 0 && now - this.weapons.burst.lastFire > this.weapons.burst.cooldown) {
            this.fireBurst();
            this.weapons.burst.lastFire = now;
        }
    }

    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);

        // Glow effect
        ctx.shadowBlur = 15;
        ctx.shadowColor = 'rgba(0, 229, 255, 0.5)';

        if (this.facingRight) {
            ctx.scale(-1, 1);
        }

        try {
            let currentImg;
            const animations = assets.characters[selectedCharacter.id];

            if (this.isMoving && animations && animations.walking) {
                // Character-specific animation
                const frame = this.animFrame % animations.walking.length;
                currentImg = animations.walking[frame];
            } else if (selectedCharacter.id === 'liaoliao' && this.isMoving) {
                // Legacy liaoliao animation
                currentImg = assets.walking[this.animFrame % 4];
            } else {
                // Idle or default
                currentImg = (animations && animations.main) || assets.player;
            }

            // Fallback check
            if (!currentImg || !currentImg.complete || currentImg.naturalWidth === 0) {
                currentImg = assets.player;
            }

            // Use strict 144x256 as requested
            const drawWidth = this.width;
            const drawHeight = this.height;

            ctx.drawImage(currentImg, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
        } catch (e) {
            ctx.fillStyle = 'cyan';
            ctx.fillRect(-20, -20, 40, 40);
        }
        ctx.restore();

        // Draw Orbitals
        if (this.weapons.orbit.level > 0) {
            for (let i = 0; i < this.weapons.orbit.count; i++) {
                const angle = this.weapons.orbit.angle + (i * (Math.PI * 2 / this.weapons.orbit.count));
                const ox = this.x + Math.cos(angle) * this.weapons.orbit.radius;
                const oy = this.y + Math.sin(angle) * this.weapons.orbit.radius;

                if (assets.orbital.complete && assets.orbital.naturalWidth !== 0) {
                    ctx.drawImage(assets.orbital, ox - 20, oy - 20, 40, 40);
                } else {
                    ctx.beginPath();
                    ctx.arc(ox, oy, 10, 0, Math.PI * 2);
                    ctx.fillStyle = '#b000ff';
                    ctx.shadowBlur = 10;
                    ctx.shadowColor = '#b000ff';
                    ctx.fill();
                    ctx.closePath();
                }

                // Check collision for orbitals here for simplicity
                enemies.forEach(enemy => {
                    const dist = Math.hypot(ox - enemy.x, oy - enemy.y);
                    if (dist < enemy.size) {
                        enemy.takeDamage(this.weapons.orbit.damage);
                    }
                });
            }
        }
    }

    fireBasic() {
        // Target nearest enemy
        let nearest = null;
        let minDist = Infinity;
        enemies.forEach(e => {
            const d = Math.hypot(e.x - this.x, e.y - this.y);
            if (d < minDist) {
                minDist = d;
                nearest = e;
            }
        });

        if (nearest) {
            const angle = Math.atan2(nearest.y - this.y, nearest.x - this.x);
            projectiles.push(new Projectile(this.x, this.y, angle, 10, 25));
        } else {
            // If no enemy, fire in facing direction
            const angle = this.facingRight ? 0 : Math.PI;
            projectiles.push(new Projectile(this.x, this.y, angle, 10, 25));
        }
    }

    fireLaser() {
        const duration = this.weapons.laser.duration;
        const damage = 2; // Damage per frame
        const angle = Math.random() * Math.PI * 2; // Random direction or nearest? Let's do nearest.

        let nearest = enemies[0];
        if (nearest) {
            const a = Math.atan2(nearest.y - this.y, nearest.x - this.x);
            specialAttacks.push({
                type: 'laser',
                x: this.x,
                y: this.y,
                angle: a,
                endTime: Date.now() + duration,
                damage: damage
            });
        }
    }

    fireBurst() {
        if (enemies.length === 0) return;
        const target = enemies[Math.floor(Math.random() * enemies.length)];
        specialAttacks.push({
            type: 'burst',
            x: target.x,
            y: target.y,
            radius: 0,
            maxRadius: this.weapons.burst.radius,
            damage: this.weapons.burst.damage,
            startTime: Date.now()
        });
    }

    takeDamage(amount) {
        this.hp -= amount;
        if (this.hp <= 0) {
            this.hp = 0;
            gameOver();
        }
        updateUI();
    }
}

class Projectile {
    constructor(x, y, angle, speed, damage) {
        this.x = x;
        this.y = y;
        this.angle = angle;
        this.speed = speed;
        this.damage = damage;
        this.width = 30; // Projectile width
        this.height = 30; // Projectile height
        this.active = true;
    }

    update() {
        this.x += Math.cos(this.angle) * this.speed;
        this.y += Math.sin(this.angle) * this.speed;

        if (this.x < 0 || this.x > canvas.width || this.y < 0 || this.y > canvas.height) {
            this.active = false;
        }

        // Collision
        enemies.forEach(enemy => {
            const dist = Math.hypot(this.x - enemy.x, this.y - enemy.y);
            if (dist < enemy.size && this.active) {
                enemy.takeDamage(this.damage);
                this.active = false;
            }
        });
    }

    draw() {
        if (assets.bullet.complete && assets.bullet.naturalWidth !== 0) {
            ctx.save();
            ctx.translate(this.x, this.y);
            ctx.rotate(this.angle);
            ctx.drawImage(assets.bullet, -this.width / 2, -this.height / 2, this.width, this.height);
            ctx.restore();
        } else {
            ctx.beginPath();
            ctx.arc(this.x, this.y, 5, 0, Math.PI * 2);
            ctx.fillStyle = '#00e5ff';
            ctx.fill();
            ctx.closePath();
        }
    }
}

class Enemy {
    constructor(type) {
        // Spawn edge of screen
        const side = Math.floor(Math.random() * 4);
        if (side === 0) { this.x = Math.random() * canvas.width; this.y = -50; }
        else if (side === 1) { this.x = canvas.width + 50; this.y = Math.random() * canvas.height; }
        else if (side === 2) { this.x = Math.random() * canvas.width; this.y = canvas.height + 50; }
        else { this.x = -50; this.y = Math.random() * canvas.height; }

        this.type = type;
        this.active = true;

        if (type === 'bat') {
            this.speed = 1.5; // 60% of 2.5
            this.hp = 40 + (level - 1) * 150;
            this.damage = 5;
            this.width = 88;
            this.height = 110;
            this.img = assets.monster1;
            this.xp = 10;
        } else if (type === 'golem') {
            this.speed = 0.6; // 60% of 1.0
            this.hp = 150 + (level - 1) * 150;
            this.damage = 15;
            this.width = 116;
            this.height = 86;
            this.img = assets.monster2;
            this.xp = 30;
        } else if (type === 'boss') {
            this.speed = 0.48; // 60% of 0.8
            // Boost health to 500% (10,000) and scale with game time
            const bossScale = Math.floor(timeElapsed / 60) || 1;
            this.hp = 10000 * bossScale;
            this.damage = 30 + (bossScale * 10);
            this.width = 142 * 2; // Keeping boss relatively bigger? 
            this.height = 114 * 2; // Or user might want exact. I'll stick to exact first.
            // Wait, let's use exact as user said "怪物的图片尺寸". I will use 142x114.
            this.width = 142;
            this.height = 114;
            this.img = assets.boss1;
            this.xp = 500 * bossScale;
            // BOSS ALWAYS SPAWNS ON THE RIGHT
            this.x = canvas.width + 100;
            this.y = Math.random() * (canvas.height - 200) + 100;
            this.intro = true;
            this.introX = canvas.width - 200; // Point where intro ends
        }
        this.maxHp = this.hp;
        this.size = Math.min(this.width, this.height); // For collision
    }

    update() {
        if (this.type === 'boss' && this.intro) {
            // Intro: slowly move into screen from right (Reduced to 60%)
            this.x -= 1.2;
            if (this.x <= this.introX) {
                this.intro = false;
                this.img = assets.boss2; // Change to combat state
            }
            return; // Don't chase player during intro glide
        }

        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.hypot(dx, dy);

        this.x += (dx / dist) * this.speed;
        this.y += (dy / dist) * this.speed;

        // Update facing direction (Mirrored)
        // If dx > 0 (moving right), we flip (since user said current orientations are wrong)
        this.facingRight = dx > 0;

        // Damage player
        if (dist < this.size / 2 + player.size / 2) {
            player.takeDamage(this.damage / 60); // damage per frame roughly
        }
    }

    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);

        // Flip based on mirrored orientation
        if (this.facingRight) {
            ctx.scale(-1, 1);
        }

        if (this.img && this.img.complete && this.img.naturalWidth !== 0) {
            ctx.drawImage(this.img, -this.width / 2, -this.height / 2, this.width, this.height);
        } else {
            ctx.fillStyle = this.type === 'boss' ? 'purple' : 'red';
            ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);
        }
        ctx.restore();

        // Dynamic health bar
        if (this.hp <= 0) return;

        if (this.type === 'boss' || this.hp < this.maxHp) {
            const isBoss = this.type === 'boss';
            const bWidth = isBoss ? 200 : 40;
            const bHeight = isBoss ? 10 : 4;
            const bY = this.y - this.height / 2 - (isBoss ? 28 : 12);

            // Background
            ctx.fillStyle = 'rgba(0,0,0,0.6)';
            ctx.fillRect(this.x - bWidth / 2, bY, bWidth, bHeight);

            // Fill
            const per = Math.max(0, this.hp / this.maxHp);
            ctx.fillStyle = isBoss ? '#FFD700' : '#FF416C';
            ctx.fillRect(this.x - bWidth / 2, bY, bWidth * per, bHeight);

            if (isBoss) {
                // Numeric Health Text
                ctx.fillStyle = '#FFFFFF';
                ctx.font = 'bold 16px Arial';
                ctx.textAlign = 'center';
                ctx.fillText(`${Math.ceil(this.hp)} / ${this.maxHp}`, this.x, bY - 10);

                // Border for BOSS
                ctx.strokeStyle = '#FFFFFF';
                ctx.lineWidth = 1;
                ctx.strokeRect(this.x - bWidth / 2, bY, bWidth, bHeight);
            }
        }
    }

    takeDamage(amount) {
        this.hp -= amount;
        if (this.hp <= 0 && this.active) {
            this.active = false;
            killCount++;
            gems.push(new Gem(this.x, this.y, this.xp));
            updateUI();
        }
    }
}

class Gem {
    constructor(x, y, value) {
        this.x = x;
        this.y = y;
        this.value = value;
        this.width = 60;
        this.height = 64;
        this.active = true;
    }

    update() {
        const dist = Math.hypot(player.x - this.x, player.y - this.y);
        if (dist < 150) {
            const dx = player.x - this.x;
            const dy = player.y - this.y;
            this.x += (dx / dist) * 8;
            this.y += (dy / dist) * 8;
        }

        if (dist < 20) {
            xp += this.value;
            this.active = false;
            if (xp >= xpToNextLevel) {
                levelUp();
            }
            updateUI();
        }
    }

    draw() {
        if (assets.exp.complete && assets.exp.naturalWidth !== 0) {
            ctx.drawImage(assets.exp, this.x - this.width / 2, this.y - this.height / 2, this.width, this.height);
        } else {
            // Fallback
            ctx.beginPath();
            ctx.arc(this.x, this.y, 4, 0, Math.PI * 2);
            ctx.fillStyle = '#00e5ff';
            ctx.fill();
            ctx.closePath();
        }
    }
}

// --- Game Logic ---

function resize() {
    canvas.width = 2340;
    canvas.height = 1080;
}

window.addEventListener('resize', resize);
resize();

function init() {
    player = new Player();
    enemies = [];
    gems = [];
    projectiles = [];
    specialAttacks = [];
    killCount = 0;
    level = 1;
    xp = 0;
    xpToNextLevel = 100;
    timeElapsed = 0;
    spawnTimer = 0;
    lastTime = performance.now();
    updateUI();
}

function update(time = performance.now()) {
    if (GAME_STATE !== 'PLAYING') return requestAnimationFrame(update);

    const dt = time - lastTime;
    lastTime = time;
    timeElapsed += dt / 1000;
    frameCount++;

    player.update(dt);

    // Spawning
    spawnTimer++;
    let currentSpawnRate = Math.max(10, CONFIG.SPAWN_RATE - Math.floor(timeElapsed / 10));
    if (spawnTimer > currentSpawnRate && enemies.length < CONFIG.MAX_ENEMIES) {
        const type = Math.random() > 0.8 ? 'golem' : 'bat';
        enemies.push(new Enemy(type));
        spawnTimer = 0;
    }

    // Spawning Boss every minute
    if (Math.floor(timeElapsed) % 60 === 0 && Math.floor(timeElapsed) > 0 && !enemies.some(e => e.type === 'boss')) {
        enemies.push(new Enemy('boss'));
    }

    // Update Entities
    enemies = enemies.filter(e => e.active);
    enemies.forEach(e => e.update());

    projectiles = projectiles.filter(p => p.active);
    projectiles.forEach(p => p.update());

    gems = gems.filter(g => g.active);
    gems.forEach(g => g.update());

    // Update Special Attacks
    specialAttacks = specialAttacks.filter(s => {
        if (s.type === 'laser') {
            if (Date.now() > s.endTime) return false;
            // Laser damage
            enemies.forEach(e => {
                // Simplified line check
                const distToLine = Math.abs((Math.tan(s.angle) * (e.x - player.x)) - (e.y - player.y)) / Math.sqrt(Math.pow(Math.tan(s.angle), 2) + 1);
                if (distToLine < 40) e.takeDamage(s.damage);
            });
            return true;
        }
        if (s.type === 'burst') {
            s.radius += 10;
            if (s.radius > s.maxRadius) {
                enemies.forEach(e => {
                    if (Math.hypot(e.x - s.x, e.y - s.y) < s.maxRadius) e.takeDamage(s.damage);
                });
                return false;
            }
            return true;
        }
        return true;
    });

    draw();
    requestAnimationFrame(update);
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw Map Background
    if (assets.map.complete && assets.map.naturalWidth !== 0) {
        ctx.drawImage(assets.map, 0, 0, canvas.width, canvas.height);
    } else {
        // Fallback: Star field
        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        for (let i = 0; i < 100; i++) {
            const x = (i * 137) % canvas.width;
            const y = (i * 153) % canvas.height;
            ctx.fillRect(x, y, 2, 2);
        }
    }

    gems.forEach(g => g.draw());
    enemies.forEach(e => e.draw());
    projectiles.forEach(p => p.draw());

    // Draw Specials
    specialAttacks.forEach(s => {
        if (s.type === 'laser') {
            if (assets.laser.complete && assets.laser.naturalWidth !== 0) {
                ctx.save();
                ctx.translate(player.x, player.y);
                ctx.rotate(s.angle);
                // Stretch the image to act as a long beam
                ctx.drawImage(assets.laser, 0, -30, 2000, 60);
                ctx.restore();
            } else {
                ctx.beginPath();
                ctx.moveTo(player.x, player.y);
                ctx.lineTo(player.x + Math.cos(s.angle) * 2000, player.y + Math.sin(s.angle) * 2000);
                ctx.strokeStyle = 'rgba(255, 0, 123, 0.5)';
                ctx.lineWidth = 20;
                ctx.stroke();
                ctx.closePath();
            }
        } else if (s.type === 'burst') {
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(176, 0, 255, 0.8)';
            ctx.lineWidth = 5;
            ctx.stroke();
            ctx.closePath();
        }
    });

    player.draw();
}

function updateUI() {
    if (!player) return;
    document.getElementById('level-val').innerText = level;
    document.getElementById('timer-val').innerText = formatTime(timeElapsed);
    document.getElementById('kill-val').innerText = killCount;
    document.getElementById('xp-bar-fill').style.width = `${(xp / xpToNextLevel) * 100}%`;
    document.getElementById('hp-bar-fill').style.width = `${(player.hp / player.maxHp) * 100}%`;
    document.getElementById('hp-text').innerText = `${Math.ceil(player.hp)} / ${player.maxHp}`;
}

function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function levelUp() {
    xp -= xpToNextLevel;
    level++;
    xpToNextLevel = Math.floor(xpToNextLevel * 1.2);
    GAME_STATE = 'LEVEL_UP';
    showLevelUpScreen();
}

function showLevelUpScreen() {
    const screen = document.getElementById('level-up-screen');
    const optionsCont = document.getElementById('upgrade-options');
    optionsCont.innerHTML = '';

    const possibleUpgrades = [
        { id: 'basic', title: '利好消息 (冷却-10%)', icon: '<img src="./assets/skill01.png">', action: () => player.weapons.basic.cooldown *= 0.9 },
        {
            id: 'orbit', title: '资金护盘 (解锁/增加轨道)', icon: '<img src="./assets/skill02.png">', action: () => {
                player.weapons.orbit.level++;
                player.weapons.orbit.count++;
            }
        },
        {
            id: 'laser', title: '暴力拉升 (解锁/冷却-15%)', icon: '<img src="./assets/skill04.png">', action: () => {
                player.weapons.laser.level++;
                if (player.weapons.laser.level > 1) player.weapons.laser.cooldown *= 0.85;
            }
        },
        {
            id: 'burst', title: '机构砸盘 (解锁/范围+20%)', icon: '<img src="./assets/skill05.png">', action: () => {
                player.weapons.burst.level++;
                if (player.weapons.burst.level > 1) player.weapons.burst.radius *= 1.2;
            }
        },
        {
            id: 'hp', title: '散户回血 (生命+30)', icon: '<img src="./assets/skill03.png">', action: () => {
                player.maxHp += 30;
                player.hp = player.maxHp;
            }
        }
    ];

    // Shuffle and pick 3
    const picked = possibleUpgrades.sort(() => 0.5 - Math.random()).slice(0, 3);

    picked.forEach(upg => {
        const div = document.createElement('div');
        div.className = 'upgrade-card';
        div.innerHTML = `
            <div class="upgrade-icon">${upg.icon}</div>
            <div class="upgrade-info">
                <div class="upgrade-title">${upg.title}</div>
            </div>
        `;
        div.onclick = () => {
            upg.action();
            resumeGame();
        };
        optionsCont.appendChild(div);
    });

    screen.classList.add('active');
}

function resumeGame() {
    document.getElementById('level-up-screen').classList.remove('active');
    GAME_STATE = 'PLAYING';
    lastTime = performance.now();
    // Clear keys to prevent character getting stuck in one direction
    if (player) player.keys = {};
    updateUI();
}

function gameOver() {
    GAME_STATE = 'GAME_OVER';
    document.getElementById('game-over-screen').classList.add('active');
    document.getElementById('final-level').innerText = level;
    document.getElementById('final-kills').innerText = killCount;
}

// --- UI Transitions ---

// --- UI Transitions ---
let currentCharIndex = 0;

function showCharSelect() {
    document.getElementById('start-screen').classList.remove('active');
    document.getElementById('char-select-screen').classList.add('active');
    setupCharCarousel();
}

function setupCharCarousel() {
    const thumbContainer = document.getElementById('char-thumbnails-container');
    thumbContainer.innerHTML = '';

    CHARACTER_LIST.forEach((char, index) => {
        const thumb = document.createElement('div');
        thumb.className = `char-thumb ${currentCharIndex === index ? 'active' : ''}`;

        // Use headshot resource for thumbnail
        const img = document.createElement('img');
        img.src = char.headshot;
        thumb.appendChild(img);

        thumb.onclick = () => {
            currentCharIndex = index;
            updateCarouselDisplay();
        };
        thumbContainer.appendChild(thumb);
    });

    updateCarouselDisplay();
}

function updateCarouselDisplay() {
    const char = CHARACTER_LIST[currentCharIndex];
    selectedCharacter = char;

    // Show the ROLE card image directly in the focus area
    document.getElementById('focus-char-img').src = char.introSrc;

    // Update thumbnails active state
    const thumbs = document.querySelectorAll('.char-thumb');
    thumbs.forEach((t, i) => {
        if (i === currentCharIndex) t.classList.add('active');
        else t.classList.remove('active');
    });
}

// Arrow Navigation
document.getElementById('prev-char-btn').onclick = () => {
    currentCharIndex = (currentCharIndex - 1 + CHARACTER_LIST.length) % CHARACTER_LIST.length;
    updateCarouselDisplay();
};

document.getElementById('next-char-btn').onclick = () => {
    currentCharIndex = (currentCharIndex + 1) % CHARACTER_LIST.length;
    updateCarouselDisplay();
};


// --- Controls ---

window.addEventListener('keydown', e => { if (player && GAME_STATE === 'PLAYING') player.keys[e.key] = true; });
window.addEventListener('keyup', e => { if (player) player.keys[e.key] = false; }); // Always allow keyup to prevent sticking

document.getElementById('to-char-select-btn').onclick = () => {
    showCharSelect();
};

document.getElementById('start-btn').onclick = () => {
    // Skip intro popup as it's now shown in the selection display
    startGame();
};

document.getElementById('close-intro-btn').onclick = () => {
    document.getElementById('char-intro-popup').classList.remove('active');
    startGame();
};

function startGame() {
    document.getElementById('char-select-screen').classList.remove('active');
    init();
    GAME_STATE = 'PLAYING';
}

document.getElementById('restart-btn').onclick = () => {
    document.getElementById('game-over-screen').classList.remove('active');
    showCharSelect();
};

document.getElementById('return-to-select-btn').onclick = () => {
    GAME_STATE = 'START';
    showCharSelect();
};

// Start the game loop only once
requestAnimationFrame(update);



