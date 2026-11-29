import {
  AfterViewInit,
  Component,
  ElementRef,
  computed,
  effect,
  OnDestroy,
  OnInit,
  output,
  viewChild,
  signal,
  input,
  model,
} from '@angular/core';
import { UconsoleService } from '@lotus/front-global/debug-tools';
import { ThemeManager } from '@lotus/front-global/theme-management';
import { Placement } from '../placement';
import { OverlayPanelComponent } from '@lotus/front-global/overlay-panel';

export interface DrawnStrokeEvent {
  size: number;
  canvasParentElement: HTMLElement;
  /** Çizginin ekran (client) koordinatlarındaki sınırları. */
  coordinates: { x: number; y: number; width: number; height: number };
}

/** Cihaz pikseli cinsinden dikdörtgen. */
interface PixelRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Bir işlemin geri alınabilmesi için yalnızca değişen bölgenin öncesi ve sonrası saklanır.
 * `after` null ise bölge redo sırasında temizlenir (tümünü sil işlemi).
 */
interface HistoryPatch extends PixelRect {
  before: ImageData;
  after: ImageData | null;
}

interface StrokeBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

@Component({
  selector: 'lotus-web-drawable-canvas',
  templateUrl: './drawable-canvas.component.html',
  styleUrls: ['./drawable-canvas.component.scss'],
  standalone: false,
})
export class DrawableCanvasComponent
  implements OnInit, AfterViewInit, OnDestroy {
  readonly height = input<number>(0);
  readonly safeTop = input('0px');
  readonly requestExitDrawMode = output<void>();
  readonly placementChange = output<Placement>();
  readonly newPathInsert = output<DrawnStrokeEvent>();
  readonly click = output<TouchEvent | MouseEvent>();
  readonly canvasWrap = viewChild<ElementRef<HTMLElement>>('canvas');

  readonly overlaySettingsOverlay = viewChild<OverlayPanelComponent>(
    'overlaySettingsOverlay'
  );
  readonly colorPickerInput =
    viewChild<ElementRef<HTMLInputElement>>('colorPickerInput');
  readonly INITIAL_PEN_SIZE = 10;
  readonly INITIAL_PEN_HIGHLIGHTER = 20;
  readonly MARKER_COLOR = '#fff700';
  /** Geri alınabilecek en fazla işlem sayısı. */
  readonly MAX_HISTORY = 10;
  /** iOS gibi tarayıcıların canvas alan sınırına takılmamak için üst sınır. */
  private readonly MAX_CANVAS_PIXELS = 12_000_000;
  private readonly MAX_CANVAS_DIMENSION = 16_384;
  private readonly MAX_PIXEL_RATIO = 2;

  // Signals
  currentColor = model<string>('#000000');
  size = model<number>(this.INITIAL_PEN_SIZE);
  opacity = model<number>(100);
  drawMode = signal<'ERASER' | 'PEN' | 'SCROLL'>('PEN');
  isPenOnly = model<boolean>(localStorage.getItem('pen-only-mode') === 'true');
  placement = signal<Placement>('bottom');
  multiTouch = signal<boolean>(false);
  canUndo = signal(false);
  canRedo = signal(false);
  // son 3 renk, default olarak siyah (dark tema ise beyaz), mavi, kırmızı ve sarı gelecek
  recentColors = signal<string[]>([
    this.penColorByTheme(),
    '#0000FF',
    '#FF0000',
    '#FFFF00',
  ]);

  // Canvas durumu
  private mainCanvas?: HTMLCanvasElement;
  private mainCtx?: CanvasRenderingContext2D;
  /** Kalem çizgisi bitene kadar opak olarak buraya çizilir; görünür şeffaflık CSS opacity ile verilir. */
  private previewCanvas?: HTMLCanvasElement;
  private previewCtx?: CanvasRenderingContext2D;
  /** Silgi başlarken ana canvas'ın kopyası; undo için "önceki" bölge buradan okunur. */
  private eraseBackupCanvas?: HTMLCanvasElement;
  private pixelRatio = 1;
  private cssWidth = 0;
  private cssHeight = 0;
  private undoStack: HistoryPatch[] = [];
  private redoStack: HistoryPatch[] = [];
  /** Çizim içeren bölgenin cihaz pikseli sınırları; "tümünü sil" geçmişini küçük tutmak için. */
  private contentRect?: PixelRect;

  isTouchScreen = 'ontouchstart' in window;
  drawStarted = false;
  anyMotion = false;
  resizeObs?: ResizeObserver;
  private resizeListener?: () => void;
  private strokeBounds?: StrokeBounds;
  /** Fosforlu kalem tek path olarak yeniden çizildiği için noktaları tutulur. */
  private strokePoints: { x: number; y: number }[] = [];
  private activeLineCap: CanvasLineCap = 'round';

  // Computed
  cursorStyle = computed(() =>
    this.drawMode() === 'ERASER' ? 'not-allowed' : 'crosshair'
  );
  isPenWithMarker = computed(
    () => this.drawMode() === 'PEN' && this.currentColor() === this.MARKER_COLOR
  );
  isPenWithoutMarker = computed(
    () => this.drawMode() === 'PEN' && this.currentColor() !== this.MARKER_COLOR
  );
  penPressureBefor = 0;
  positionBefore?: { x: number; y: number };

  constructor(
    private uConsole: UconsoleService,
    private themeMan: ThemeManager
  ) {
    // Initialize currentColor based on theme
    this.currentColor.set(this.penColorByTheme());
    effect(() => {
      this.height();
      this.resizeCanvas();
    });
  }

  ngOnDestroy(): void {
    this.resizeObs?.disconnect();
    if (this.resizeListener) {
      window.removeEventListener('resize', this.resizeListener);
    }
  }

  ngAfterViewInit(): void {
    this.initializeCanvas();
    this.resizeListener = () => this.resizeCanvas();
    window.addEventListener('resize', this.resizeListener);
  }

  ngOnInit(): void {
    const savedPlacement =
      (localStorage.getItem('drawing-bar-placement') as Placement) || 'bottom';
    this.placement.set(savedPlacement);
  }

  insertRecentColor(color: string) {
    if (this.recentColors().includes(color)) {
      return;
    }
    this.recentColors.update((colors) => {
      colors.unshift(color);
      return colors.slice(0, 5);
    });
  }

  setColorDirectly(color: string) {
    if (this.drawMode() !== "ERASER" && this.currentColor() === color) {
      this.openColorPicker();
      return;
    }
    this.currentColor.set(color);
    if (this.drawMode() === "ERASER") {
      this.setPenRaw();
    }
  }

  setColor($event: Event) {
    const input = $event.target as HTMLInputElement;
    this.currentColor.set(input.value);
    if (this.drawMode() === "ERASER") {
      this.setPenRaw();
    }
  }

  updateSize(event: Event) {
    this.size.set((event.target as HTMLInputElement).valueAsNumber);
  }

  updateOpacity(event: Event) {
    this.opacity.set((event.target as HTMLInputElement).valueAsNumber);
  }

  initializeCanvas() {
    const wrap = this.canvasWrap()?.nativeElement;
    if (!wrap || this.mainCanvas) {
      return;
    }

    this.mainCanvas = document.createElement('canvas');
    this.mainCanvas.className = 'draw-layer';
    this.mainCanvas.tabIndex = 0;
    this.mainCtx = this.mainCanvas.getContext('2d')!;

    this.previewCanvas = document.createElement('canvas');
    this.previewCanvas.className = 'draw-layer preview-layer';
    this.previewCtx = this.previewCanvas.getContext('2d')!;

    this.resizeCanvas();

    this.resizeObs = new ResizeObserver(() => this.resizeCanvas());
    const parentEl = wrap.parentElement?.parentElement;
    if (parentEl) {
      this.resizeObs.observe(parentEl);
    }

    const canvas = this.mainCanvas;
    canvas.addEventListener('pointerdown', (e) => this.pointerStart(e));
    canvas.addEventListener('pointermove', (e) => this.pointerMove(e));
    canvas.addEventListener('pointerup', (e) => this.pointerUp(e));
    canvas.addEventListener('pointercancel', (e) => this.pointerUp(e));

    const touchHandler = (e: TouchEvent) => {
      this.multiTouch.set(e.touches.length > 1);
      if (this.drawStarted || !this.isPenOnly()) {
        e.preventDefault();
      }
    };
    canvas.addEventListener('touchstart', touchHandler);
    canvas.addEventListener('touchend', touchHandler);
    canvas.addEventListener('touchmove', touchHandler);

    wrap.appendChild(canvas);
    wrap.appendChild(this.previewCanvas);
  }

  setPlacement(newPlacement: Placement) {
    this.placement.set(newPlacement);
    this.placementChange.emit(newPlacement);
    localStorage.setItem('drawing-bar-placement', newPlacement);
    this.overlaySettingsOverlay()?.hideDialog();
  }

  keyDown($event: KeyboardEvent) {
    if (!$event.ctrlKey && !$event.metaKey) {
      return;
    }
    const key = $event.key.toLowerCase();
    if (key === 'z' && !$event.shiftKey) {
      this.undo();
    } else if (key === 'y' || (key === 'z' && $event.shiftKey)) {
      this.redo();
    }
  }

  sendExitRequest() {
    this.requestExitDrawMode.emit();
  }

  clear() {
    const ctx = this.mainCtx;
    if (!ctx || !this.contentRect) {
      return;
    }
    const rect = this.contentRect;
    const before = ctx.getImageData(rect.x, rect.y, rect.w, rect.h);
    ctx.clearRect(rect.x, rect.y, rect.w, rect.h);
    this.contentRect = undefined;
    this.pushHistory({ ...rect, before, after: null });
  }

  /** Çizimi ve geçmişi geri alınamaz şekilde sıfırlar (örn. soru değişince). */
  reinit() {
    if (this.mainCanvas && this.mainCtx) {
      this.mainCtx.clearRect(0, 0, this.mainCanvas.width, this.mainCanvas.height);
    }
    if (this.previewCanvas && this.previewCtx) {
      this.previewCtx.setTransform(1, 0, 0, 1, 0, 0);
      this.previewCtx.clearRect(0, 0, this.previewCanvas.width, this.previewCanvas.height);
    }
    this.drawStarted = false;
    this.positionBefore = undefined;
    this.strokeBounds = undefined;
    this.contentRect = undefined;
    this.eraseBackupCanvas = undefined;
    this.resetHistory();
  }

  undo() {
    const patch = this.undoStack.pop();
    if (!patch || !this.mainCtx) {
      return;
    }
    this.mainCtx.putImageData(patch.before, patch.x, patch.y);
    this.contentRect = this.unionRect(this.contentRect, patch);
    this.redoStack.push(patch);
    this.updateHistoryAbilities();
  }

  redo() {
    const patch = this.redoStack.pop();
    if (!patch || !this.mainCtx) {
      return;
    }
    if (patch.after) {
      this.mainCtx.putImageData(patch.after, patch.x, patch.y);
      this.contentRect = this.unionRect(this.contentRect, patch);
    } else {
      this.mainCtx.clearRect(patch.x, patch.y, patch.w, patch.h);
    }
    this.undoStack.push(patch);
    this.updateHistoryAbilities();
  }

  setMarker() {
    this.drawMode.set('PEN');
    this.activeLineCap = 'butt';
    this.size.set(this.INITIAL_PEN_SIZE);
    this.opacity.set(75);
    this.currentColor.set(this.MARKER_COLOR);
  }

  setPenRaw() {
    this.drawMode.set('PEN');
    this.activeLineCap = 'round';
  }

  setPen() {
    this.setPenRaw();
    this.size.set(this.INITIAL_PEN_SIZE);
    this.opacity.set(100);
    this.currentColor.set(this.penColorByTheme());
  }

  private penColorByTheme(): string {
    return this.themeMan.theme == 'dark' ? '#ffffff' : '#000000';
  }

  setEraser() {
    this.drawMode.set('ERASER');
  }

  setScroll() {
    this.drawMode.set('SCROLL');
  }

  /**
   * Canvas boyutunu görünür alana göre ayarlar. Sorunun altında ek karalama alanı
   * kalması için yükseklik içerik/pencere yüksekliğinin iki katıdır. Mevcut çizim korunur.
   */
  resizeCanvas() {
    const wrap = this.canvasWrap()?.nativeElement;
    const main = this.mainCanvas;
    const preview = this.previewCanvas;
    if (!wrap || !main || !preview || !this.mainCtx) {
      return;
    }

    const cssWidth = Math.ceil(wrap.clientWidth || window.innerWidth);
    const cssHeight = Math.ceil(
      Math.max(this.height() ?? 0, window.innerHeight) * 2
    );
    const ratio = this.calculatePixelRatio(cssWidth, cssHeight);
    const pixelWidth = Math.floor(cssWidth * ratio);
    const pixelHeight = Math.floor(cssHeight * ratio);

    if (
      cssWidth === this.cssWidth &&
      cssHeight === this.cssHeight &&
      pixelWidth === main.width &&
      pixelHeight === main.height
    ) {
      return;
    }

    // Canvas boyutu değişince içerik silinir; önce kopyalayıp sonra geri çiziyoruz.
    let snapshot: HTMLCanvasElement | undefined;
    if (main.width > 0 && main.height > 0 && this.contentRect) {
      snapshot = document.createElement('canvas');
      snapshot.width = main.width;
      snapshot.height = main.height;
      snapshot.getContext('2d')!.drawImage(main, 0, 0);
    }

    const ratioChanged = ratio !== this.pixelRatio;
    const scaleFactor = ratio / this.pixelRatio;
    this.pixelRatio = ratio;
    this.cssWidth = cssWidth;
    this.cssHeight = cssHeight;

    for (const canvas of [main, preview]) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      canvas.style.width = cssWidth + 'px';
      canvas.style.height = cssHeight + 'px';
    }
    this.eraseBackupCanvas = undefined;

    if (snapshot) {
      if (ratioChanged) {
        this.mainCtx.drawImage(
          snapshot,
          0,
          0,
          snapshot.width * scaleFactor,
          snapshot.height * scaleFactor
        );
        // Kayıtlı bölgeler eski piksel oranına göre; artık geçersizler.
        this.resetHistory();
        this.contentRect = { x: 0, y: 0, w: pixelWidth, h: pixelHeight };
      } else {
        this.mainCtx.drawImage(snapshot, 0, 0);
      }
    }
    if (this.contentRect) {
      this.contentRect = this.clampRect(this.contentRect);
    }
  }

  private calculatePixelRatio(cssWidth: number, cssHeight: number): number {
    let ratio = Math.min(window.devicePixelRatio || 1, this.MAX_PIXEL_RATIO);
    const area = cssWidth * cssHeight;
    if (area > 0 && area * ratio * ratio > this.MAX_CANVAS_PIXELS) {
      ratio = Math.sqrt(this.MAX_CANVAS_PIXELS / area);
    }
    const largestSide = Math.max(cssWidth, cssHeight);
    if (largestSide * ratio > this.MAX_CANVAS_DIMENSION) {
      ratio = this.MAX_CANVAS_DIMENSION / largestSide;
    }
    return ratio;
  }

  // PointerEvents - Samsung S Pen desteği
  pointerStart(e: PointerEvent) {
    this.anyMotion = false;
    this.uConsole.setValue(
      'canvas draw',
      `pointerStart - Type: ${e.pointerType}`
    );
    // Sadece kalem modunda sadece pen tipine izin ver
    if (this.isPenOnly() && e.pointerType !== 'pen') {
      return;
    }
    if (this.drawStarted || !this.mainCtx) {
      return;
    }
    const mode = this.drawMode();
    if (mode !== 'PEN' && mode !== 'ERASER') {
      return;
    }

    e.preventDefault();
    this.mainCanvas?.setPointerCapture?.(e.pointerId);
    const point = this.determinePointer(e);
    this.drawStarted = true;
    this.positionBefore = point;
    this.penPressureBefor = 0;
    this.strokeBounds = undefined;
    this.strokePoints = [point];

    if (mode === 'PEN') {
      this.previewCanvas!.style.opacity = String(this.opacity() / 100);
      this.insertRecentColor(this.currentColor());
    } else {
      this.prepareEraseBackup();
      this.eraseSegment(point, point);
    }
  }

  pointerMove(e: PointerEvent) {
    if (
      !this.drawStarted ||
      (this.isPenOnly() && e.pointerType !== 'pen') ||
      !this.mainCtx
    ) {
      return;
    }

    this.anyMotion = true;
    this.uConsole.setValue(
      'canvas draw',
      `pointerMove - Type: ${e.pointerType}`
    );
    e.preventDefault();

    const point = this.determinePointer(e);
    const from = this.positionBefore ?? point;
    if (this.drawMode() === 'PEN' && this.isMarkerStroke()) {
      this.strokePoints.push(point);
      this.drawMarkerPath(from, point);
    } else if (this.drawMode() === 'PEN') {
      this.drawPenSegment(from, point, e.pressure);
    } else if (this.drawMode() === 'ERASER') {
      this.eraseSegment(from, point);
    }
    this.positionBefore = point;
  }

  pointerUp(e: PointerEvent) {
    if (!this.drawStarted) {
      return;
    }
    this.drawStarted = false;
    this.positionBefore = undefined;

    if (this.drawMode() === 'ERASER') {
      this.commitErase();
      if (!this.anyMotion) {
        this.click.emit(e);
      }
    } else if (this.anyMotion) {
      this.commitPenStroke();
    } else {
      this.click.emit(e);
    }
    this.anyMotion = false;
  }

  determinePointer(e: PointerEvent): { x: number; y: number } {
    const rect = this.canvasWrap()!.nativeElement.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  private drawPenSegment(
    from: { x: number; y: number },
    to: { x: number; y: number },
    rawPressure: number
  ) {
    const ctx = this.previewCtx;
    if (!ctx) {
      return;
    }
    const lineWidth = Math.max(
      rawPressure > 0 ? this.size() * rawPressure : this.size(),
      this.size() / 5
    );
    ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.lineCap = this.activeLineCap;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = this.currentColor();
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    this.penPressureBefor = lineWidth;
    this.extendStrokeBounds(from, to, lineWidth);
  }

  private isMarkerStroke(): boolean {
    return this.activeLineCap === 'butt';
  }

  /**
   * Fosforlu kalem: düz uçlu parçalar eklemlerde boşluk bırakacağı için tüm çizgi
   * her harekette tek path olarak, orta noktalardan geçen eğrilerle yeniden çizilir.
   */
  private drawMarkerPath(
    from: { x: number; y: number },
    to: { x: number; y: number }
  ) {
    const ctx = this.previewCtx;
    const points = this.strokePoints;
    if (!ctx || points.length < 2) {
      return;
    }
    const lineWidth = this.size();

    const previousRect = this.strokeBounds && this.boundsToPixelRect(this.strokeBounds);
    if (previousRect) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(previousRect.x, previousRect.y, previousRect.w, previousRect.h);
    }
    this.extendStrokeBounds(from, to, lineWidth);

    ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = this.currentColor();
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length - 1; i++) {
      const midX = (points[i].x + points[i + 1].x) / 2;
      const midY = (points[i].y + points[i + 1].y) / 2;
      ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
    }
    const last = points[points.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
  }

  private eraseSegment(
    from: { x: number; y: number },
    to: { x: number; y: number }
  ) {
    const ctx = this.mainCtx;
    if (!ctx) {
      return;
    }
    const lineWidth = this.eraserSize();
    ctx.save();
    ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.restore();
    this.extendStrokeBounds(from, to, lineWidth);
  }

  private eraserSize(): number {
    return Math.max(this.size() * 2, 16);
  }

  private prepareEraseBackup() {
    const main = this.mainCanvas!;
    if (
      !this.eraseBackupCanvas ||
      this.eraseBackupCanvas.width !== main.width ||
      this.eraseBackupCanvas.height !== main.height
    ) {
      this.eraseBackupCanvas = document.createElement('canvas');
      this.eraseBackupCanvas.width = main.width;
      this.eraseBackupCanvas.height = main.height;
    }
    const backupCtx = this.eraseBackupCanvas.getContext('2d')!;
    backupCtx.clearRect(0, 0, main.width, main.height);
    backupCtx.drawImage(main, 0, 0);
  }

  private commitPenStroke() {
    const ctx = this.mainCtx;
    const preview = this.previewCanvas;
    const rect = this.strokePixelRect();
    if (!ctx || !preview || !rect) {
      return;
    }

    const before = ctx.getImageData(rect.x, rect.y, rect.w, rect.h);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = this.opacity() / 100;
    ctx.drawImage(preview, rect.x, rect.y, rect.w, rect.h, rect.x, rect.y, rect.w, rect.h);
    ctx.restore();
    const after = ctx.getImageData(rect.x, rect.y, rect.w, rect.h);

    const previewCtx = this.previewCtx!;
    previewCtx.setTransform(1, 0, 0, 1, 0, 0);
    previewCtx.clearRect(rect.x, rect.y, rect.w, rect.h);

    this.contentRect = this.unionRect(this.contentRect, rect);
    this.pushHistory({ ...rect, before, after });
    this.emitStroke(rect);
  }

  private commitErase() {
    const ctx = this.mainCtx;
    const backup = this.eraseBackupCanvas;
    const rect = this.strokePixelRect();
    if (!ctx || !backup || !rect) {
      return;
    }
    const before = backup
      .getContext('2d')!
      .getImageData(rect.x, rect.y, rect.w, rect.h);
    const after = ctx.getImageData(rect.x, rect.y, rect.w, rect.h);
    this.pushHistory({ ...rect, before, after });
  }

  private emitStroke(rect: PixelRect) {
    const wrap = this.canvasWrap()!.nativeElement;
    const wrapRect = wrap.getBoundingClientRect();
    this.newPathInsert.emit({
      size: this.size(),
      canvasParentElement: wrap,
      coordinates: {
        x: wrapRect.left + rect.x / this.pixelRatio,
        y: wrapRect.top + rect.y / this.pixelRatio,
        width: rect.w / this.pixelRatio,
        height: rect.h / this.pixelRatio,
      },
    });
  }

  private extendStrokeBounds(
    from: { x: number; y: number },
    to: { x: number; y: number },
    lineWidth: number
  ) {
    const pad = lineWidth / 2 + 1;
    const b = this.strokeBounds ?? {
      minX: Infinity,
      minY: Infinity,
      maxX: -Infinity,
      maxY: -Infinity,
    };
    b.minX = Math.min(b.minX, from.x - pad, to.x - pad);
    b.minY = Math.min(b.minY, from.y - pad, to.y - pad);
    b.maxX = Math.max(b.maxX, from.x + pad, to.x + pad);
    b.maxY = Math.max(b.maxY, from.y + pad, to.y + pad);
    this.strokeBounds = b;
  }

  /** Çizgi sınırlarını canvas içine kırpılmış cihaz pikseli dikdörtgenine çevirir. */
  private strokePixelRect(): PixelRect | undefined {
    const b = this.strokeBounds;
    this.strokeBounds = undefined;
    this.strokePoints = [];
    if (!b) {
      return undefined;
    }
    return this.boundsToPixelRect(b);
  }

  private boundsToPixelRect(b: StrokeBounds): PixelRect | undefined {
    const r = this.pixelRatio;
    return this.clampRect({
      x: Math.floor(b.minX * r),
      y: Math.floor(b.minY * r),
      w: Math.ceil((b.maxX - b.minX) * r) + 2,
      h: Math.ceil((b.maxY - b.minY) * r) + 2,
    });
  }

  private clampRect(rect: PixelRect): PixelRect | undefined {
    const main = this.mainCanvas;
    if (!main) {
      return undefined;
    }
    const x = Math.max(0, rect.x);
    const y = Math.max(0, rect.y);
    const right = Math.min(main.width, rect.x + rect.w);
    const bottom = Math.min(main.height, rect.y + rect.h);
    if (right <= x || bottom <= y) {
      return undefined;
    }
    return { x, y, w: right - x, h: bottom - y };
  }

  private unionRect(a: PixelRect | undefined, b: PixelRect): PixelRect {
    if (!a) {
      return { x: b.x, y: b.y, w: b.w, h: b.h };
    }
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    return {
      x,
      y,
      w: Math.max(a.x + a.w, b.x + b.w) - x,
      h: Math.max(a.y + a.h, b.y + b.h) - y,
    };
  }

  private pushHistory(patch: HistoryPatch) {
    this.undoStack.push(patch);
    if (this.undoStack.length > this.MAX_HISTORY) {
      this.undoStack.shift();
    }
    this.redoStack = [];
    this.updateHistoryAbilities();
  }

  private resetHistory() {
    this.undoStack = [];
    this.redoStack = [];
    this.updateHistoryAbilities();
  }

  private updateHistoryAbilities() {
    this.canUndo.set(this.undoStack.length > 0);
    this.canRedo.set(this.redoStack.length > 0);
  }

  togglePenOnlyMode() {
    this.setPenOnlyMode(!this.isPenOnly());
  }

  setPenOnlyMode(value: boolean) {
    this.isPenOnly.set(value);
    localStorage.setItem('pen-only-mode', this.isPenOnly() ? 'true' : 'false');
  }

  openColorPicker() {
    this.colorPickerInput()?.nativeElement.click();
  }

  toggleOverlaySettings(event: Event) {
    this.overlaySettingsOverlay()?.toggleDialog(event as MouseEvent);
  }
}
