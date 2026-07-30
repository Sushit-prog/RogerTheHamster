export class Hamster {
  private element: HTMLElement;
  private onClickCallback: (() => void) | null = null;

  constructor(element: HTMLElement) {
    this.element = element;

    this.element.addEventListener('click', () => {
      this.bounce();
      this.onClickCallback?.();
    });

    this.element.addEventListener('mouseenter', () => {
      this.element.style.cursor = 'pointer';
    });
  }

  onClick(callback: () => void) {
    this.onClickCallback = callback;
  }

  bounce() {
    this.element.style.animation = 'none';
    this.element.offsetHeight;
    this.element.style.animation = 'float 3s ease-in-out infinite';
  }

  setHappy() {
    const face = this.element.querySelectorAll('.face');
  }
}
