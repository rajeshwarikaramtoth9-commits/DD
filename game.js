class DaddyGame {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.gameRunning = false;
        this.gamePaused = false;
        this.currentLevel = null;
        this.score = 0;
        this.highScore = localStorage.getItem('daddyGameHighScore') || 0;
        this.lives = 3;
        this.levelStartLives = 3;
        
        this.levelSettings = {
            basic: { speed: 3, obstacleSpeed: 2, spawnRate: 0.015 },
            medium: { speed: 5, obstacleSpeed: 3.5, spawnRate: 0.025 },
            advanced: { speed: 7, obstacleSpeed: 5, spawnRate: 0.035 }
        };

        this.daddy = null;
        this.items = [];
        this.obstacles = [];
        this.particles = [];
        this.gameFrame = 0;

        this.setupKeyboard();
        this.displayHighScore();
    }

    setupKeyboard() {
        document.addEventListener('keydown', (e) => {
            if (!this.gameRunning && !this.gamePaused) return;
            
            switch(e.key.toLowerCase()) {
                case 'arrowup':
                case 'w':
                    e.preventDefault();
                    this.daddy.velocityY = -this.levelSettings[this.currentLevel].speed;
                    break;
                case 'arrowdown':
                case 's':
                    e.preventDefault();
                    this.daddy.velocityY = this.levelSettings[this.currentLevel].speed;
                    break;
                case 'arrowleft':
                case 'a':
                    e.preventDefault();
                    this.daddy.velocityX = -this.levelSettings[this.currentLevel].speed;
                    break;
                case 'arrowright':
                case 'd':
                    e.preventDefault();
                    this.daddy.velocityX = this.levelSettings[this.currentLevel].speed;
                    break;
                case ' ':
                    e.preventDefault();
                    this.togglePause();
                    break;
                case 'p':
                    e.preventDefault();
                    if (this.gameRunning && !this.gamePaused) this.restart();
                    break;
            }
        });

        document.addEventListener('keyup', (e) => {
            if (!this.gameRunning) return;
            
            switch(e.key.toLowerCase()) {
                case 'arrowup':
                case 'w':
                case 'arrowdown':
                case 's':
                    this.daddy.velocityY = 0;
                    break;
                case 'arrowleft':
                case 'a':
                case 'arrowright':
                case 'd':
                    this.daddy.velocityX = 0;
                    break;
            }
        });
    }

    selectLevel(level) {
        this.currentLevel = level;
        this.score = 0;
        this.lives = 3;
        this.levelStartLives = 3;
        this.startGame();
    }

    startGame() {
        this.gameRunning = true;
        this.gamePaused = false;
        this.gameFrame = 0;
        this.items = [];
        this.obstacles = [];
        this.particles = [];

        document.getElementById('mainMenu').style.display = 'none';
        document.getElementById('gameOverScreen').style.display = 'none';
        document.getElementById('gameWrapper').style.display = 'block';
        document.getElementById('levelInfo').textContent = `LEVEL: ${this.currentLevel.toUpperCase()}`;

        this.daddy = new Player(this.canvas.width / 2, this.canvas.height - 80, 30, 30);
        this.gameLoop();
    }

    togglePause() {
        if (!this.gameRunning) return;
        
        this.gamePaused = !this.gamePaused;
        document.getElementById('pauseMenu').style.display = this.gamePaused ? 'block' : 'none';
    }

    resume() {
        this.gamePaused = false;
        document.getElementById('pauseMenu').style.display = 'none';
    }

    restart() {
        this.startGame();
    }

    backToMenu() {
        this.gameRunning = false;
        this.gamePaused = false;
        document.getElementById('gameWrapper').style.display = 'none';
        document.getElementById('pauseMenu').style.display = 'none';
        document.getElementById('gameOverScreen').style.display = 'none';
        document.getElementById('mainMenu').style.display = 'block';
        this.score = 0;
        this.lives = 3;
        this.updateUI();
    }

    gameLoop() {
        if (!this.gameRunning) return;

        if (!this.gamePaused) {
            this.update();
        }

        this.draw();
        requestAnimationFrame(() => this.gameLoop());
    }

    update() {
        this.gameFrame++;

        // Update player
        this.daddy.update(this.canvas);

        // Spawn items
        if (Math.random() < this.levelSettings[this.currentLevel].spawnRate) {
            const itemType = Math.random();
            let item;
            if (itemType < 0.6) {
                item = new Item(Math.random() * (this.canvas.width - 20), -20, 'coin', 10);
            } else if (itemType < 0.85) {
                item = new Item(Math.random() * (this.canvas.width - 20), -20, 'gift', 50);
            } else {
                item = new Item(Math.random() * (this.canvas.width - 20), -20, 'heart', 100);
            }
            this.items.push(item);
        }

        // Spawn obstacles
        if (Math.random() < this.levelSettings[this.currentLevel].spawnRate * 0.8) {
            const obstacleType = Math.random() < 0.6 ? 'rock' : 'enemy';
            const obstacle = new Obstacle(
                Math.random() * (this.canvas.width - 30),
                -20,
                obstacleType,
                this.levelSettings[this.currentLevel].obstacleSpeed
            );
            this.obstacles.push(obstacle);
        }

        // Update items
        for (let i = this.items.length - 1; i >= 0; i--) {
            this.items[i].update();
            
            // Check collision with player
            if (this.collisionDetection(this.daddy, this.items[i])) {
                this.playSound('collect');
                this.score += this.items[i].points;
                this.particles.push(new Particle(this.items[i].x, this.items[i].y, this.items[i].type));
                this.items.splice(i, 1);
            } else if (this.items[i].y > this.canvas.height) {
                this.items.splice(i, 1);
            }
        }

        // Update obstacles
        for (let i = this.obstacles.length - 1; i >= 0; i--) {
            this.obstacles[i].update();
            
            // Check collision with player
            if (this.collisionDetection(this.daddy, this.obstacles[i])) {
                this.playSound('hit');
                this.lives--;
                this.particles.push(new Particle(this.daddy.x, this.daddy.y, 'hit'));
                
                if (this.lives <= 0) {
                    this.endGame();
                } else {
                    this.daddy.x = this.canvas.width / 2;
                    this.daddy.y = this.canvas.height - 80;
                }
            }
            
            if (this.obstacles[i].y > this.canvas.height) {
                this.obstacles.splice(i, 1);
            }
        }

        // Update particles
        for (let i = this.particles.length - 1; i >= 0; i--) {
            this.particles[i].update();
            if (this.particles[i].life <= 0) {
                this.particles.splice(i, 1);
            }
        }

        this.updateUI();
    }

    collisionDetection(obj1, obj2) {
        return obj1.x < obj2.x + obj2.width &&
               obj1.x + obj1.width > obj2.x &&
               obj1.y < obj2.y + obj2.height &&
               obj1.y + obj1.height > obj2.y;
    }

    endGame() {
        this.gameRunning = false;
        if (this.score > this.highScore) {
            this.highScore = this.score;
            localStorage.setItem('daddyGameHighScore', this.highScore);
        }
        
        document.getElementById('gameOverTitle').textContent = this.score > this.highScore * 0.8 ? 'YOU WIN!' : 'GAME OVER';
        document.getElementById('finalScore').textContent = `Final Score: ${this.score}`;
        document.getElementById('gameOverScreen').style.display = 'flex';
    }

    draw() {
        // Clear canvas
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw grid background
        this.ctx.strokeStyle = 'rgba(0, 255, 0, 0.05)';
        this.ctx.lineWidth = 1;
        for (let i = 0; i < this.canvas.width; i += 40) {
            this.ctx.beginPath();
            this.ctx.moveTo(i, 0);
            this.ctx.lineTo(i, this.canvas.height);
            this.ctx.stroke();
        }
        for (let i = 0; i < this.canvas.height; i += 40) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, i);
            this.ctx.lineTo(this.canvas.width, i);
            this.ctx.stroke();
        }

        // Draw game objects
        this.daddy.draw(this.ctx);
        
        for (let item of this.items) {
            item.draw(this.ctx);
        }
        
        for (let obstacle of this.obstacles) {
            obstacle.draw(this.ctx);
        }
        
        for (let particle of this.particles) {
            particle.draw(this.ctx);
        }

        // Draw score multiplier text
        if (this.gameFrame % 10 === 0) {
            this.ctx.fillStyle = 'rgba(0, 255, 0, 0.3)';
            this.ctx.font = 'bold 12px Courier New';
            this.ctx.fillText(`DADDY GAME v1.0`, 10, 25);
        }
    }

    updateUI() {
        document.getElementById('score').textContent = this.score.toString().padStart(6, '0');
        document.getElementById('highScore').textContent = this.highScore.toString().padStart(6, '0');
        document.getElementById('lives').textContent = this.lives;
    }

    displayHighScore() {
        document.getElementById('highScore').textContent = this.highScore.toString().padStart(6, '0');
    }

    // Retro arcade sound effects using Web Audio API
    playSound(type) {
        try {
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const now = audioContext.currentTime;
            
            if (type === 'collect') {
                // Coin collection sound
                const osc = audioContext.createOscillator();
                const gain = audioContext.createGain();
                
                osc.connect(gain);
                gain.connect(audioContext.destination);
                
                osc.frequency.setValueAtTime(800, now);
                osc.frequency.exponentialRampToValueAtTime(1000, now + 0.1);
                
                gain.gain.setValueAtTime(0.3, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
                
                osc.start(now);
                osc.stop(now + 0.1);
            } else if (type === 'hit') {
                // Hit/damage sound
                const osc = audioContext.createOscillator();
                const gain = audioContext.createGain();
                
                osc.connect(gain);
                gain.connect(audioContext.destination);
                
                osc.frequency.setValueAtTime(200, now);
                osc.frequency.exponentialRampToValueAtTime(100, now + 0.3);
                
                gain.gain.setValueAtTime(0.2, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
                
                osc.start(now);
                osc.stop(now + 0.3);
            }
        } catch (e) {
            // Audio context might not be available
        }
    }
}

class Player {
    constructor(x, y, width, height) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.velocityX = 0;
        this.velocityY = 0;
    }

    update(canvas) {
        this.x += this.velocityX;
        this.y += this.velocityY;

        // Boundary detection
        if (this.x < 0) this.x = 0;
        if (this.x + this.width > canvas.width) this.x = canvas.width - this.width;
        if (this.y < 0) this.y = 0;
        if (this.y + this.height > canvas.height) this.y = canvas.height - this.height;
    }

    draw(ctx) {
        // Draw retro pixel daddy character
        ctx.fillStyle = '#0f0';
        
        // Head
        ctx.fillRect(this.x + 5, this.y, 20, 15);
        
        // Eyes (blinking animation)
        ctx.fillStyle = '#000';
        ctx.fillRect(this.x + 7, this.y + 3, 4, 4);
        ctx.fillRect(this.x + 17, this.y + 3, 4, 4);
        
        // Body
        ctx.fillStyle = '#0f0';
        ctx.fillRect(this.x + 2, this.y + 15, 26, 12);
        
        // Arms
        ctx.fillRect(this.x - 5, this.y + 17, 5, 8);
        ctx.fillRect(this.x + 30, this.y + 17, 5, 8);
        
        // Legs
        ctx.fillRect(this.x + 5, this.y + 27, 6, 8);
        ctx.fillRect(this.x + 19, this.y + 27, 6, 8);

        // Glow effect
        ctx.strokeStyle = 'rgba(0, 255, 0, 0.5)';
        ctx.lineWidth = 2;
        ctx.strokeRect(this.x - 2, this.y - 2, this.width + 4, this.height + 4);
    }
}

class Item {
    constructor(x, y, type, points) {
        this.x = x;
        this.y = y;
        this.type = type;
        this.points = points;
        this.width = 20;
        this.height = 20;
        this.velocityY = 2;
    }

    update() {
        this.y += this.velocityY;
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x + this.width / 2, this.y + this.height / 2);

        if (this.type === 'coin') {
            ctx.fillStyle = '#ffff00';
            ctx.fillRect(-10, -10, 20, 20);
            ctx.fillStyle = '#000';
            ctx.font = 'bold 12px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('$', 0, 0);
        } else if (this.type === 'gift') {
            ctx.fillStyle = '#ff00ff';
            ctx.fillRect(-10, -10, 20, 20);
            ctx.fillStyle = '#ffff00';
            ctx.fillRect(-4, -10, 8, 20);
            ctx.fillRect(-10, -4, 20, 8);
        } else if (this.type === 'heart') {
            ctx.fillStyle = '#ff0000';
            // Draw heart shape using pixels
            const heartPixels = [
                '  XXX   XXX  ',
                ' XXXXX XXXXX ',
                'XXXXXXXXXXXXX',
                'XXXXXXXXXXXXX',
                'XXXXXXXXXXXXX',
                ' XXXXXXXXXXX ',
                '  XXXXXXXXX  ',
                '   XXXXXXX   ',
                '    XXXXX    ',
                '     XXX     ',
                '      X      '
            ];
            for (let i = 0; i < heartPixels.length; i++) {
                for (let j = 0; j < heartPixels[i].length; j++) {
                    if (heartPixels[i][j] === 'X') {
                        ctx.fillRect(j - 6.5, i - 5.5, 1, 1);
                    }
                }
            }
        }

        ctx.restore();
    }
}

class Obstacle {
    constructor(x, y, type, speed) {
        this.x = x;
        this.y = y;
        this.type = type;
        this.width = 25;
        this.height = 25;
        this.velocityY = speed;
    }

    update() {
        this.y += this.velocityY;
    }

    draw(ctx) {
        if (this.type === 'rock') {
            // Gray rock
            ctx.fillStyle = '#888';
            ctx.beginPath();
            ctx.moveTo(this.x + 12, this.y);
            ctx.lineTo(this.x + 25, this.y + 12);
            ctx.lineTo(this.x + 12, this.y + 25);
            ctx.lineTo(this.x, this.y + 12);
            ctx.closePath();
            ctx.fill();
            
            ctx.strokeStyle = '#ccc';
            ctx.lineWidth = 2;
            ctx.stroke();
        } else if (this.type === 'enemy') {
            // Red enemy sprite
            ctx.fillStyle = '#ff0000';
            ctx.fillRect(this.x + 2, this.y + 2, 21, 21);
            
            // Eyes
            ctx.fillStyle = '#ffff00';
            ctx.fillRect(this.x + 5, this.y + 8, 4, 4);
            ctx.fillRect(this.x + 16, this.y + 8, 4, 4);
            
            // Mouth
            ctx.fillStyle = '#000';
            ctx.fillRect(this.x + 8, this.y + 16, 9, 2);
            
            // Glow
            ctx.strokeStyle = 'rgba(255, 0, 0, 0.5)';
            ctx.lineWidth = 2;
            ctx.strokeRect(this.x, this.y, this.width, this.height);
        }
    }
}

class Particle {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type;
        this.life = 30;
        this.maxLife = 30;
        this.velocityX = (Math.random() - 0.5) * 4;
        this.velocityY = (Math.random() - 0.5) * 4;
    }

    update() {
        this.x += this.velocityX;
        this.y += this.velocityY;
        this.life--;
    }

    draw(ctx) {
        const alpha = this.life / this.maxLife;
        
        if (this.type === 'coin') {
            ctx.fillStyle = `rgba(255, 255, 0, ${alpha})`;
        } else if (this.type === 'gift') {
            ctx.fillStyle = `rgba(255, 0, 255, ${alpha})`;
        } else if (this.type === 'heart') {
            ctx.fillStyle = `rgba(255, 0, 0, ${alpha})`;
        } else if (this.type === 'hit') {
            ctx.fillStyle = `rgba(255, 0, 0, ${alpha})`;
        }

        ctx.beginPath();
        ctx.arc(this.x, this.y, 3, 0, Math.PI * 2);
        ctx.fill();
    }
}

// Initialize game when page loads
let game;
document.addEventListener('DOMContentLoaded', () => {
    game = new DaddyGame();
});
