export class SpeechBubble {
  private element: HTMLElement;
  private contentElement: HTMLElement;

  constructor(element: HTMLElement) {
    this.element = element;
    this.contentElement = document.getElementById('speech-content')!;

    this.element.addEventListener('click', () => {
      this.hide();
    });
  }

  show(text: string, provider?: string, isError?: boolean) {
    this.element.classList.toggle('error', !!isError);
    this.element.classList.remove('hidden');
    this.contentElement.innerHTML = this.renderMarkdown(text) + (provider ? `<div class="provider-tag">via ${provider}</div>` : '');
  }

  showLoading(isFollowUp: boolean = false) {
    this.element.classList.remove('error');
    this.element.classList.remove('hidden');
    if (isFollowUp) {
      this.contentElement.innerHTML += '<div class="follow-up thinking"><em>Thinking...</em></div>';
    } else {
      this.contentElement.innerHTML = '<em>Thinking...</em>';
    }
  }

  appendFollowUp(question: string, answer: string, provider?: string) {
    this.element.classList.remove('error');
    const thinkingEl = this.contentElement.querySelector('.follow-up.thinking');
    if (thinkingEl) {
      thinkingEl.remove();
    }
    const qaHtml = `
      <div class="follow-up">
        <div class="qa-prompt"><strong>You:</strong> ${this.escapeHtml(question)}</div>
        <div class="qa-answer"><strong>Hamster:</strong> ${this.renderMarkdown(answer)}${provider ? ` <span class="provider-tag">via ${provider}</span>` : ''}</div>
      </div>
    `;
    this.contentElement.innerHTML += qaHtml;
    this.element.classList.remove('hidden');
    this.contentElement.scrollTop = this.contentElement.scrollHeight;
  }

  hasContent(): boolean {
    return !this.element.classList.contains('hidden') && this.contentElement.innerHTML.trim().length > 0;
  }

  hide() {
    this.element.classList.add('hidden');
    this.element.classList.remove('error');
  }

  private renderMarkdown(text: string): string {
    let html = this.escapeHtml(text);

    html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (_, _lang, code) => {
      const escaped = this.escapeHtml(code.trim());
      return `<pre><code>${escaped}</code></pre>`;
    });

    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

    html = html.replace(/^\- (.+)$/gm, '<li>$1</li>');
    html = html.replace(/(<li>.*<\/li>\n?)+/g, '<ul>$&</ul>');

    html = html.replace(/^(\d+)\. (.+)$/gm, '<li>$2</li>');
    html = html.replace(/(<li>.*<\/li>\n?)+/g, (match) => {
      if (!match.startsWith('<ul>')) {
        return `<ol>${match}</ol>`;
      }
      return match;
    });

    const paragraphs = html.split(/\n\n+/);
    html = paragraphs
      .map((p) => {
        const trimmed = p.trim();
        if (!trimmed) return '';
        if (trimmed.startsWith('<pre>') || trimmed.startsWith('<ul>') || trimmed.startsWith('<ol>')) {
          return trimmed;
        }
        if (trimmed.startsWith('<li>')) return trimmed;
        return `<p>${trimmed}</p>`;
      })
      .join('');

    html = html.replace(/<p><\/p>/g, '');

    return html;
  }

  private escapeHtml(text: string): string {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
    };
    return text.replace(/[&<>"]/g, (c) => map[c]);
  }
}
