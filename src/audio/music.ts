export type Theme = 'A' | 'B';

const TRACKS: Record<Theme, string> = {
  A: 'music/Gemstone-Combo.m4a',
  B: 'music/Crystal-Cascade.m4a',
};

const VOLUME = 0.4;
const DANGER_RATE = 1.5;

type PitchElement = HTMLAudioElement & {
  preservesPitch?: boolean;
  webkitPreservesPitch?: boolean;
  mozPreservesPitch?: boolean;
};

/**
 * One looping track at a time. The player is an HTMLAudio element so the
 * browser can stream the long file. It stays in the page because iOS is
 * happier with media that is attached to the document.
 */
export class Music {
  private el: HTMLAudioElement | null = null;
  private loaded: Theme | null = null;
  private theme: Theme = 'A';
  private enabled = true;
  private danger = false;

  setEnabled(value: boolean): void {
    this.enabled = value;
    if (value) this.play();
    else this.el?.pause();
  }

  setTheme(theme: Theme): void {
    if (this.theme === theme) return;
    this.theme = theme;
    if (this.enabled) this.play();
    else this.el?.pause();
  }

  setDanger(value: boolean): void {
    if (this.danger === value) return;
    this.danger = value;
    if (this.el) this.applyRate(this.el);
  }

  /** Called from a gesture. Browsers block audio until one arrives. */
  unlock(): void {
    if (this.enabled) this.play();
  }

  destroy(): void {
    const el = this.el;
    if (!el) return;
    el.pause();
    el.removeAttribute('src');
    el.load();
    el.remove();
    this.el = null;
    this.loaded = null;
  }

  private play(): void {
    if (!this.enabled || typeof document === 'undefined') return;
    const el = this.ensure();
    if (this.loaded !== this.theme) {
      this.loaded = this.theme;
      el.src = this.url();
      el.load();
      this.applyRate(el);
    }
    const result = el.play();
    if (result) result.catch(() => {
      /* The next gesture will try again. */
    });
  }

  private ensure(): HTMLAudioElement {
    if (this.el) return this.el;
    const el = new Audio();
    el.loop = true;
    el.preload = 'auto';
    el.volume = VOLUME;
    el.hidden = true;
    el.setAttribute('aria-hidden', 'true');
    this.applyRate(el);
    document.body.appendChild(el);
    this.el = el;
    return el;
  }

  private url(): string {
    return new URL(TRACKS[this.theme], document.baseURI).href;
  }

  private applyRate(el: HTMLAudioElement): void {
    const media = el as PitchElement;
    if ('preservesPitch' in media) media.preservesPitch = true;
    if ('webkitPreservesPitch' in media) media.webkitPreservesPitch = true;
    if ('mozPreservesPitch' in media) media.mozPreservesPitch = true;
    el.playbackRate = this.danger ? DANGER_RATE : 1;
  }
}
