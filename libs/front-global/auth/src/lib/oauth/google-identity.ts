/** The subset of Google Identity Services used for the sign-in button. */
export interface GoogleIdentityApi {
  initialize(config: {
    client_id: string;
    callback: (response: { credential?: string }) => void;
    ux_mode?: 'popup' | 'redirect';
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
  }): void;
  renderButton(
    parent: HTMLElement,
    options: {
      type?: 'standard' | 'icon';
      theme?: 'outline' | 'filled_blue' | 'filled_black';
      size?: 'large' | 'medium' | 'small';
      text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
      shape?: 'rectangular' | 'pill' | 'circle' | 'square';
      logo_alignment?: 'left' | 'center';
      width?: number;
      locale?: string;
    }
  ): void;
}

const SCRIPT_URL = 'https://accounts.google.com/gsi/client';
let loading: Promise<GoogleIdentityApi> | undefined;

/** True once the script is on the page, meaning the user already chose to contact Google. */
export function isGoogleIdentityLoaded(): boolean {
  return !!(window as any).google?.accounts?.id;
}

/** Loads the Google Identity Services script once per page. */
export function loadGoogleIdentity(): Promise<GoogleIdentityApi> {
  const existing = (window as any).google?.accounts?.id;
  if (existing) {
    return Promise.resolve(existing);
  }
  loading ??= new Promise<GoogleIdentityApi>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      const api = (window as any).google?.accounts?.id;
      if (api) {
        resolve(api);
      } else {
        reject(new Error('Google Identity Services did not initialise'));
      }
    };
    script.onerror = () => {
      loading = undefined;
      script.remove();
      reject(new Error('Google Identity Services could not be loaded'));
    };
    document.head.appendChild(script);
  });
  return loading;
}

export interface GoogleButtonOptions {
  clientId: string;
  host: HTMLElement;
  text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
  /** The site's current theme; the dark variant suits dark backgrounds. */
  theme?: 'dark' | 'light';
  /** Receives the ID token; called outside Angular's zone. */
  onCredential: (credential: string) => void;
}

/**
 * Renders Google's branded button into `host`. Google keeps a single callback
 * per page, so only one button should be active at a time.
 */
export async function renderGoogleButton(
  options: GoogleButtonOptions
): Promise<void> {
  const google = await loadGoogleIdentity();
  google.initialize({
    client_id: options.clientId,
    ux_mode: 'popup',
    auto_select: false,
    callback: (response) => {
      if (response.credential) {
        options.onCredential(response.credential);
      }
    },
  });
  google.renderButton(options.host, {
    type: 'standard',
    theme: options.theme === 'dark' ? 'filled_black' : 'outline',
    size: 'large',
    text: options.text ?? 'continue_with',
    shape: 'rectangular',
    logo_alignment: 'center',
    // Google accepts 200-400px and does not resize afterwards.
    width: Math.max(200, Math.min(400, options.host.offsetWidth || 400)),
  });
}
