import { Peer, type DataConnection, type PeerOptions } from 'peerjs';

export type ConnectionStatus = 'connecting' | 'waiting' | 'connected' | 'full' | 'offline';

/** Time between two messages, in milliseconds. */
const SEND_INTERVAL = 50;
/** Without a message for this long, the friend is gone (milliseconds). */
const SILENCE_LIMIT = 6000;
/** How long a player tries to reach the friend before starting again (milliseconds). */
const JOIN_LIMIT = 12000;
/** Pause before the next attempt (milliseconds). */
const RETRY_DELAY = { soon: 1000, offline: 5000, full: 10000 };
/** Message to a third player. */
const FULL = 'full';

interface Handlers {
  onStatus: (status: ConnectionStatus) => void;
  /** `isFromFirst` is true if the friend was on the map before this player. */
  onMessage: (message: unknown, isFromFirst: boolean) => void;
  /** What to send, asked for several times per second. */
  getMessage: () => unknown;
}

/**
 * Connects two players on the same map directly, from browser to browser. The public PeerJS server
 * only helps the browsers to find each other. The first player on a map waits under a name that both
 * players can work out from the seed of the map. The second player finds the name taken, and calls it.
 */
export class FriendConnection {
  private readonly room: string;
  private readonly handlers: Handlers;
  private peer?: Peer;
  private link?: DataConnection;
  private lastHeard = 0;
  private retryTimer?: number;
  private readonly sendTimer: number;

  constructor(seed: string, handlers: Handlers) {
    this.handlers = handlers;
    // A name may only have letters and digits, and a seed can have anything.
    const bytes = new TextEncoder().encode(seed.slice(0, 40));
    this.room = `shadow-world-${Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
    this.sendTimer = window.setInterval(() => this.exchange(), SEND_INTERVAL);
    // Leave at once when the page closes, so that the name is free for the friend.
    window.addEventListener('pagehide', this.leave);
    window.addEventListener('pageshow', this.comeBack);
    this.wait();
  }

  close(): void {
    window.clearInterval(this.sendTimer);
    window.removeEventListener('pagehide', this.leave);
    window.removeEventListener('pageshow', this.comeBack);
    this.leave();
  }

  private leave = (): void => {
    window.clearTimeout(this.retryTimer);
    this.link = undefined;
    const { peer } = this;
    this.peer = undefined;
    peer?.destroy();
  };

  /** The browser can keep a closed page, and show the same page again after the Back button. */
  private comeBack = (event: PageTransitionEvent): void => {
    if (event.persisted) {
      this.wait();
    }
  };

  /** Drops everything, and starts again after a pause. */
  private retry(status: ConnectionStatus, delay: number, next = () => this.wait()): void {
    this.leave();
    this.handlers.onStatus(status);
    // Uneven pauses, so that two players do not keep missing each other.
    this.retryTimer = window.setTimeout(next, delay * (1 + Math.random() / 2));
  }

  private createPeer(name?: string): Peer {
    const options: PeerOptions = { debug: 0 };
    const peer = name ? new Peer(name, options) : new Peer(options);
    this.peer = peer;
    return peer;
  }

  /** Waits for the friend under the name of the map. */
  private wait(): void {
    this.handlers.onStatus('connecting');
    const peer = this.createPeer(this.room);
    peer.on('open', () => {
      if (peer === this.peer && !this.link) {
        this.handlers.onStatus('waiting');
      }
    });
    peer.on('connection', (link) => {
      link.on('open', () => {
        if (peer !== this.peer) {
          link.close();
        } else if (this.link) {
          link.send(FULL);
          window.setTimeout(() => link.close(), 500);
        } else {
          this.adopt(link);
        }
      });
    });
    // The direct connection goes on without the server, but a new friend needs the server.
    peer.on('disconnected', () => {
      window.setTimeout(() => {
        if (peer === this.peer && !peer.destroyed && peer.disconnected) {
          peer.reconnect();
        }
      }, RETRY_DELAY.offline);
    });
    peer.on('error', ({ type }) => {
      if (peer !== this.peer || this.link || type === 'webrtc') {
        return;
      }
      if (type === 'unavailable-id') {
        this.retry('connecting', 0, () => this.join());
      } else {
        this.retry('offline', RETRY_DELAY.offline);
      }
    });
  }

  /** Calls the player who waits under the name of the map. */
  private join(): void {
    const peer = this.createPeer();
    peer.on('open', () => {
      if (peer !== this.peer) {
        return;
      }
      // An old position is useless, so a late message must not hold up the next one.
      const link = peer.connect(this.room, { serialization: 'json', reliable: false });
      link.on('open', () => {
        if (peer === this.peer) {
          this.adopt(link);
        }
      });
    });
    peer.on('error', () => {
      // The other player has just left, or the server cannot be reached.
      if (peer === this.peer && !this.link) {
        this.retry('connecting', RETRY_DELAY.soon);
      }
    });
    window.setTimeout(() => {
      if (peer === this.peer && !this.link) {
        this.retry('connecting', RETRY_DELAY.soon);
      }
    }, JOIN_LIMIT);
  }

  private adopt(link: DataConnection): void {
    this.link = link;
    this.lastHeard = performance.now();
    this.handlers.onStatus('connected');
    link.on('data', (message) => {
      if (link !== this.link) {
        return;
      }
      this.lastHeard = performance.now();
      if (message === FULL) {
        this.retry('full', RETRY_DELAY.full);
      } else {
        this.handlers.onMessage(message, this.peer?.id !== this.room);
      }
    });
    link.on('close', () => this.lose(link));
    link.on('error', () => this.lose(link));
  }

  private lose(link: DataConnection): void {
    if (link !== this.link) {
      return;
    }
    this.link = undefined;
    link.close();
    if (this.peer?.id === this.room && this.peer.open) {
      this.handlers.onStatus('waiting');
    } else {
      this.retry('connecting', RETRY_DELAY.soon);
    }
  }

  private exchange(): void {
    const { link } = this;
    if (!link) {
      return;
    }
    if (performance.now() - this.lastHeard > SILENCE_LIMIT) {
      this.lose(link);
    } else if (link.open) {
      link.send(this.handlers.getMessage());
    }
  }
}
