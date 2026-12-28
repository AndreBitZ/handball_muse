// Bloco F: declaracoes de plataforma que a lib DOM nao cobre (Safari,
// service worker, erros enriquecidos). So tipos: nada disto e servido.
interface Window {
  webkitAudioContext?: typeof AudioContext;
  SpeechRecognition?: any;
  webkitSpeechRecognition?: any;
  registration?: ServiceWorkerRegistration;
  skipWaiting?: () => Promise<void>;
  clients?: Clients;
  __hmCheckSwUpdate?: (manual?: boolean, force?: boolean) => Promise<boolean>;
  __hmForceUpdate?: (target?: string) => Promise<boolean>;
  __hmNotifyUpdate?: (target: string) => void;
}
interface Error {
  code?: string | number;
  status?: number;
  systematic?: boolean;
  validationReport?: any;
  fragmentKey?: string;
  duplicateName?: string;
  duplicateIds?: string[];
}
interface Event {
  request?: Request;
  respondWith?: (response: Response | Promise<Response>) => void;
  waitUntil?: (promise: Promise<any>) => void;
}
interface HTMLVideoElement {
  audioTracks?: any;
  mozCaptureStream?: () => MediaStream;
  captureStream?: (frameRate?: number) => MediaStream;
}
interface HTMLMediaElement {
  mozCaptureStream?: () => MediaStream;
  captureStream?: (frameRate?: number) => MediaStream;
}
// A app consulta controlos conhecidos por id/selector; querySelector
// devolve Element generico. Estas propriedades sao as que os ecras leem
// nesses controlos (botao/input/select/video), declaradas uma vez aqui
// em vez de casts repetidos em centenas de sitios de leitura.
interface Element {
  dataset: DOMStringMap;
  style: CSSStyleDeclaration;
  hidden: boolean;
  value: any;
  checked: boolean;
  disabled: boolean;
  selectionStart: number | null;
  selectionEnd: number | null;
  offsetParent: Element | null;
  onclick: ((event: MouseEvent) => any) | null;
  onchange: ((event: Event) => any) | null;
  onkeydown: ((event: KeyboardEvent) => any) | null;
  focus(options?: FocusOptions): void;
  click(): void;
}
interface HTMLElement {
  value: any;
  checked: boolean;
  disabled: boolean;
  open: boolean;
  src: string;
  currentTime: number;
  readyState: number;
  play(): Promise<void>;
  pause(): void;
}
interface EventTarget {
  dataset: DOMStringMap;
  value: any;
  tagName: string;
  closest(selector: string): Element | null;
  remove(): void;
  hasAttribute(name: string): boolean;
}
