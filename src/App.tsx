import React, { useRef, useEffect, useState } from "react";

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

interface Vector2D {
  x: number;
  y: number;
}

interface Target {
  id: string;
  position: Vector2D;
  radius: number;
  isHit: boolean;
  points: number;
}

interface Projectile {
  id: string;
  position: Vector2D;
  velocity: Vector2D;
  timestamp: number;
}

interface GameState {
  targets: Target[];
  projectiles: Projectile[];
  score: number;
  isGameWon: boolean;
}

// ============================================================================
// CONFIGURATION
// ============================================================================

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;
const GRAVITY = 980; // pixels/s²
const CANNON_POSITION: Vector2D = { x: 100, y: CANVAS_HEIGHT - 50 };
const CANNON_LENGTH = 50;
const PROJECTILE_RADIUS = 5;
const INITIAL_VELOCITY = 600; // pixels/s

// Target configuration (simulating JSON)
const TARGET_CONFIG: Omit<Target, "id" | "isHit">[] = [
  { position: { x: 300, y: 400 }, radius: 30, points: 10 },
  { position: { x: 500, y: 300 }, radius: 25, points: 15 },
  { position: { x: 650, y: 450 }, radius: 35, points: 10 },
  { position: { x: 400, y: 200 }, radius: 20, points: 20 },
  { position: { x: 700, y: 350 }, radius: 28, points: 15 },
];

// ============================================================================
// PHYSICS ENGINE
// ============================================================================

class PhysicsEngine {
  static updateProjectile(
    projectile: Projectile,
    deltaTime: number
  ): Projectile {
    const dt = deltaTime / 1000; // Convert to seconds

    return {
      ...projectile,
      position: {
        x: projectile.position.x + projectile.velocity.x * dt,
        y: projectile.position.y + projectile.velocity.y * dt,
      },
      velocity: {
        x: projectile.velocity.x,
        y: projectile.velocity.y + GRAVITY * dt,
      },
    };
  }

  static checkCollision(projectile: Projectile, target: Target): boolean {
    const dx = projectile.position.x - target.position.x;
    const dy = projectile.position.y - target.position.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    return distance <= PROJECTILE_RADIUS + target.radius;
  }

  static isOutOfBounds(projectile: Projectile): boolean {
    return (
      projectile.position.x < 0 ||
      projectile.position.x > CANVAS_WIDTH ||
      projectile.position.y > CANVAS_HEIGHT ||
      projectile.position.y < -100
    );
  }
}

// ============================================================================
// GAME LOGIC
// ============================================================================

class GameManager {
  private state: GameState;

  constructor() {
    this.state = this.initializeGame();
  }

  private initializeGame(): GameState {
    return {
      targets: TARGET_CONFIG.map((config, index) => ({
        ...config,
        id: `target-${index}`,
        isHit: false,
      })),
      projectiles: [],
      score: 0,
      isGameWon: false,
    };
  }

  getState(): GameState {
    return this.state;
  }

  fireProjectile(angle: number, velocityOverride?: number): void {
    if (this.state.isGameWon) return;

    const speed = velocityOverride || INITIAL_VELOCITY;
    const velocity: Vector2D = {
      x: Math.cos(angle) * speed,
      y: Math.sin(angle) * speed,
    };

    const newProjectile: Projectile = {
      id: `projectile-${Date.now()}`,
      position: {
        x: CANNON_POSITION.x + Math.cos(angle) * CANNON_LENGTH,
        y: CANNON_POSITION.y + Math.sin(angle) * CANNON_LENGTH,
      },
      velocity,
      timestamp: Date.now(),
    };

    this.state.projectiles.push(newProjectile);
  }

  update(deltaTime: number): void {
    if (this.state.isGameWon) return;

    // Update projectiles
    this.state.projectiles = this.state.projectiles.map((p) =>
      PhysicsEngine.updateProjectile(p, deltaTime)
    );

    // Check collisions
    this.state.projectiles.forEach((projectile) => {
      this.state.targets.forEach((target) => {
        if (!target.isHit && PhysicsEngine.checkCollision(projectile, target)) {
          target.isHit = true;
          this.state.score += target.points;
          // Mark projectile for removal
          projectile.timestamp = -1;
        }
      });
    });

    // Remove out-of-bounds and hit projectiles
    this.state.projectiles = this.state.projectiles.filter(
      (p) => p.timestamp !== -1 && !PhysicsEngine.isOutOfBounds(p)
    );

    // Check win condition
    if (this.state.targets.every((t) => t.isHit)) {
      this.state.isGameWon = true;
    }
  }

  reset(): void {
    this.state = this.initializeGame();
  }
}

// ============================================================================
// RENDERER
// ============================================================================

class CanvasRenderer {
  private ctx: CanvasRenderingContext2D;

  constructor(ctx: CanvasRenderingContext2D) {
    this.ctx = ctx;
  }

  clear(): void {
    this.ctx.fillStyle = "#1a1a2e";
    this.ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  }

  drawCannon(angle: number): void {
    const ctx = this.ctx;

    ctx.save();
    ctx.translate(CANNON_POSITION.x, CANNON_POSITION.y);
    ctx.rotate(angle);

    // Cannon barrel
    ctx.fillStyle = "#4a5568";
    ctx.fillRect(0, -8, CANNON_LENGTH, 16);

    ctx.restore();

    // Cannon base
    ctx.fillStyle = "#2d3748";
    ctx.beginPath();
    ctx.arc(CANNON_POSITION.x, CANNON_POSITION.y, 20, 0, Math.PI * 2);
    ctx.fill();
  }

  drawTarget(target: Target): void {
    const ctx = this.ctx;

    if (target.isHit) {
      ctx.fillStyle = "#48bb78";
      ctx.strokeStyle = "#38a169";
    } else {
      ctx.fillStyle = "#f56565";
      ctx.strokeStyle = "#e53e3e";
    }

    ctx.beginPath();
    ctx.arc(
      target.position.x,
      target.position.y,
      target.radius,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.stroke();

    // Draw crosshair if not hit
    if (!target.isHit) {
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(target.position.x - target.radius * 0.5, target.position.y);
      ctx.lineTo(target.position.x + target.radius * 0.5, target.position.y);
      ctx.moveTo(target.position.x, target.position.y - target.radius * 0.5);
      ctx.lineTo(target.position.x, target.position.y + target.radius * 0.5);
      ctx.stroke();
    }
  }

  drawProjectile(projectile: Projectile): void {
    const ctx = this.ctx;

    ctx.fillStyle = "#ffd700";
    ctx.beginPath();
    ctx.arc(
      projectile.position.x,
      projectile.position.y,
      PROJECTILE_RADIUS,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Trail effect
    ctx.strokeStyle = "rgba(255, 215, 0, 0.3)";
    ctx.lineWidth = PROJECTILE_RADIUS * 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(
      projectile.position.x - projectile.velocity.x * 0.02,
      projectile.position.y - projectile.velocity.y * 0.02
    );
    ctx.lineTo(projectile.position.x, projectile.position.y);
    ctx.stroke();
  }

  drawTrajectoryPreview(angle: number, speed: number): void {
    const ctx = this.ctx;
    const steps = 50;
    const timeStep = 0.05;

    ctx.strokeStyle = "rgba(255, 255, 255, 0.3)";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();

    let x = CANNON_POSITION.x + Math.cos(angle) * CANNON_LENGTH;
    let y = CANNON_POSITION.y + Math.sin(angle) * CANNON_LENGTH;
    let vx = Math.cos(angle) * speed;
    let vy = Math.sin(angle) * speed;

    ctx.moveTo(x, y);

    for (let i = 0; i < steps; i++) {
      x += vx * timeStep;
      y += vy * timeStep;
      vy += GRAVITY * timeStep;

      if (y > CANVAS_HEIGHT) break;
      ctx.lineTo(x, y);
    }

    ctx.stroke();
    ctx.setLineDash([]);
  }

  render(gameState: GameState, cannonAngle: number, velocity: number): void {
    this.clear();

    // Draw ground
    this.ctx.fillStyle = "#2d3748";
    this.ctx.fillRect(0, CANVAS_HEIGHT - 30, CANVAS_WIDTH, 30);

    // Draw trajectory preview
    this.drawTrajectoryPreview(cannonAngle, velocity);

    // Draw targets
    gameState.targets.forEach((target) => this.drawTarget(target));

    // Draw projectiles
    gameState.projectiles.forEach((projectile) =>
      this.drawProjectile(projectile)
    );

    // Draw cannon
    this.drawCannon(cannonAngle);
  }
}

// ============================================================================
// REACT COMPONENT
// ============================================================================

const ProjectileMotionSimulation: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameManagerRef = useRef<GameManager>(new GameManager());
  const rendererRef = useRef<CanvasRenderer | null>(null);
  const lastTimeRef = useRef<number>(0);
  const animationFrameRef = useRef<number>(0);
  const mousePositionRef = useRef<Vector2D>({ x: 0, y: 0 });

  const [gameState, setGameState] = useState<GameState>(
    gameManagerRef.current.getState()
  );
  const [cannonAngle, setCannonAngle] = useState<number>(-Math.PI / 4);
  const [velocity, setVelocity] = useState<number>(600);

  // Initialize renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    rendererRef.current = new CanvasRenderer(ctx);
  }, []);

  // Game loop
  useEffect(() => {
    const gameLoop = (currentTime: number) => {
      const deltaTime =
        lastTimeRef.current === 0 ? 16 : currentTime - lastTimeRef.current;
      lastTimeRef.current = currentTime;

      // Update game state
      gameManagerRef.current.update(deltaTime);
      const newState = gameManagerRef.current.getState();
      setGameState({ ...newState });

      // Render
      if (rendererRef.current) {
        rendererRef.current.render(newState, cannonAngle, velocity);
      }

      animationFrameRef.current = requestAnimationFrame(gameLoop);
    };

    animationFrameRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [cannonAngle, velocity]);

  // Mouse move handler
  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    mousePositionRef.current = { x: mouseX, y: mouseY };

    const dx = mouseX - CANNON_POSITION.x;
    const dy = mouseY - CANNON_POSITION.y;
    const angle = Math.atan2(dy, dx);

    setCannonAngle(angle);
  };

  // Mouse click handler
  const handleClick = () => {
    gameManagerRef.current.fireProjectile(cannonAngle, velocity);
  };

  // Reset game
  const handleReset = () => {
    gameManagerRef.current.reset();
    setGameState(gameManagerRef.current.getState());
    lastTimeRef.current = 0;
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-900 p-4">
      <div className="mb-4 text-center">
        <h1 className="text-3xl font-bold text-white mb-2">
          Projectile Motion Simulation
        </h1>
        <div className="flex gap-6 justify-center text-white mb-3">
          <div className="text-lg">
            Score:{" "}
            <span className="font-bold text-yellow-400">{gameState.score}</span>
          </div>
          <div className="text-lg">
            Targets Hit:{" "}
            <span className="font-bold text-green-400">
              {gameState.targets.filter((t) => t.isHit).length} /{" "}
              {gameState.targets.length}
            </span>
          </div>
        </div>
        <div className="flex items-center justify-center gap-3">
          <label className="text-white font-semibold">Velocity:</label>
          <input
            type="number"
            value={velocity}
            onChange={(e) => setVelocity(Number(e.target.value))}
            min="100"
            max="1500"
            step="50"
            className="w-24 px-3 py-1 bg-gray-800 text-white border border-gray-600 rounded focus:outline-none focus:border-blue-500"
          />
          <input
            type="range"
            value={velocity}
            onChange={(e) => setVelocity(Number(e.target.value))}
            min="100"
            max="1500"
            step="50"
            className="w-48"
          />
          <span className="text-gray-400 text-sm">{velocity} px/s</span>
        </div>
      </div>

      <div className="relative">
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          onMouseMove={handleMouseMove}
          onClick={handleClick}
          className="border-4 border-gray-700 rounded-lg cursor-crosshair"
        />

        {gameState.isGameWon && (
          <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-75 rounded-lg">
            <div className="text-center">
              <h2 className="text-4xl font-bold text-green-400 mb-4">
                🎉 Victory! 🎉
              </h2>
              <p className="text-xl text-white mb-6">
                Final Score: {gameState.score}
              </p>
              <button
                onClick={handleReset}
                className="px-6 py-3 bg-green-500 hover:bg-green-600 text-white font-bold rounded-lg transition-colors"
              >
                Play Again
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 flex gap-4">
        <button
          onClick={handleReset}
          className="px-6 py-2 bg-blue-500 hover:bg-blue-600 text-white font-semibold rounded-lg transition-colors"
        >
          Reset Game
        </button>
      </div>

      <div className="mt-6 text-gray-400 text-sm text-center max-w-md">
        <p>Move your mouse to aim the cannon. Click to fire!</p>
        <p className="mt-2">Hit all targets to win the game.</p>
      </div>
    </div>
  );
};

export default ProjectileMotionSimulation;
