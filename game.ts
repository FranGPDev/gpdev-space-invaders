export { };

// Configuración global del espacio de batalla
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;

// Defino los estados para que mi código sea legible y organizado
enum GameState { MENU, PLAYING }

class SpaceGame {
    private canvas: HTMLCanvasElement;
    private ctx: CanvasRenderingContext2D;
    private state: GameState = GameState.MENU; // Mi juego arranca siempre en el menú
    private keys: { [key: string]: boolean } = {};

    // Propiedades de mi nave (Jugador)
    private player = {
        x: CANVAS_WIDTH / 2 - 25,
        y: CANVAS_HEIGHT - 70,
        width: 50,
        height: 50, // Ajusto a cuadrado para que la imagen no se deforme
        speed: 7
    };

    // Almacén de imágenes y enemigos
    private enemyImg = new Image();
    private playerImg = new Image();
    private enemies: any[] = [];
    private assetsLoaded = 0; // Contador para asegurar que todo está descargado
    private bullets: any[] = [];
    private lastShotTime = 0; // Para que no dispare ráfagas infinitas (Cooldown)
    private score: number = 0;
    private enemyDirection: number = 1; // 1 = Derecha, -1 = Izquierda
    private enemyStep: number = 2;      // Velocidad lateral de la flota
    private enemyDescend: number = 20;  // Cuánto bajan al tocar el borde

    constructor() {
        // Enlazo el hardware (Canvas)
        this.canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
        this.canvas.width = CANVAS_WIDTH;
        this.canvas.height = CANVAS_HEIGHT;
        this.ctx = this.canvas.getContext('2d') as CanvasRenderingContext2D;

        // 1. Cargo mis archivos visuales (Assets)
        this.enemyImg.src = 'img/space-invaders-alien-png.png';
        this.playerImg.src = 'img/space-invaders-nave-red.png';

        // 2. Control de carga: solo permito jugar si las imágenes están listas
        const checkAssets = () => {
            this.assetsLoaded++;
            if (this.assetsLoaded === 2) {
                this.initUI();
            }
        };

        this.enemyImg.onload = checkAssets;
        this.playerImg.onload = checkAssets;

        // 3. Capturo las pulsaciones del teclado
        window.addEventListener('keydown', (e) => this.keys[e.key] = true);
        window.addEventListener('keyup', (e) => this.keys[e.key] = false);
    }

    // Gestiono el botón de la interfaz HTML
    private initUI() {
        const btn = document.getElementById('start-btn');
        const overlay = document.getElementById('ui-overlay');

        btn?.addEventListener('click', () => {
            // Escondo el menú y cambio el estado para que empiece la magia
            if (overlay) overlay.style.display = 'none';
            this.state = GameState.PLAYING;
            this.createEnemies(); // Genero mi flota
            this.gameLoop();      // Arranco el bucle de tiempo real
        });
    }

    // Diseño la formación de la flota enemiga
    private createEnemies(): void {
        this.enemies = [];
        for (let row = 0; row < 4; row++) {
            for (let col = 0; col < 8; col++) {
                this.enemies.push({
                    x: col * 60 + 160, // Distribución centrada
                    y: row * 50 + 60,
                    width: 40,
                    height: 30
                });
            }
        }
    }

    // Mi bucle principal: 60 FPS de pura lógica y dibujo
    private gameLoop = (): void => {
        if (this.state === GameState.PLAYING) {
            this.update();
            this.draw();
            requestAnimationFrame(this.gameLoop);
        }
    }

    // Calculo los movimientos en cada fotograma
    private update(): void {
        // Si no estamos jugando, no calculo nada. El tiempo se detiene.
        if (this.state !== GameState.PLAYING) return;

        // 1. Movimiento del jugador con límites
        if ((this.keys['ArrowLeft'] || this.keys['a']) && this.player.x > 0) {
            this.player.x -= this.player.speed;
        }
        if ((this.keys['ArrowRight'] || this.keys['d']) && this.player.x < CANVAS_WIDTH - this.player.width) {
            this.player.x += this.player.speed;
        }

        // 2. Gestión de disparos (Cooldown de 400ms)
        if (this.keys[' '] && Date.now() - this.lastShotTime > 400) {
            this.bullets.push({
                x: this.player.x + this.player.width / 2 - 2,
                y: this.player.y,
                width: 4,
                height: 15,
                speed: 10
            });
            this.lastShotTime = Date.now();
        }

        // 3. Movimiento de la flota y detección de bordes
        let hitEdge = false;
        this.enemies.forEach(enemy => {
            enemy.x += this.enemyStep * this.enemyDirection;
            // Si un solo marciano toca el borde, preparo el descenso de toda la flota
            if (enemy.x + enemy.width >= CANVAS_WIDTH || enemy.x <= 0) {
                hitEdge = true;
            }
        });

        if (hitEdge) {
            this.enemyDirection *= -1; // Cambio de rumbo (rebote)
            this.enemies.forEach(enemy => {
                enemy.y += this.enemyDescend; // La flota baja un escalón
            });
        }

        // 4. Balas: Movimiento y Colisiones (¡BOOM!)
        this.bullets.forEach((bullet, bIndex) => {
            bullet.y -= bullet.speed;

            // Borro balas que se pierden en el espacio
            if (bullet.y < 0) {
                this.bullets.splice(bIndex, 1);
                return;
            }

            // Compruebo cada bala contra cada enemigo
            this.enemies.forEach((enemy, eIndex) => {
                if (
                    bullet.x < enemy.x + enemy.width &&
                    bullet.x + bullet.width > enemy.x &&
                    bullet.y < enemy.y + enemy.height &&
                    bullet.y + bullet.height > enemy.y
                ) {
                    // Registro el impacto
                    this.enemies.splice(eIndex, 1);
                    this.bullets.splice(bIndex, 1);
                    this.score += 100; // Premio al jugador
                }
            });
        });

        // 5. Condición de Victoria
        if (this.enemies.length === 0) {
            this.state = GameState.MENU;
            alert(`🎖️ ¡VICTORIA TOTAL! \nPuntuación final: ${this.score}`);
            location.reload(); // Reinicio rápido del sistema
        }

        // 6. Condición de Derrota (Game Over)
        this.enemies.forEach(enemy => {
            // ¿El marciano ha tocado la nave o ha llegado al final del mapa?
            const touchPlayer = (
                enemy.x < this.player.x + this.player.width &&
                enemy.x + enemy.width > this.player.x &&
                enemy.y < this.player.y + this.player.height &&
                enemy.y + enemy.height > this.player.y
            );

            const reachBottom = (enemy.y + enemy.height >= CANVAS_HEIGHT);

            if (touchPlayer || reachBottom) {
                this.state = GameState.MENU; // Detenemos el juego
                alert(`💀 GAME OVER 💀\nLos invasores han ganado.\nPuntuación: ${this.score}`);
                location.reload(); // Reinicio total del sistema
            }
        });
    }

    // Dibujo el estado actual en el lienzo
    private draw(): void {
        // Paso 1: Limpieza total (Fondo negro profundo)
        this.ctx.fillStyle = '#050505';
        this.ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

        // Paso 2: Pintar la flota enemiga
        this.enemies.forEach(enemy => {
            this.ctx.drawImage(this.enemyImg, enemy.x, enemy.y, enemy.width, enemy.height);
        });

        // Paso 3: Pintar proyectiles (Turquesa corporativo)
        this.ctx.fillStyle = '#00dbc5';
        this.bullets.forEach(bullet => {
            this.ctx.fillRect(bullet.x, bullet.y, bullet.width, bullet.height);
        });

        // Paso 4: Pintar al jugador (Nave roja)
        this.ctx.drawImage(this.playerImg, this.player.x, this.player.y, this.player.width, this.player.height);

        // Paso 5: Interfaz de usuario (Puntos)
        this.ctx.fillStyle = "#ffffff";
        this.ctx.font = "bold 22px 'Montserrat', sans-serif";
        this.ctx.fillText(`SCORE: ${this.score}`, 25, 40);
    }
}

// Lanzo el objeto de juego cuando el navegador termine de leer el HTML
window.onload = () => new SpaceGame();