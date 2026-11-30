import type { GameEngine } from './gameEngine';
import { DANGER_ZONE_X, DIVER_X, WORLD_HEIGHT, WORLD_WIDTH } from './levels';
import type { SharkEntity } from './types';

export class OceanRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width: number = WORLD_WIDTH;
  private height: number = WORLD_HEIGHT;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = context;
    this.resize();
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(1, Math.floor(rect.width));
    this.height = Math.max(1, Math.floor(rect.height));
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /**
   * Maps normalized world coordinates (1000 x 560) to screen pixels while keeping
   * a uniform spriteScale so sharks, diver, and typography NEVER squash or stretch.
   */
  private getViewportTransform(): {
    scaleX: number;
    scaleY: number;
    spriteScale: number;
  } {
    const scaleX = this.width / WORLD_WIDTH;
    const scaleY = this.height / WORLD_HEIGHT;
    // Uniform scale based on height, clamped gently for narrow mobile viewports
    const spriteScale = Math.min(scaleY, scaleX * 1.18);
    return { scaleX, scaleY, spriteScale };
  }

  public render(engine: GameEngine): void {
    const ctx = this.ctx;
    const { scaleX, scaleY, spriteScale } = this.getViewportTransform();

    ctx.save();

    // Screen shake on diver hit
    if (engine.screenShake > 0) {
      const dx = (Math.random() - 0.5) * engine.screenShake * 1.5;
      const dy = (Math.random() - 0.5) * engine.screenShake * 1.5;
      ctx.translate(dx, dy);
    }

    // 1. Full-bleed ocean background in screen coordinates (always fills 100% cleanly)
    this.drawOceanBackground(ctx, engine.elapsed);
    this.drawSunbeams(ctx, engine.elapsed);
    this.drawSeabed(ctx, engine.elapsed);
    this.drawBubbles(ctx, engine, scaleX, scaleY, spriteScale);
    this.drawDangerZone(ctx, engine);

    // 2. Diver (uniformly scaled — never stretched!)
    if (engine.phase !== 'menu') {
      this.drawDiver(ctx, engine, DIVER_X * scaleX, engine.diverY * scaleY, spriteScale);
    }

    // 3. Sharks sorted by Y (uniformly scaled — crisp anatomy & readable badges)
    const sortedSharks = [...engine.sharks].sort((a, b) => a.y - b.y);
    for (const shark of sortedSharks) {
      this.drawShark(
        ctx,
        shark,
        engine.elapsed,
        shark.x * scaleX,
        shark.y * scaleY,
        spriteScale * shark.scale,
      );
    }

    // 4. Electric bolts, particles, and floating score popups
    this.drawElectricBolts(ctx, engine, scaleX, scaleY, spriteScale);
    this.drawParticles(ctx, engine, scaleX, scaleY, spriteScale);
    this.drawFloatingTexts(ctx, engine, scaleX, scaleY, spriteScale);

    ctx.restore();
  }

  private drawOceanBackground(ctx: CanvasRenderingContext2D, t: number): void {
    const w = this.width;
    const h = this.height;
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0369a1');
    grad.addColorStop(0.28, '#0c4a6e');
    grad.addColorStop(0.72, '#082f49');
    grad.addColorStop(1, '#041a2b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle surface water ripples
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let x = 0; x <= w; x += 36) {
      const y = 10 + Math.sin(x * 0.016 + t * 2.1) * 4.5;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawSunbeams(ctx: CanvasRenderingContext2D, t: number): void {
    const w = this.width;
    const h = this.height;
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const baseX = w * (0.14 + i * 0.24) + Math.sin(t * 0.45 + i * 1.2) * 32;
      const beamW = Math.max(40, w * 0.055);
      const beamGrad = ctx.createLinearGradient(baseX, 0, baseX - w * 0.1, h * 0.85);
      beamGrad.addColorStop(0, 'rgba(186, 230, 253, 0.14)');
      beamGrad.addColorStop(1, 'rgba(186, 230, 253, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(baseX - beamW * 0.5, 0);
      ctx.lineTo(baseX + beamW * 0.5, 0);
      ctx.lineTo(baseX - w * 0.09, h * 0.88);
      ctx.lineTo(baseX - w * 0.2, h * 0.88);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawSeabed(ctx: CanvasRenderingContext2D, t: number): void {
    const w = this.width;
    const h = this.height;

    // Distant reef silhouettes
    ctx.save();
    ctx.fillStyle = 'rgba(4, 32, 54, 0.72)';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h - 54);
    ctx.quadraticCurveTo(w * 0.18, h - 102, w * 0.36, h - 58);
    ctx.quadraticCurveTo(w * 0.56, h - 22, w * 0.76, h - 78);
    ctx.quadraticCurveTo(w * 0.9, h - 108, w, h - 56);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Foreground seabed slope
    const sandGrad = ctx.createLinearGradient(0, h - 42, 0, h);
    sandGrad.addColorStop(0, '#0b3552');
    sandGrad.addColorStop(1, '#041827');
    ctx.fillStyle = sandGrad;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h - 28);
    ctx.quadraticCurveTo(w * 0.26, h - 46, w * 0.52, h - 24);
    ctx.quadraticCurveTo(w * 0.78, h - 8, w, h - 32);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Swaying kelp fronds
    const kelpFracs = [0.04, 0.075, 0.21, 0.62, 0.86, 0.91];
    ctx.strokeStyle = 'rgba(20, 184, 166, 0.36)';
    ctx.lineCap = 'round';
    for (let i = 0; i < kelpFracs.length; i++) {
      const kx = w * kelpFracs[i];
      const kh = 38 + (i % 3) * 16;
      const sway = Math.sin(t * 1.6 + i * 1.3) * 10;
      ctx.lineWidth = 5 - (i % 2) * 1.2;
      ctx.beginPath();
      ctx.moveTo(kx, h - 16);
      ctx.quadraticCurveTo(kx + sway, h - 16 - kh * 0.55, kx + sway * 1.25, h - 16 - kh);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawBubbles(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    scaleX: number,
    scaleY: number,
    spriteScale: number,
  ): void {
    ctx.save();
    for (const b of engine.bubbles) {
      const bx = b.x * scaleX;
      const by = b.y * scaleY;
      const br = Math.max(1.5, b.radius * spriteScale);
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(186, 230, 253, ${b.alpha * 0.38})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(224, 242, 254, ${b.alpha})`;
      ctx.lineWidth = 1;
      ctx.stroke();

      // Tiny specular highlight
      ctx.beginPath();
      ctx.arc(bx - br * 0.3, by - br * 0.3, br * 0.25, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${b.alpha * 0.9})`;
      ctx.fill();
    }
    ctx.restore();
  }

  private drawDangerZone(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    if (engine.phase !== 'playing') return;
    let closestX = WORLD_WIDTH;
    for (const s of engine.sharks) {
      if (s.state === 'swimming' && !s.resolved && s.x < closestX) {
        closestX = s.x;
      }
    }
    if (closestX >= DANGER_ZONE_X) return;

    const intensity = Math.min(1, (DANGER_ZONE_X - closestX) / (DANGER_ZONE_X - 170));
    const pulse = 0.55 + 0.45 * Math.sin(engine.elapsed * 9);
    const alpha = intensity * pulse * 0.3;

    ctx.save();
    const grad = ctx.createLinearGradient(0, 0, this.width * 0.26, 0);
    grad.addColorStop(0, `rgba(244, 63, 94, ${alpha})`);
    grad.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width * 0.26, this.height);
    ctx.restore();
  }

  /**
   * Detailed illustrated scuba diver (facing right), uniformly scaled.
   */
  private drawDiver(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    sx: number,
    sy: number,
    scale: number,
  ): void {
    const t = engine.elapsed;
    const isHurt = engine.diverHurtTimer > 0;
    const isZapping = engine.diverZapTimer > 0;
    const kick = Math.sin(t * 5.2);

    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(scale, scale);

    if (isHurt) {
      ctx.translate(-7 * Math.sin(engine.diverHurtTimer * 38), 0);
    }

    // Gentle swimming tilt
    ctx.rotate(Math.sin(t * 2.1) * 0.045);

    // Electric discharge halo around diver's beacon hand when zapping
    if (isZapping) {
      const auraGrad = ctx.createRadialGradient(34, 2, 4, 34, 2, 58);
      auraGrad.addColorStop(0, 'rgba(125, 211, 252, 0.72)');
      auraGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.25)');
      auraGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(34, 2, 58, 0, Math.PI * 2);
      ctx.fill();
    }

    // --- Back leg & flipper ---
    ctx.save();
    ctx.translate(-24, 6);
    ctx.rotate(-0.18 + kick * 0.22);
    // Leg
    ctx.strokeStyle = isHurt ? '#e11d48' : '#1e293b';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-24, 5);
    ctx.stroke();
    // Flipper blade
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(-22, 4);
    ctx.quadraticCurveTo(-36, -3, -48, 2);
    ctx.quadraticCurveTo(-45, 11, -24, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // --- Scuba oxygen tank (on back) ---
    ctx.save();
    ctx.translate(-6, -15);
    ctx.rotate(-0.12);
    const tankGrad = ctx.createLinearGradient(0, -8, 0, 8);
    tankGrad.addColorStop(0, '#fde047');
    tankGrad.addColorStop(0.5, '#f59e0b');
    tankGrad.addColorStop(1, '#b45309');
    ctx.fillStyle = tankGrad;
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.6;
    this.roundRect(ctx, -20, -7, 36, 14, 7);
    ctx.fill();
    ctx.stroke();
    // Tank valve
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(15, -3.5, 6, 7);
    // Air hose curving to mouth
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(19, 0);
    ctx.quadraticCurveTo(32, -8, 34, 12);
    ctx.stroke();
    ctx.restore();

    // --- Torso (sleek dark neoprene wetsuit with cyan & yellow accents) ---
    const suitGrad = ctx.createLinearGradient(-24, -14, 18, 16);
    suitGrad.addColorStop(0, isHurt ? '#f43f5e' : '#1e293b');
    suitGrad.addColorStop(1, isHurt ? '#9f1239' : '#0f172a');
    ctx.fillStyle = suitGrad;
    ctx.beginPath();
    ctx.moveTo(-26, 4);
    ctx.quadraticCurveTo(-18, -14, 12, -10);
    ctx.quadraticCurveTo(22, -6, 20, 6);
    ctx.quadraticCurveTo(10, 16, -20, 13);
    ctx.closePath();
    ctx.fill();

    // Cyan chest accent stripe + tank harness straps
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-16, 4);
    ctx.quadraticCurveTo(0, 1, 14, 2);
    ctx.stroke();

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-12, -9);
    ctx.lineTo(-10, 11);
    ctx.moveTo(4, -9);
    ctx.lineTo(4, 10);
    ctx.stroke();

    // --- Front leg & bright yellow flipper ---
    ctx.save();
    ctx.translate(-22, 10);
    ctx.rotate(0.16 - kick * 0.24);
    ctx.strokeStyle = isHurt ? '#fb7185' : '#0f172a';
    ctx.lineWidth = 10.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-25, 4);
    ctx.stroke();
    // Flipper
    const finGrad = ctx.createLinearGradient(-24, 0, -52, 8);
    finGrad.addColorStop(0, '#fbbf24');
    finGrad.addColorStop(1, '#f97316');
    ctx.fillStyle = finGrad;
    ctx.beginPath();
    ctx.moveTo(-23, 3);
    ctx.quadraticCurveTo(-39, -4, -52, 1);
    ctx.quadraticCurveTo(-48, 12, -25, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // --- Head, diving hood, face, and goggles ---
    ctx.save();
    ctx.translate(27, -4);

    // Diving hood
    ctx.fillStyle = isHurt ? '#fda4af' : '#1e293b';
    ctx.beginPath();
    ctx.arc(0, 0, 14.5, 0, Math.PI * 2);
    ctx.fill();

    // Face skin area inside hood
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(4, 1, 10.5, -Math.PI * 0.48, Math.PI * 0.48);
    ctx.fill();

    // Diving mask frame & glowing cyan lens
    ctx.fillStyle = '#0284c7';
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2;
    this.roundRect(ctx, 1, -8.5, 14.5, 10.5, 4.5);
    ctx.fill();
    ctx.stroke();

    // Lens glass gradient & glint
    const lensGrad = ctx.createLinearGradient(2, -8, 14, 2);
    lensGrad.addColorStop(0, '#bae6fd');
    lensGrad.addColorStop(1, '#38bdf8');
    ctx.fillStyle = lensGrad;
    this.roundRect(ctx, 2.5, -7, 11.5, 7.5, 3.2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.beginPath();
    ctx.ellipse(6.5, -5, 3.2, 1.5, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Mouth regulator mouthpiece
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(11, 6, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(12.2, 6, 1.6, 0, Math.PI * 2);
    ctx.fill();

    // Rising regulator bubbles
    for (let i = 0; i < 3; i++) {
      const phase = ((t * 32 + i * 13) % 38);
      const bx = 14 + Math.sin(t * 4 + i * 2) * 4;
      const by = 2 - phase;
      const br = 2.8 - phase * 0.04;
      ctx.fillStyle = `rgba(224, 242, 254, ${Math.max(0.15, 0.85 - phase / 42)})`;
      ctx.beginPath();
      ctx.arc(bx, by, Math.max(1.2, br), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // --- Front arm extending slightly forward with glowing electric wrist band ---
    ctx.strokeStyle = isHurt ? '#fb7185' : '#0f172a';
    ctx.lineWidth = 7.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(8, 5);
    ctx.quadraticCurveTo(20, 12, 31, 6);
    ctx.stroke();

    // Glowing electric pulse gauntlet (visual source of the math lightning!)
    ctx.fillStyle = isZapping ? '#fef08a' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(32, 5.5, isZapping ? 6.2 : 4.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /**
   * Expressive, sleek illustrated shark (swimming right -> left), uniformly scaled.
   */
  private drawShark(
    ctx: CanvasRenderingContext2D,
    shark: SharkEntity,
    t: number,
    sx: number,
    sy: number,
    scale: number,
  ): void {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(scale, scale);

    const isZapped = shark.state === 'zapped';
    const isDanger = shark.state === 'swimming' && shark.x < DANGER_ZONE_X;

    if (isZapped) {
      ctx.translate((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9);
      ctx.globalAlpha = Math.max(0.25, shark.stateTimer / 0.52);
    }

    const tailWag = Math.sin(shark.swimPhase) * 11;

    // Distinct reef/ocean shark palettes
    const palettes = [
      { top: '#334155', mid: '#475569', belly: '#e2e8f0', fin: '#1e293b' },
      { top: '#1e3a5f', mid: '#2b547e', belly: '#dbeafe', fin: '#172554' },
      { top: '#2d3f4f', mid: '#445d72', belly: '#e0f2fe', fin: '#1e293b' },
    ];
    const pal = palettes[shark.variant % palettes.length];

    // Danger glow when approaching diver
    if (isDanger) {
      ctx.save();
      ctx.shadowColor = '#fb7185';
      ctx.shadowBlur = 22;
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.6)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(2, 0, 86, 36, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const topColor = isZapped
      ? Math.floor(t * 28) % 2 === 0
        ? '#38bdf8'
        : '#fef08a'
      : pal.top;
    const midColor = isZapped ? '#7dd3fc' : pal.mid;
    const bellyColor = isZapped ? '#f0f9ff' : pal.belly;
    const finColor = isZapped ? '#0284c7' : pal.fin;

    // --- Crescent tail fin (asymmetric: upper lobe longer like a real shark) ---
    ctx.fillStyle = finColor;
    ctx.beginPath();
    ctx.moveTo(64, -3);
    ctx.quadraticCurveTo(88, -14, 108, -36 + tailWag);
    ctx.quadraticCurveTo(93, -8, 86, 2 + tailWag * 0.45);
    ctx.quadraticCurveTo(92, 14, 100, 26 + tailWag * 0.8);
    ctx.quadraticCurveTo(80, 14, 64, 6);
    ctx.closePath();
    ctx.fill();

    // --- Swept-back dorsal fin ---
    ctx.fillStyle = finColor;
    ctx.beginPath();
    ctx.moveTo(-12, -23);
    ctx.quadraticCurveTo(4, -60, 22, -56);
    ctx.quadraticCurveTo(16, -34, 28, -21);
    ctx.closePath();
    ctx.fill();

    // Small second dorsal & pelvic fin
    ctx.beginPath();
    ctx.moveTo(42, -16);
    ctx.lineTo(52, -26);
    ctx.lineTo(56, -12);
    ctx.closePath();
    ctx.fill();

    // --- Main muscular body with vertical gradient ---
    const bodyGrad = ctx.createLinearGradient(0, -32, 0, 28);
    bodyGrad.addColorStop(0, topColor);
    bodyGrad.addColorStop(0.55, midColor);
    bodyGrad.addColorStop(1, bellyColor);

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-88, 2); // Pointed snout
    ctx.quadraticCurveTo(-64, -24, -22, -28); // Forehead & back
    ctx.quadraticCurveTo(28, -30, 72, -3); // Taper to tail
    ctx.quadraticCurveTo(75, 2, 70, 7);
    ctx.quadraticCurveTo(28, 28, -20, 27); // Deep chest/belly
    ctx.quadraticCurveTo(-56, 26, -74, 14); // Lower jaw
    ctx.quadraticCurveTo(-84, 9, -88, 2);
    ctx.closePath();
    ctx.fill();

    // Crisp countershaded white underbelly
    ctx.fillStyle = bellyColor;
    ctx.beginPath();
    ctx.moveTo(-76, 11);
    ctx.quadraticCurveTo(-36, 16, 10, 14);
    ctx.quadraticCurveTo(44, 12, 66, 5);
    ctx.quadraticCurveTo(30, 26, -18, 26);
    ctx.quadraticCurveTo(-54, 25, -76, 11);
    ctx.closePath();
    ctx.fill();

    // Subtle dorsal rim light from sun above
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-76, -5);
    ctx.quadraticCurveTo(-24, -27, 46, -15);
    ctx.stroke();

    // --- Pectoral fin (overlapping lower flank) ---
    ctx.fillStyle = finColor;
    ctx.beginPath();
    ctx.moveTo(-20, 15);
    ctx.quadraticCurveTo(-4, 44, 14, 42);
    ctx.quadraticCurveTo(10, 26, 18, 17);
    ctx.closePath();
    ctx.fill();

    // --- Gill slits ---
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let g = 0; g < 3; g++) {
      const gx = -38 + g * 5.5;
      ctx.beginPath();
      ctx.moveTo(gx, -4);
      ctx.quadraticCurveTo(gx + 2, 3, gx, 10);
      ctx.stroke();
    }

    // --- Open predator mouth + sharp white teeth ---
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-78, 9);
    ctx.quadraticCurveTo(-62, 12, -48, 11);
    ctx.quadraticCurveTo(-56, 21, -74, 15);
    ctx.closePath();
    ctx.fill();

    // Teeth row
    ctx.fillStyle = '#f8fafc';
    for (let i = 0; i < 4; i++) {
      const tx = -72 + i * 5.2;
      ctx.beginPath();
      ctx.moveTo(tx, 10.5);
      ctx.lineTo(tx + 2.4, 15.2);
      ctx.lineTo(tx + 4.6, 10.8);
      ctx.closePath();
      ctx.fill();
    }

    // Nostril
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(-74, 1, 2.2, 1.2, -0.3, 0, Math.PI * 2);
    ctx.fill();

    // --- Expressive shark eye ---
    if (isZapped) {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-62, -10);
      ctx.lineTo(-53, -1);
      ctx.moveTo(-53, -10);
      ctx.lineTo(-62, -1);
      ctx.stroke();
    } else {
      // White sclera
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-58, -5.5, 5.8, 0, Math.PI * 2);
      ctx.fill();
      // Pupil looking toward diver
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-59.8, -5.5, 3, 0, Math.PI * 2);
      ctx.fill();
      // Eye glint
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-60.8, -7, 1.1, 0, Math.PI * 2);
      ctx.fill();
      // Determined brow ridge
      ctx.strokeStyle = topColor;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-65, -10);
      ctx.lineTo(-52, -12.5);
      ctx.stroke();
    }

    // Electric crackles when zapped
    if (isZapped) {
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + t * 15;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 28, Math.sin(a) * 16);
        ctx.lineTo(Math.cos(a + 0.3) * 52, Math.sin(a + 0.3) * 28);
        ctx.lineTo(Math.cos(a + 0.1) * 72, Math.sin(a + 0.1) * 36);
        ctx.stroke();
      }
    }

    // --- GR-005: Crisp, non-stretched math badge centered on shark's broad flank ---
    const text = shark.question.displayText;
    ctx.font = '700 20px "JetBrains Mono", monospace';
    const textWidth = ctx.measureText(text).width;
    const pillW = Math.max(82, textWidth + 24);
    const pillH = 34;
    const pillCenterX = 12;
    const pillX = pillCenterX - pillW / 2;
    const pillY = -pillH / 2 - 2;

    ctx.fillStyle = isZapped ? '#0284c7' : 'rgba(8, 22, 38, 0.92)';
    ctx.strokeStyle = isDanger ? '#fb7185' : isZapped ? '#fde047' : '#38bdf8';
    ctx.lineWidth = 2.2;
    this.roundRect(ctx, pillX, pillY, pillW, pillH, 11);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, pillCenterX, -1);

    ctx.restore();
  }

  private drawElectricBolts(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    scaleX: number,
    scaleY: number,
    spriteScale: number,
  ): void {
    ctx.save();
    for (const bolt of engine.bolts) {
      const alpha = Math.max(0, bolt.life / bolt.maxLife);

      ctx.strokeStyle = `rgba(56, 189, 248, ${alpha * 0.85})`;
      ctx.lineWidth = 9 * spriteScale;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      bolt.segments.forEach((pt, i) => {
        const px = pt.x * scaleX;
        const py = pt.y * scaleY;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();

      ctx.strokeStyle = `rgba(254, 249, 195, ${alpha})`;
      ctx.lineWidth = 3 * spriteScale;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawParticles(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    scaleX: number,
    scaleY: number,
    spriteScale: number,
  ): void {
    ctx.save();
    for (const p of engine.particles) {
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x * scaleX, p.y * scaleY, Math.max(1.5, p.radius * spriteScale), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawFloatingTexts(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    scaleX: number,
    scaleY: number,
    spriteScale: number,
  ): void {
    ctx.save();
    for (const ft of engine.floatingTexts) {
      const alpha = Math.min(1, ft.life / (ft.maxLife * 0.6));
      ctx.globalAlpha = alpha;
      const fontSize = Math.max(13, Math.round(18 * ft.scale * spriteScale));
      ctx.font = `700 ${fontSize}px "Fredoka", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const px = ft.x * scaleX;
      const py = ft.y * scaleY;
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.85)';
      ctx.lineWidth = 4;
      ctx.strokeText(ft.text, px, py);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, px, py);
    }
    ctx.restore();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}
